"""Shared rules: alerts, audit, mail, medicine occurrences and the periodic job."""
import logging
import smtplib
from datetime import datetime, timedelta
from email.message import EmailMessage
from pathlib import Path
from zoneinfo import ZoneInfo

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .config import settings
from .db import system_session
from .hub import hub
from .models import (Activity, Alert, AuditLog, AuthSession, CallSession, CareLink, Elder, Location, Medication, MedicationLog,
                     MedicationSchedule, Message, PasswordReset, Robot, Telemetry, User, UserPreference)
from .security import utcnow

log = logging.getLogger("mitram")
TZ = ZoneInfo(settings.timezone)
SEVERITY = {"sos": "critical", "fall": "critical", "inactivity": "warning", "battery": "warning", "temperature": "warning",
            "medicine": "warning", "offline": "info", "unusual": "warning"}
PREF = {"sos": "notify_emergency", "fall": "notify_emergency", "medicine": "notify_medicine", "battery": "notify_device",
        "offline": "notify_device", "temperature": "notify_device", "inactivity": "notify_activity", "unusual": "notify_activity"}
SECRET = ("audio", "password_hash", "token_hash", "pairing_hash")


def row(o, *skip) -> dict:
    return {c.key: getattr(o, c.key) for c in o.__table__.columns if c.key not in skip and c.key not in SECRET}


def audit(db: Session, elder_id, actor: str, action: str, **detail):
    db.add(AuditLog(elder_id=elder_id, actor=actor, action=action, detail=detail))


def send_mail(to: str, subject: str, body: str) -> bool:
    if not settings.smtp_host:
        if settings.is_dev:  # development fallback: mail is written to a local file instead of being sent
            with open(Path(__file__).resolve().parent.parent / "dev-mail.log", "a", encoding="utf8") as f:
                f.write(f"\n--- {utcnow():%Y-%m-%d %H:%M} to {to}\n{subject}\n\n{body}\n")
        return False
    m = EmailMessage()
    m["From"], m["To"], m["Subject"] = settings.mail_from, to, subject
    m.set_content(body)
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as s:
            s.starttls()
            if settings.smtp_user:
                s.login(settings.smtp_user, settings.smtp_password)
            s.send_message(m)
        return True
    except (OSError, smtplib.SMTPException):
        log.exception("Mail could not be sent")
        return False


def raise_alert(db: Session, elder_id, kind: str, source: str, **detail) -> Alert:
    """Stores the alert, commits, pushes it to connected caregivers, and mails those who asked for mail."""
    a = Alert(elder_id=elder_id, kind=kind, severity=SEVERITY[kind], source=source, detail=detail)
    db.add(a)
    db.commit()
    hub.publish(elder_id, "alert.created", row(a), to="caregivers")
    if a.severity != "info":
        with system_session() as s:
            name = s.get(Elder, elder_id).full_name
            rows = s.execute(select(User.email, getattr(UserPreference, PREF[kind]))
                             .join(CareLink, CareLink.caregiver_id == User.id).join(UserPreference, UserPreference.user_id == User.id)
                             .where(CareLink.elder_id == elder_id, CareLink.revoked_at.is_(None), UserPreference.email_alerts)).all()
        tag = "[SIMULATION] " if source == "simulated" else ""
        for email, wanted in rows:
            if wanted:
                send_mail(email, f"{tag}MITRAM: {kind} alert for {name}",
                          f"{tag}An alert of type '{kind}' was raised for {name}.\nOpen {settings.public_url}/app/alerts\n\n"
                          "MITRAM does not contact emergency services. In an emergency in India, call 112.")
    return a


