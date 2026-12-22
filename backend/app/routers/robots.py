import secrets
import uuid
from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import system_session
from ..hub import hub
from ..models import (Activity, Alert, CallSession, CareLink, Device, Elder, EmergencyContact, Location, Medication, MedicationLog,
                      MedicationSchedule, Message, Robot, Telemetry, User)
from ..security import CARE, VIEW, current_robot, current_user, digest, rate_limit, robot_db, user_db, utcnow
from ..services import audit, raise_alert, row, sync_due
from .care import audio_response, owned

router = APIRouter(tags=["Robot management"])
device = APIRouter(prefix="/robot", tags=["Robot device API (bearer token)"])
ID = uuid.UUID
ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O or 1/I, easier to read aloud over the phone
active_calls: dict[str, tuple] = {}  # call id -> (elder_id, caregiver_id); signalling is only relayed for these


def new_code():
    return "".join(secrets.choice(ALPHABET) for _ in range(8))


# ================================================================ caregiver side
class RobotIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    room: str | None = Field(None, max_length=80)


@router.get("/elders/{elder_id}/robots", dependencies=[VIEW])
def list_robots(elder_id: ID, db: Session = Depends(user_db)):
    return [row(r) for r in db.scalars(select(Robot).where(Robot.elder_id == elder_id).order_by(Robot.created_at))]


@router.post("/elders/{elder_id}/robots", status_code=201, dependencies=[CARE])
def register_robot(elder_id: ID, body: RobotIn, user: User = Depends(current_user), db: Session = Depends(user_db)):
    if db.scalar(select(Robot.id).where(Robot.elder_id == elder_id).limit(1)):
        raise HTTPException(409, "This profile already has a robot. Remove it first to register another one.")
    code = new_code()
    r = Robot(elder_id=elder_id, **body.model_dump(), pairing_hash=digest(code), pairing_expires_at=utcnow() + timedelta(minutes=30))
    db.add(r)
    audit(db, elder_id, user.full_name, "robot.registered", name=r.name)
    db.commit()
    return {**row(r), "pairing_code": code}


