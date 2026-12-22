import secrets
import uuid
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import system_session
from ..hub import hub
from ..models import (Activity, Alert, AuditLog, CallSession, CareLink, Device, Elder, EmergencyContact, Invitation, Location,
                      Medication, MedicationLog, MedicationSchedule, Message, Robot, Telemetry, User)
from ..security import CARE, OWN, VIEW, current_user, digest, norm_email, norm_phone, rate_limit, user_db, utcnow
from ..services import audit, row, send_mail, sync_due

router = APIRouter(prefix="/elders", tags=["Elderly profiles"])
Consent = Literal["location", "camera", "activity"]


class ElderIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    preferred_name: str | None = Field(None, max_length=60)
    birth_year: int | None = Field(None, ge=1900, le=2020)
    city: str | None = Field(None, max_length=120)
    phone: str | None = None
    language: Literal["en", "hi", "mr"] = "hi"
    notes: str | None = Field(None, max_length=2000)
    relationship: str | None = Field(None, max_length=60)
    _p = field_validator("phone")(norm_phone)


class ElderPatch(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=120)
    preferred_name: str | None = Field(None, max_length=60)
    birth_year: int | None = Field(None, ge=1900, le=2020)
    city: str | None = Field(None, max_length=120)
    phone: str | None = None
    language: Literal["en", "hi", "mr"] | None = None
    notes: str | None = Field(None, max_length=2000)
    inactivity_hours: int | None = Field(None, ge=1, le=24)
    retention_days: int | None = Field(None, ge=7, le=365)
    _p = field_validator("phone")(norm_phone)


class InviteIn(BaseModel):
    email: str
    role: Literal["viewer", "caregiver", "owner"] = "caregiver"
    relationship: str | None = Field(None, max_length=60)
    _e = field_validator("email")(norm_email)


class InviteCode(BaseModel):
    code: str = Field(min_length=8, max_length=60)


class ContactIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    relationship: str | None = Field(None, max_length=60)
    priority: int = Field(1, ge=1, le=9)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v):
        v = norm_phone(v)
        if not v:
            raise ValueError("Enter a phone number")
        return v


@router.get("")
def my_elders(user: User = Depends(current_user), db: Session = Depends(user_db)):
    q = (select(Elder, CareLink.role, CareLink.relationship).join(CareLink, CareLink.elder_id == Elder.id)
         .where(CareLink.caregiver_id == user.id, CareLink.revoked_at.is_(None)).order_by(Elder.created_at))
    return [{**row(e), "my_role": r, "relationship": rel} for e, r, rel in db.execute(q)]


@router.post("", status_code=201)
def create_elder(body: ElderIn, user: User = Depends(current_user)):
    d = body.model_dump()
    rel = d.pop("relationship")
    with system_session() as s:
        e = Elder(**d)
        s.add(e)
        s.flush()
        s.add(CareLink(caregiver_id=user.id, elder_id=e.id, role="owner", relationship=rel))
        audit(s, e.id, user.full_name, "profile.created")
        s.commit()
        out = row(e)
    hub.refresh_user(user.id)
    return {**out, "my_role": "owner", "relationship": rel}


@router.post("/accept-invite")
def accept_invite(body: InviteCode, user: User = Depends(current_user)):
    rate_limit(f"inv:{user.id}")
    with system_session() as s:
        i = s.scalar(select(Invitation).where(Invitation.token_hash == digest(body.code.strip())).with_for_update())
        if not i or i.accepted_at or i.expires_at < utcnow() or i.email != user.email:
            raise HTTPException(400, "This invitation is not valid for your account, or it has expired")
        link = s.scalar(select(CareLink).where(CareLink.caregiver_id == user.id, CareLink.elder_id == i.elder_id))
        if link and not link.revoked_at:
            raise HTTPException(409, "You already have access to this profile")
        if not link:
            link = CareLink(caregiver_id=user.id, elder_id=i.elder_id)
            s.add(link)
        link.role, link.relationship, link.revoked_at = i.role, i.relationship, None
        i.accepted_at = utcnow()
        audit(s, i.elder_id, user.full_name, "access.accepted", role=i.role)
        s.commit()
        eid = i.elder_id
    hub.refresh_user(user.id)
    return {"elder_id": eid}


