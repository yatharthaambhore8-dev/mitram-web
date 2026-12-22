import uuid
from datetime import date, time, timedelta
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import settings
from ..hub import hub
from ..models import Activity, Alert, Device, Elder, Location, Medication, MedicationLog, MedicationSchedule, Message, Telemetry, User
from ..security import CARE, VIEW, current_user, rate_limit, user_db, utcnow
from ..services import audit, row, sync_due

router = APIRouter(prefix="/elders/{elder_id}", tags=["Care"])
ID = uuid.UUID
Lang = Literal["en", "hi", "mr"]
MAX_AUDIO = 1_500_000


def owned(db: Session, model, oid, elder_id, what):
    o = db.get(model, oid)
    if not o or o.elder_id != elder_id:
        raise HTTPException(404, f"{what} not found")
    return o


def days_ago(days: int):
    return utcnow() - timedelta(days=min(max(days, 1), 90))


# ---------------------------------------------------------------- medicines
class ScheduleIn(BaseModel):
    time_of_day: time
    days: list[int] = Field(default=[0, 1, 2, 3, 4, 5, 6], min_length=1, max_length=7)
    announce: bool = True
    end_date: date | None = None

    @field_validator("days")
    @classmethod
    def _days(cls, v):
        if any(d not in range(7) for d in v):
            raise ValueError("Days run from 0 (Monday) to 6 (Sunday)")
        return sorted(set(v))


class MedicineIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    dosage: str = Field(min_length=1, max_length=80)
    purpose: str | None = Field(None, max_length=120)
    instruction: Literal["after_food", "before_food", "any_time"] = "any_time"
    schedules: list[ScheduleIn] = Field(min_length=1, max_length=8)

    @field_validator("schedules")
    @classmethod
    def _unique(cls, v):
        if len({s.time_of_day for s in v}) != len(v):
            raise ValueError("Each reminder time can be used once")
        return v


@router.get("/medicines", dependencies=[VIEW])
def medicines(elder_id: ID, db: Session = Depends(user_db)):
    sch: dict = {}
    for s in db.scalars(select(MedicationSchedule).where(MedicationSchedule.elder_id == elder_id).order_by(MedicationSchedule.time_of_day)):
        sch.setdefault(s.medication_id, []).append(row(s))
    return [{**row(m), "schedules": sch.get(m.id, [])} for m in db.scalars(
        select(Medication).where(Medication.elder_id == elder_id, Medication.active).order_by(Medication.created_at))]


@router.post("/medicines", status_code=201, dependencies=[CARE])
def add_medicine(elder_id: ID, body: MedicineIn, user: User = Depends(current_user), db: Session = Depends(user_db)):
    m = Medication(elder_id=elder_id, **body.model_dump(exclude={"schedules"}))
    db.add(m)
    db.flush()
    db.add_all(MedicationSchedule(elder_id=elder_id, medication_id=m.id, **s.model_dump()) for s in body.schedules)
    audit(db, elder_id, user.full_name, "medicine.added", name=m.name)
    db.commit()
    hub.publish(elder_id, "medicine.schedule", None)
    return row(m)


@router.put("/medicines/{mid}", dependencies=[CARE])
def edit_medicine(elder_id: ID, mid: ID, body: MedicineIn, user: User = Depends(current_user), db: Session = Depends(user_db)):
    m = owned(db, Medication, mid, elder_id, "Medicine")
    for k, v in body.model_dump(exclude={"schedules"}).items():
        setattr(m, k, v)
    old = {s.time_of_day: s for s in db.scalars(select(MedicationSchedule).where(MedicationSchedule.medication_id == mid))}
    for s in body.schedules:  # keep unchanged times, so today's history stays attached to them
        if e := old.pop(s.time_of_day, None):
            e.days, e.announce, e.end_date = s.days, s.announce, s.end_date
        else:
            db.add(MedicationSchedule(elder_id=elder_id, medication_id=mid, **s.model_dump()))
    for s in old.values():
        db.execute(delete(MedicationLog).where(MedicationLog.schedule_id == s.id, MedicationLog.status.in_(("due", "snoozed"))))
        db.delete(s)
    audit(db, elder_id, user.full_name, "medicine.edited", name=m.name)
    db.commit()
    hub.publish(elder_id, "medicine.schedule", None)
    return row(m)