@router.post("/elders/{elder_id}/robots/{rid}/pairing-code", dependencies=[CARE])
def renew_code(elder_id: ID, rid: ID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    r, code = owned(db, Robot, rid, elder_id, "Robot"), new_code()
    r.pairing_hash, r.pairing_expires_at = digest(code), utcnow() + timedelta(minutes=30)
    audit(db, elder_id, user.full_name, "robot.code_created")
    db.commit()
    return {**row(r), "pairing_code": code}


@router.delete("/elders/{elder_id}/robots/{rid}", status_code=204, dependencies=[CARE])
def remove_robot(elder_id: ID, rid: ID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    r = owned(db, Robot, rid, elder_id, "Robot")
    tok = r.token_hash
    audit(db, elder_id, user.full_name, "robot.removed", name=r.name)
    db.delete(r)
    db.commit()
    if tok:
        hub.drop(token_hash=tok)
    hub.publish(elder_id, "robot.status", {"online": False}, to="caregivers")


class CallIn(BaseModel):
    kind: Literal["video", "voice", "camera"]


@router.get("/elders/{elder_id}/calls", dependencies=[VIEW])
def calls(elder_id: ID, db: Session = Depends(user_db)):
    return [row(c) for c in db.scalars(select(CallSession).where(CallSession.elder_id == elder_id).order_by(CallSession.started_at.desc()).limit(50))]


@router.post("/elders/{elder_id}/calls", status_code=201, dependencies=[CARE])
def start_call(elder_id: ID, body: CallIn, user: User = Depends(current_user), db: Session = Depends(user_db)):
    if not hub.robot_online(elder_id):
        raise HTTPException(409, "The robot is offline. Try again when it reconnects.")
    if any(e == elder_id for e, _ in active_calls.values()):
        raise HTTPException(409, "The robot is already in a call")
    c = CallSession(elder_id=elder_id, caregiver_id=user.id, caregiver_name=user.full_name, started_by="caregiver", kind=body.kind, status="ringing")
    db.add(c)
    audit(db, elder_id, user.full_name, f"call.{body.kind}.started")
    db.commit()
    hub.publish(elder_id, "call.incoming", row(c), to="robot")
    return row(c)


@router.post("/elders/{elder_id}/calls/{cid}/accept", dependencies=[CARE])
def caregiver_accept(elder_id: ID, cid: ID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    c = db.scalar(select(CallSession).where(CallSession.id == cid, CallSession.elder_id == elder_id).with_for_update())
    if not c or c.status != "ringing" or c.started_by != "elder":
        raise HTTPException(409, "This call is no longer ringing")
    c.status, c.answered_at, c.caregiver_id, c.caregiver_name = "active", utcnow(), user.id, user.full_name
    db.commit()
    active_calls[str(cid)] = (elder_id, user.id)
    hub.publish(elder_id, "call.accepted", row(c))
    return row(c)


def finish(db, c: CallSession, declined=False):
    if c.status in ("ringing", "active"):
        c.status = "ended" if c.status == "active" else "declined" if declined else "missed"
        c.ended_at = utcnow()
        db.commit()
    active_calls.pop(str(c.id), None)
    hub.publish(c.elder_id, "call.ended", row(c))
    return row(c)


@router.post("/elders/{elder_id}/calls/{cid}/end", dependencies=[CARE])
def caregiver_end(elder_id: ID, cid: ID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    c = owned(db, CallSession, cid, elder_id, "Call")
    if c.caregiver_id and c.caregiver_id != user.id:
        raise HTTPException(403, "This call belongs to another caregiver")
    return finish(db, c)


class Simulate(BaseModel):
    event: Literal["sos", "fall", "battery_low", "battery_charging", "temperature", "movement", "unusual"]


@router.post("/elders/{elder_id}/simulate", status_code=201, dependencies=[CARE])
def simulate(elder_id: ID, body: Simulate, user: User = Depends(current_user), db: Session = Depends(user_db)):
    """Creates records marked source='simulated', to demonstrate features that need hardware."""
    if not settings.simulation_enabled:
        raise HTTPException(403, "Simulation is turned off on this server")
    ev = body.event
    audit(db, elder_id, user.full_name, "simulation.run", event=ev)
    if ev in ("battery_low", "battery_charging", "temperature"):
        rb = db.scalar(select(Robot).where(Robot.elder_id == elder_id).limit(1))
        if not rb:
            raise HTTPException(409, "Register a robot first")
        t = Telemetry(elder_id=elder_id, robot_id=rb.id, source="simulated", battery={"battery_low": 12, "battery_charging": 46}.get(ev, 74),
                      charging=ev == "battery_charging", temperature_c=38.5 if ev == "temperature" else 27.5)
        db.add(t)
        db.commit()
        hub.publish(elder_id, "telemetry", row(t), to="caregivers")
        if ev == "battery_low":
            raise_alert(db, elder_id, "battery", "simulated", battery=12)
        if ev == "temperature":
            raise_alert(db, elder_id, "temperature", "simulated", temperature_c=38.5)
    elif ev == "movement":
        a = Activity(elder_id=elder_id, kind="movement", source="simulated")
        db.add(a)
        db.commit()
        hub.publish(elder_id, "activity.created", row(a), to="caregivers")
    else:
        raise_alert(db, elder_id, ev, "simulated")
    return {"message": "Simulated event recorded"}


# ================================================================ robot side
class PairIn(BaseModel):
    code: str = Field(min_length=8, max_length=12)


@device.post("/pair")
def pair(body: PairIn, request: Request):
    rate_limit(f"pair:{request.client.host}", 10)
    code = body.code.upper().replace("-", "").replace(" ", "")
    with system_session() as s:
        r = s.scalar(select(Robot).where(Robot.pairing_hash == digest(code), Robot.pairing_expires_at > utcnow()).with_for_update())
        if not r:
            raise HTTPException(400, "This code is not correct or has expired")
        tok, old = secrets.token_urlsafe(32), r.token_hash
        r.token_hash, r.paired_at, r.pairing_hash, r.pairing_expires_at, r.is_simulated = digest(tok), utcnow(), None, None, False
        audit(s, r.elder_id, r.name, "robot.paired")
        s.commit()
    if old:
        hub.drop(token_hash=old)
    return {"token": tok}


@device.get("/state")
def state(robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    """Everything the screen needs. The robot keeps a local copy, so reminders still ring when the internet drops."""
    sync_due(robot.elder_id)
    e = db.get(Elder, robot.elder_id)
    sch = db.execute(select(MedicationSchedule, Medication).join(Medication).where(MedicationSchedule.elder_id == e.id, Medication.active))
    with system_session() as s:
        cg = s.execute(select(User.full_name, CareLink.relationship).join(CareLink, CareLink.caregiver_id == User.id)
                       .where(CareLink.elder_id == e.id, CareLink.revoked_at.is_(None), CareLink.role != "viewer")).all()
    return {
        "robot": row(robot), "elder": row(e, "notes"), "caregivers": [{"name": n, "relationship": r} for n, r in cg],
        "contacts": [row(c) for c in db.scalars(select(EmergencyContact).where(EmergencyContact.elder_id == e.id).order_by(EmergencyContact.priority))],
        "schedules": [{**row(s), "name": m.name, "dosage": m.dosage, "instruction": m.instruction} for s, m in sch],
        "logs": [row(x) for x in db.scalars(select(MedicationLog).where(MedicationLog.elder_id == e.id, MedicationLog.due_at > utcnow() - timedelta(hours=20)))],
        "messages": [row(m) for m in db.scalars(select(Message).where(Message.elder_id == e.id, Message.sender == "caregiver", Message.heard_at.is_(None)).order_by(Message.created_at).limit(10))],
    }


class MedAck(BaseModel):
    schedule_id: ID
    due_at: datetime
    action: Literal["taken", "snooze"]
    acted_at: datetime | None = None


@device.post("/medicine")
def med_ack(body: MedAck, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    """Accepts late answers too: a tap made offline is sent with its original time after reconnecting."""
    sync_due(robot.elder_id)
    lg = db.scalar(select(MedicationLog).where(MedicationLog.elder_id == robot.elder_id, MedicationLog.schedule_id == body.schedule_id, MedicationLog.due_at == body.due_at))
    if not lg:
        raise HTTPException(404, "Reminder not found")
    now = utcnow()
    if body.action == "taken":
        ok = body.acted_at and body.acted_at.tzinfo and lg.due_at - timedelta(hours=1) <= body.acted_at <= now
        lg.status, lg.acted_at, lg.acted_by, lg.snooze_until, lg.source = "taken", body.acted_at if ok else now, "elder", None, "device"
        for a in db.scalars(select(Alert).where(Alert.elder_id == robot.elder_id, Alert.kind == "medicine", Alert.acknowledged_at.is_(None), Alert.detail["log_id"].astext == str(lg.id))):
            a.acknowledged_at, a.acknowledged_name, a.note = now, robot.name, "Taken later"
        if db.get(Elder, robot.elder_id).activity_consent:
            db.add(Activity(elder_id=robot.elder_id, kind="medicine", note=lg.name, source="device"))
    elif lg.status in ("due", "snoozed"):
        lg.status, lg.snooze_until = "snoozed", now + timedelta(minutes=10)
    db.commit()
    hub.publish(robot.elder_id, "medicine.updated", row(lg))
    return row(lg)


class TelemetryIn(BaseModel):
    battery: int | None = Field(None, ge=0, le=100)
    charging: bool | None = None
    temperature_c: float | None = Field(None, ge=-40, le=125)
    simulated: bool = False


@device.post("/telemetry", status_code=201)
def post_telemetry(body: TelemetryIn, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    prev = db.scalar(select(Telemetry).where(Telemetry.robot_id == robot.id).order_by(Telemetry.recorded_at.desc()).limit(1))
    src = "simulated" if body.simulated else "device"
    t = Telemetry(elder_id=robot.elder_id, robot_id=robot.id, source=src, **body.model_dump(exclude={"simulated"}))
    db.add(t)
    db.commit()
    hub.publish(robot.elder_id, "telemetry", row(t), to="caregivers")

    def low(x):
        return x is not None and x.battery is not None and x.battery <= 20 and not x.charging
    if low(t) and not low(prev):
        raise_alert(db, robot.elder_id, "battery", src, battery=t.battery)
    if (t.temperature_c or 0) >= 38 and not (prev and (prev.temperature_c or 0) >= 38):
        raise_alert(db, robot.elder_id, "temperature", src, temperature_c=t.temperature_c)
    return {}


class EventIn(BaseModel):
    kind: Literal["sos", "fall", "unusual"]
    simulated: bool = False


@device.post("/alert", status_code=201)
def robot_alert(body: EventIn, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    return row(raise_alert(db, robot.elder_id, body.kind, "simulated" if body.simulated else "device", robot=robot.name))


class RobotActivity(BaseModel):
    kind: Literal["movement", "interaction", "rest"]


@device.post("/activity", status_code=201)
def robot_activity(body: RobotActivity, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    if not db.get(Elder, robot.elder_id).activity_consent:
        raise HTTPException(403, "Activity sharing is off")
    a = Activity(elder_id=robot.elder_id, kind=body.kind, source="device")
    db.add(a)
    db.commit()
    hub.publish(robot.elder_id, "activity.created", row(a), to="caregivers")
    return {}


class LocationIn(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    accuracy_m: float | None = Field(None, ge=0)


@device.post("/location", status_code=201)
def robot_location(body: LocationIn, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    if not db.get(Elder, robot.elder_id).location_consent:
        raise HTTPException(403, "Location sharing is off")
    x = Location(elder_id=robot.elder_id, source="device", **body.model_dump())
    db.add(x)
    db.commit()
    hub.publish(robot.elder_id, "location.updated", row(x), to="caregivers")
    return {}


class ConsentIn(BaseModel):
    kind: Literal["location", "camera", "activity"]
    granted: bool


@device.post("/consent")
def consent(body: ConsentIn, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    e = db.get(Elder, robot.elder_id)
    setattr(e, f"{body.kind}_consent", body.granted)
    e.consent_updated_at = utcnow()
    audit(db, e.id, e.full_name, f"consent.{body.kind}.{'granted' if body.granted else 'declined'}", on="robot screen")
    db.commit()
    hub.publish(e.id, "elder.updated", row(e))
    return row(e)


class ReplyIn(BaseModel):
    body: str = Field(min_length=1, max_length=300)
    language: Literal["en", "hi", "mr"] = "hi"


@device.post("/messages", status_code=201)
def reply(body: ReplyIn, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    e = db.get(Elder, robot.elder_id)
    m = Message(elder_id=e.id, sender="elder", sender_name=e.preferred_name or e.full_name, kind="text", **body.model_dump())
    db.add(m)
    db.commit()
    hub.publish(e.id, "message.created", row(m), to="caregivers")
    return row(m)


@device.post("/messages/{mid}/{what}")
def receipt(mid: ID, what: Literal["delivered", "heard"], robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    m = owned(db, Message, mid, robot.elder_id, "Message")
    m.delivered_at = m.delivered_at or utcnow()
    if what == "heard":
        m.heard_at = m.heard_at or utcnow()
    db.commit()
    hub.publish(robot.elder_id, "message.updated", row(m), to="caregivers")
    return row(m)


@device.get("/messages/{mid}/audio")
def robot_audio(mid: ID, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    return audio_response(owned(db, Message, mid, robot.elder_id, "Message"))


@device.post("/calls", status_code=201)
def robot_call(body: CallIn, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    if body.kind == "camera":
        raise HTTPException(422, "Use a video or voice call")
    c = CallSession(elder_id=robot.elder_id, started_by="elder", kind=body.kind, status="ringing")
    db.add(c)
    db.commit()
    hub.publish(robot.elder_id, "call.incoming", row(c), to="caregivers")
    return row(c)


@device.post("/calls/{cid}/{action}")
def robot_call_action(cid: ID, action: Literal["accept", "decline", "end"], robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    c = db.scalar(select(CallSession).where(CallSession.id == cid, CallSession.elder_id == robot.elder_id).with_for_update())
    if not c:
        raise HTTPException(404, "Call not found")
    if action != "accept":
        return finish(db, c, declined=action == "decline")
    if c.status != "ringing" or c.started_by != "caregiver":
        raise HTTPException(409, "This call is no longer ringing")
    c.status, c.answered_at = "active", utcnow()
    if db.get(Elder, c.elder_id).activity_consent and c.kind != "camera":
        db.add(Activity(elder_id=c.elder_id, kind="call", note=c.caregiver_name, source="device"))
    db.commit()
    active_calls[str(cid)] = (c.elder_id, c.caregiver_id)
    hub.publish(c.elder_id, "call.accepted", row(c))
    return row(c)


class DeviceAck(BaseModel):
    is_on: bool
    ok: bool = True


@device.post("/devices/{did}/ack")
def device_ack(did: ID, body: DeviceAck, robot: Robot = Depends(current_robot), db: Session = Depends(robot_db)):
    d = owned(db, Device, did, robot.elder_id, "Device")
    d.pending = False
    if body.ok:
        d.is_on = body.is_on
    d.updated_at = utcnow()
    db.commit()
    hub.publish(robot.elder_id, "device.updated", row(d), to="caregivers")
    return {}