@router.get("/{elder_id}/overview", dependencies=[VIEW])
def overview(elder_id: uuid.UUID, db: Session = Depends(user_db)):
    sync_due(elder_id)

    def latest(m, c):
        o = db.scalar(select(m).where(m.elder_id == elder_id).order_by(c.desc()).limit(1))
        return o and row(o)
    rb = db.scalar(select(Robot).where(Robot.elder_id == elder_id).order_by(Robot.created_at).limit(1))
    return {
        "elder": row(db.get(Elder, elder_id)), "robot": rb and row(rb),
        "telemetry": latest(Telemetry, Telemetry.recorded_at), "last_activity": latest(Activity, Activity.occurred_at),
        "alerts": [row(a) for a in db.scalars(select(Alert).where(Alert.elder_id == elder_id).order_by(Alert.created_at.desc()).limit(5))],
        "open_alerts": db.scalar(select(func.count()).select_from(Alert).where(Alert.elder_id == elder_id, Alert.acknowledged_at.is_(None))),
        "activities": [row(a) for a in db.scalars(select(Activity).where(Activity.elder_id == elder_id).order_by(Activity.occurred_at.desc()).limit(6))],
        "logs_today": [row(x) for x in db.scalars(select(MedicationLog).where(MedicationLog.elder_id == elder_id, MedicationLog.due_at > utcnow() - timedelta(hours=20)).order_by(MedicationLog.due_at))],
        "schedules": [{**row(s), "medication": row(m)} for s, m in db.execute(
            select(MedicationSchedule, Medication).join(Medication).where(MedicationSchedule.elder_id == elder_id, Medication.active).order_by(MedicationSchedule.time_of_day))],
        "messages": [row(m) for m in db.scalars(select(Message).where(Message.elder_id == elder_id).order_by(Message.created_at.desc()).limit(3))],
    }


@router.patch("/{elder_id}")
def update_elder(elder_id: uuid.UUID, body: ElderPatch, link: CareLink = CARE, user: User = Depends(current_user), db: Session = Depends(user_db)):
    ch = body.model_dump(exclude_unset=True)
    if link.role != "owner" and "retention_days" in ch:
        raise HTTPException(403, "Only the profile owner can change data retention")
    e = db.get(Elder, elder_id)
    for k, v in ch.items():
        if v is None and k in ("full_name", "language", "inactivity_hours", "retention_days"):
            continue
        setattr(e, k, v)
    audit(db, elder_id, user.full_name, "profile.updated", fields=sorted(ch))
    db.commit()
    hub.publish(elder_id, "elder.updated", row(e))
    return row(e)


@router.delete("/{elder_id}", status_code=204, dependencies=[OWN])
def delete_elder(elder_id: uuid.UUID):
    """Erases the profile and every record that belongs to it."""
    with system_session() as s:
        users = list(s.scalars(select(CareLink.caregiver_id).where(CareLink.elder_id == elder_id)))
        tokens = [t for t in s.scalars(select(Robot.token_hash).where(Robot.elder_id == elder_id)) if t]
        s.delete(s.get(Elder, elder_id))
        s.commit()
    for t in tokens:
        hub.drop(token_hash=t)
    for u in users:
        hub.refresh_user(u)


@router.post("/{elder_id}/consent/{kind}/withdraw", dependencies=[CARE])
def withdraw(elder_id: uuid.UUID, kind: Consent, user: User = Depends(current_user), db: Session = Depends(user_db)):
    e = db.get(Elder, elder_id)
    setattr(e, f"{kind}_consent", False)
    e.consent_updated_at = utcnow()
    audit(db, elder_id, user.full_name, f"consent.{kind}.withdrawn")
    db.commit()
    hub.publish(elder_id, "elder.updated", row(e))
    return row(e)


@router.post("/{elder_id}/consent/{kind}/request", status_code=202, dependencies=[CARE])
def ask(elder_id: uuid.UUID, kind: Consent, user: User = Depends(current_user), db: Session = Depends(user_db)):
    """Only the elder can say yes, on the robot's own screen."""
    if not hub.robot_online(elder_id):
        raise HTTPException(409, "The robot is offline, so the question cannot be shown yet")
    audit(db, elder_id, user.full_name, f"consent.{kind}.requested")
    db.commit()
    hub.publish(elder_id, "consent.request", {"kind": kind, "from": user.full_name}, to="robot")
    return {"message": "The question is on the robot's screen"}


@router.get("/{elder_id}/caregivers", dependencies=[VIEW])
def caregivers(elder_id: uuid.UUID):
    with system_session() as s:
        ls = s.execute(select(CareLink, User).join(User, User.id == CareLink.caregiver_id)
                       .where(CareLink.elder_id == elder_id, CareLink.revoked_at.is_(None)).order_by(CareLink.created_at)).all()
        inv = s.scalars(select(Invitation).where(Invitation.elder_id == elder_id, Invitation.accepted_at.is_(None), Invitation.expires_at > utcnow())).all()
    return {"caregivers": [{"user_id": u.id, "full_name": u.full_name, "email": u.email, "role": x.role, "relationship": x.relationship, "since": x.created_at} for x, u in ls],
            "invitations": [{"id": i.id, "email": i.email, "role": i.role, "expires_at": i.expires_at} for i in inv]}