@router.delete("/medicines/{mid}", status_code=204, dependencies=[CARE])
def delete_medicine(elder_id: ID, mid: ID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    """Stops the medicine. Past records are kept until the retention period ends."""
    m = owned(db, Medication, mid, elder_id, "Medicine")
    m.active = False
    db.execute(delete(MedicationLog).where(MedicationLog.medication_id == mid, MedicationLog.status.in_(("due", "snoozed"))))
    audit(db, elder_id, user.full_name, "medicine.deleted", name=m.name)
    db.commit()
    hub.publish(elder_id, "medicine.schedule", None)


@router.get("/medicine-logs", dependencies=[VIEW])
def logs(elder_id: ID, days: int = 7, db: Session = Depends(user_db)):
    sync_due(elder_id)
    return [row(x) for x in db.scalars(select(MedicationLog).where(MedicationLog.elder_id == elder_id, MedicationLog.due_at > days_ago(days))
                                       .order_by(MedicationLog.due_at.desc()).limit(500))]


class LogPatch(BaseModel):
    status: Literal["taken", "skipped", "missed"]


@router.patch("/medicine-logs/{lid}", dependencies=[CARE])
def mark(elder_id: ID, lid: ID, body: LogPatch, db: Session = Depends(user_db)):
    lg = owned(db, MedicationLog, lid, elder_id, "Reminder")
    lg.status, lg.acted_at, lg.acted_by = body.status, utcnow(), "caregiver"
    db.commit()
    hub.publish(elder_id, "medicine.updated", row(lg))
    return row(lg)


# ---------------------------------------------------------------- alerts
@router.get("/alerts", dependencies=[VIEW])
def alerts(elder_id: ID, state: Literal["all", "open"] = "all", kind: str | None = None, db: Session = Depends(user_db)):
    q = select(Alert).where(Alert.elder_id == elder_id).order_by(Alert.created_at.desc()).limit(200)
    if state == "open":
        q = q.where(Alert.acknowledged_at.is_(None))
    if kind:
        q = q.where(Alert.kind == kind)
    return [row(a) for a in db.scalars(q)]


class Ack(BaseModel):
    note: str | None = Field(None, max_length=500)


@router.post("/alerts/{aid}/acknowledge", dependencies=[CARE])
def acknowledge(elder_id: ID, aid: ID, body: Ack, user: User = Depends(current_user), db: Session = Depends(user_db)):
    a = owned(db, Alert, aid, elder_id, "Alert")
    if not a.acknowledged_at:
        a.acknowledged_at, a.acknowledged_by, a.acknowledged_name = utcnow(), user.id, user.full_name
    a.note = body.note or a.note
    db.commit()
    hub.publish(elder_id, "alert.acknowledged", row(a))
    return row(a)


# ---------------------------------------------------------------- messages
class MessageIn(BaseModel):
    kind: Literal["text", "announcement"] = "text"
    body: str = Field(min_length=1, max_length=600)
    language: Lang = "en"


@router.get("/messages", dependencies=[VIEW])
def messages(elder_id: ID, db: Session = Depends(user_db)):
    return [row(m) for m in db.scalars(select(Message).where(Message.elder_id == elder_id).order_by(Message.created_at.desc()).limit(150))][::-1]


@router.post("/messages", status_code=201, dependencies=[CARE])
def send(elder_id: ID, body: MessageIn, user: User = Depends(current_user), db: Session = Depends(user_db)):
    m = Message(elder_id=elder_id, sender="caregiver", sender_id=user.id, sender_name=user.full_name, **body.model_dump())
    db.add(m)
    db.commit()
    hub.publish(elder_id, "message.created", row(m))
    return row(m)


@router.post("/messages/voice", status_code=201, dependencies=[CARE])
def send_voice(elder_id: ID, audio: UploadFile = File(), language: Lang = Form("en"), user: User = Depends(current_user), db: Session = Depends(user_db)):
    mime = (audio.content_type or "").split(";")[0]
    if mime not in ("audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"):
        raise HTTPException(415, "This audio format is not supported")
    data = audio.file.read(MAX_AUDIO + 1)
    if not data or len(data) > MAX_AUDIO:
        raise HTTPException(413, "Keep the recording under one minute")
    m = Message(elder_id=elder_id, sender="caregiver", sender_id=user.id, sender_name=user.full_name, kind="voice", language=language, audio=data, audio_mime=mime)
    db.add(m)
    db.commit()
    hub.publish(elder_id, "message.created", row(m))
    return row(m)


def audio_response(m: Message):
    if not m.audio:
        raise HTTPException(404, "No recording")
    return Response(m.audio, media_type=m.audio_mime, headers={"Cache-Control": "private, max-age=3600", "Content-Disposition": "inline"})


@router.get("/messages/{mid}/audio", dependencies=[VIEW])
def audio_file(elder_id: ID, mid: ID, db: Session = Depends(user_db)):
    return audio_response(owned(db, Message, mid, elder_id, "Message"))


class TranslateIn(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    source: Lang
    target: Lang


@router.post("/translate", dependencies=[CARE])
def translate(elder_id: ID, body: TranslateIn, user: User = Depends(current_user)):
    if not settings.libretranslate_url:
        raise HTTPException(503, "Free-text translation is not connected on this server. The phrasebook still works.")
    rate_limit(f"tr:{user.id}", 60)
    try:
        r = httpx.post(settings.libretranslate_url.rstrip("/") + "/translate", timeout=15,
                       json={"q": body.text, "source": body.source, "target": body.target, "format": "text", "api_key": settings.libretranslate_api_key})
        r.raise_for_status()
        return {"text": r.json()["translatedText"]}
    except (httpx.HTTPError, KeyError, ValueError):
        raise HTTPException(502, "The translation service did not answer. Try again in a minute.")


# ---------------------------------------------------------------- activity, location, telemetry
class ActivityIn(BaseModel):
    kind: Literal["movement", "rest", "meal", "medicine", "call", "interaction", "sleep"]
    note: str | None = Field(None, max_length=200)


@router.get("/activity", dependencies=[VIEW])
def activity(elder_id: ID, days: int = 7, db: Session = Depends(user_db)):
    return [row(a) for a in db.scalars(select(Activity).where(Activity.elder_id == elder_id, Activity.occurred_at > days_ago(days))
                                       .order_by(Activity.occurred_at.desc()).limit(600))]


@router.post("/activity", status_code=201, dependencies=[CARE])
def add_activity(elder_id: ID, body: ActivityIn, db: Session = Depends(user_db)):
    a = Activity(elder_id=elder_id, source="caregiver", **body.model_dump())
    db.add(a)
    db.commit()
    hub.publish(elder_id, "activity.created", row(a), to="caregivers")
    return row(a)


@router.get("/location", dependencies=[VIEW])
def location(elder_id: ID, db: Session = Depends(user_db)):
    e = db.get(Elder, elder_id)
    if not e.location_consent:  # without consent nothing is returned, not even older positions
        return {"consent": False, "consent_updated_at": e.consent_updated_at, "last": None, "history": []}
    h = [row(x) for x in db.scalars(select(Location).where(Location.elder_id == elder_id).order_by(Location.recorded_at.desc()).limit(20))]
    return {"consent": True, "consent_updated_at": e.consent_updated_at, "last": h[0] if h else None, "history": h}


@router.post("/location/refresh", status_code=202, dependencies=[CARE])
def refresh_location(elder_id: ID, user: User = Depends(current_user), db: Session = Depends(user_db)):
    if not db.get(Elder, elder_id).location_consent:
        raise HTTPException(403, "Location sharing is off")
    if not hub.robot_online(elder_id):
        raise HTTPException(409, "The robot is offline")
    audit(db, elder_id, user.full_name, "location.requested")
    db.commit()
    hub.publish(elder_id, "location.request", None, to="robot")
    return {}


@router.get("/telemetry", dependencies=[VIEW])
def telemetry(elder_id: ID, hours: int = 24, db: Session = Depends(user_db)):
    since = utcnow() - timedelta(hours=min(max(hours, 1), 168))
    q = select(Telemetry).where(Telemetry.elder_id == elder_id, Telemetry.recorded_at > since).order_by(Telemetry.recorded_at.desc()).limit(800)
    return [row(t) for t in db.scalars(q)][::-1]


# ---------------------------------------------------------------- smart home
class DeviceIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    kind: Literal["light", "fan", "ac", "door_lock", "plug", "sensor", "other"]
    room: str | None = Field(None, max_length=80)
    is_simulated: bool = True
    gpio_pin: int | None = Field(None, ge=2, le=27)


class SwitchIn(BaseModel):
    is_on: bool


@router.get("/devices", dependencies=[VIEW])
def devices(elder_id: ID, db: Session = Depends(user_db)):
    return [row(d) for d in db.scalars(select(Device).where(Device.elder_id == elder_id).order_by(Device.room, Device.name))]


@router.post("/devices", status_code=201, dependencies=[CARE])
def add_device(elder_id: ID, body: DeviceIn, db: Session = Depends(user_db)):
    if not body.is_simulated and body.gpio_pin is None:
        raise HTTPException(422, "Give the Raspberry Pi GPIO pin of the relay, or add it as a simulated device")
    d = Device(elder_id=elder_id, **body.model_dump())
    db.add(d)
    db.commit()
    hub.publish(elder_id, "device.updated", row(d), to="caregivers")
    return row(d)


@router.post("/devices/{did}/switch", dependencies=[CARE])
def switch(elder_id: ID, did: ID, body: SwitchIn, user: User = Depends(current_user), db: Session = Depends(user_db)):
    """Simulated devices change at once. Real ones stay 'pending' until the robot confirms the relay moved."""
    d = owned(db, Device, did, elder_id, "Device")
    if d.kind == "sensor":
        raise HTTPException(422, "Sensors cannot be switched")
    if d.is_simulated:
        d.is_on, d.pending = body.is_on, False
    elif not hub.robot_online(elder_id):
        raise HTTPException(409, "The robot is offline, so this device cannot be reached")
    else:
        d.pending = True
    d.updated_at = utcnow()
    audit(db, elder_id, user.full_name, "device.switched", name=d.name, on=body.is_on, simulated=d.is_simulated)
    db.commit()
    if d.pending:
        hub.publish(elder_id, "device.command", {"id": d.id, "gpio_pin": d.gpio_pin, "is_on": body.is_on}, to="robot")
    hub.publish(elder_id, "device.updated", row(d), to="caregivers")
    return row(d)


@router.delete("/devices/{did}", status_code=204, dependencies=[CARE])
def del_device(elder_id: ID, did: ID, db: Session = Depends(user_db)):
    db.delete(owned(db, Device, did, elder_id, "Device"))
    db.commit()
    hub.publish(elder_id, "device.updated", None, to="caregivers")