def ensure_due_logs(db: Session, elder_id=None, now: datetime | None = None) -> list[MedicationLog]:
    """Creates one log per reminder that has become due. Safe to run repeatedly (unique on schedule + time)."""
    now = now or utcnow()
    local = now.astimezone(TZ)
    out = []
    q = select(MedicationSchedule, Medication).join(Medication).where(Medication.active, MedicationSchedule.start_date <= local.date())
    if elder_id:
        q = q.where(MedicationSchedule.elder_id == elder_id)
    for s, m in db.execute(q).all():
        # the latest occurrence: today's if its time has come, otherwise yesterday's (covers reminders just before midnight)
        due = datetime.combine(local.date(), s.time_of_day, TZ)
        if due > now:
            due -= timedelta(days=1)
        if (s.end_date and s.end_date < due.date()) or due.weekday() not in s.days or due < s.created_at:
            continue
        new = db.execute(insert(MedicationLog).values(
            elder_id=s.elder_id, medication_id=m.id, schedule_id=s.id, name=m.name, dosage=m.dosage, instruction=m.instruction,
            due_at=due, status="due").on_conflict_do_nothing().returning(MedicationLog.id)).scalar()
        if new:
            out.append(db.get(MedicationLog, new))
    db.commit()
    return out


def sync_due(elder_id):
    """Brings today's reminders up to date. Uses the owner session, because view-only caregivers may not insert."""
    with system_session() as s:
        ensure_due_logs(s, elder_id)


def tick(now: datetime | None = None):
    """Runs every 20 seconds."""
    now = now or utcnow()
    grace = timedelta(minutes=settings.medicine_grace_minutes)
    with system_session() as db:
        for lg in ensure_due_logs(db, now=now):
            if now - lg.due_at < grace:
                hub.publish(lg.elder_id, "medicine.due", row(lg))
        for lg in db.scalars(select(MedicationLog).where(MedicationLog.status == "snoozed", MedicationLog.snooze_until <= now)).all():
            lg.status, lg.snooze_until = "due", None
            db.commit()
            hub.publish(lg.elder_id, "medicine.due", row(lg))
        for lg in db.scalars(select(MedicationLog).where(MedicationLog.status.in_(("due", "snoozed")), MedicationLog.due_at < now - grace)).all():
            lg.status = "missed"
            db.commit()
            hub.publish(lg.elder_id, "medicine.updated", row(lg))
            raise_alert(db, lg.elder_id, "medicine", "system", name=lg.name, dosage=lg.dosage, log_id=str(lg.id))

        for r in db.scalars(select(Robot).where(~Robot.is_simulated, Robot.last_seen_at < now - timedelta(seconds=100))).all():
            if r.online:
                r.online = False
                db.commit()
                hub.publish(r.elder_id, "robot.status", {"robot_id": r.id, "online": False}, to="caregivers")
            told = db.scalar(select(Alert.id).where(Alert.elder_id == r.elder_id, Alert.kind == "offline", Alert.created_at > r.last_seen_at).limit(1))
            if r.last_seen_at < now - timedelta(minutes=5) and not told:
                raise_alert(db, r.elder_id, "offline", "system", robot=r.name)

        for c in db.scalars(select(CallSession).where(CallSession.status == "ringing", CallSession.started_at < now - timedelta(seconds=60))).all():
            c.status, c.ended_at = "missed", now
            db.commit()
            hub.publish(c.elder_id, "call.ended", row(c))

        if 7 <= now.astimezone(TZ).hour < 22:
            for e in db.scalars(select(Elder).where(Elder.activity_consent, ~Elder.is_demo)).all():
                last = db.scalar(select(func.max(Activity.occurred_at)).where(Activity.elder_id == e.id))
                if last and now - last > timedelta(hours=e.inactivity_hours) and not db.scalar(
                        select(Alert.id).where(Alert.elder_id == e.id, Alert.kind == "inactivity", Alert.created_at > last).limit(1)):
                    raise_alert(db, e.id, "inactivity", "system", hours=e.inactivity_hours, last=last.isoformat())


def purge():
    """Daily: removes records older than each profile's retention period, and expired sign-in data."""
    now = utcnow()
    with system_session() as db:
        for e in db.scalars(select(Elder)).all():
            cut = now - timedelta(days=e.retention_days)
            for m, c in ((Telemetry, Telemetry.recorded_at), (Location, Location.recorded_at), (Activity, Activity.occurred_at),
                         (Message, Message.created_at), (Alert, Alert.created_at), (MedicationLog, MedicationLog.due_at),
                         (CallSession, CallSession.started_at)):
                db.execute(delete(m).where(m.elder_id == e.id, c < cut))
        db.execute(delete(AuthSession).where(AuthSession.expires_at < now))
        db.execute(delete(PasswordReset).where(PasswordReset.expires_at < now))
        db.commit()