@router.post("/{elder_id}/invitations", status_code=201, dependencies=[OWN])
def invite(elder_id: uuid.UUID, body: InviteIn, user: User = Depends(current_user)):
    code = secrets.token_urlsafe(12)
    with system_session() as s:
        name = s.get(Elder, elder_id).full_name
        s.add(Invitation(elder_id=elder_id, email=body.email, role=body.role, relationship=body.relationship, token_hash=digest(code),
                         created_by=user.id, expires_at=utcnow() + timedelta(days=7)))
        audit(s, elder_id, user.full_name, "access.invited", email=body.email, role=body.role)
        s.commit()
    sent = send_mail(body.email, f"Help care for {name} on MITRAM",
                     f"{user.full_name} has invited you.\nSign in or register with this email at {settings.public_url}/login, "
                     f"then enter this code under Settings:\n\n{code}\n\nThe code works for 7 days.")
    return {"code": code, "emailed": sent}


@router.delete("/{elder_id}/invitations/{invite_id}", status_code=204, dependencies=[OWN])
def cancel_invite(elder_id: uuid.UUID, invite_id: uuid.UUID):
    with system_session() as s:
        i = s.get(Invitation, invite_id)
        if not i or i.elder_id != elder_id:
            raise HTTPException(404, "Invitation not found")
        s.delete(i)
        s.commit()


@router.delete("/{elder_id}/caregivers/{user_id}", status_code=204)
def revoke(elder_id: uuid.UUID, user_id: uuid.UUID, link: CareLink = VIEW, user: User = Depends(current_user)):
    if link.role != "owner" and user_id != user.id:
        raise HTTPException(403, "Only the profile owner can remove other caregivers")
    with system_session() as s:
        ls = s.scalars(select(CareLink).where(CareLink.elder_id == elder_id, CareLink.revoked_at.is_(None)).with_for_update()).all()
        t = next((x for x in ls if x.caregiver_id == user_id), None)
        if not t:
            raise HTTPException(404, "Caregiver not found")
        if t.role == "owner" and sum(x.role == "owner" for x in ls) == 1:
            raise HTTPException(409, "Give another caregiver the owner role first, or delete the profile")
        t.revoked_at = utcnow()
        audit(s, elder_id, user.full_name, "access.revoked", user=str(user_id))
        s.commit()
    hub.refresh_user(user_id)


@router.get("/{elder_id}/contacts", dependencies=[VIEW])
def contacts(elder_id: uuid.UUID, db: Session = Depends(user_db)):
    return [row(c) for c in db.scalars(select(EmergencyContact).where(EmergencyContact.elder_id == elder_id).order_by(EmergencyContact.priority))]


@router.post("/{elder_id}/contacts", status_code=201, dependencies=[CARE])
def add_contact(elder_id: uuid.UUID, body: ContactIn, db: Session = Depends(user_db)):
    c = EmergencyContact(elder_id=elder_id, **body.model_dump())
    db.add(c)
    db.commit()
    hub.publish(elder_id, "elder.updated", None)
    return row(c)


@router.delete("/{elder_id}/contacts/{cid}", status_code=204, dependencies=[CARE])
def del_contact(elder_id: uuid.UUID, cid: uuid.UUID, db: Session = Depends(user_db)):
    c = db.get(EmergencyContact, cid)
    if not c or c.elder_id != elder_id:
        raise HTTPException(404, "Contact not found")
    db.delete(c)
    db.commit()
    hub.publish(elder_id, "elder.updated", None)


@router.get("/{elder_id}/audit", dependencies=[OWN])
def audit_trail(elder_id: uuid.UUID, db: Session = Depends(user_db)):
    return [row(a) for a in db.scalars(select(AuditLog).where(AuditLog.elder_id == elder_id).order_by(AuditLog.id.desc()).limit(60))]


@router.get("/{elder_id}/export", dependencies=[OWN])
def export(elder_id: uuid.UUID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    audit(db, elder_id, user.full_name, "data.exported")
    db.commit()
    tables = (EmergencyContact, Robot, Device, Medication, MedicationSchedule, MedicationLog, Alert, Message, Activity, Telemetry, Location, CallSession, AuditLog)
    return {"profile": row(db.get(Elder, elder_id)), **{m.__tablename__: [row(x) for x in db.scalars(select(m).where(m.elder_id == elder_id))] for m in tables}}
