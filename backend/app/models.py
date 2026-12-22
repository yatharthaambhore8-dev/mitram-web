import uuid
from datetime import date, datetime, time

from sqlalchemy import (ARRAY, BigInteger, Boolean, CheckConstraint, Date, DateTime, Float, ForeignKey, Index, Integer,
                        LargeBinary, String, Text, Time, UniqueConstraint, func)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base

TS = DateTime(timezone=True)


def pk():
    return mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)


def fk(target, nullable=False, ondelete="CASCADE", **kw):
    return mapped_column(UUID(as_uuid=True), ForeignKey(target, ondelete=ondelete), nullable=nullable, **kw)


def now():
    return mapped_column(TS, server_default=func.now(), nullable=False)


def one_of(col, *vals):
    return CheckConstraint(f"{col} IN ({', '.join(repr(v) for v in vals)})", name=f"ck_{col}_{vals[0]}")


SOURCES = ("device", "simulated", "caregiver", "system")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (one_of("role", "caregiver", "admin"),)
    id: Mapped[uuid.UUID] = pk()
    email: Mapped[str] = mapped_column(String(254), unique=True)
    phone: Mapped[str | None] = mapped_column(String(20))
    full_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(20), default="caregiver", server_default="caregiver")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    created_at: Mapped[datetime] = now()


class Caregiver(Base):
    __tablename__ = "caregivers"
    user_id: Mapped[uuid.UUID] = fk("users.id", primary_key=True)
    city: Mapped[str | None] = mapped_column(String(120))
    country: Mapped[str | None] = mapped_column(String(80))


class UserPreference(Base):
    __tablename__ = "user_preferences"
    user_id: Mapped[uuid.UUID] = fk("users.id", primary_key=True)
    language: Mapped[str] = mapped_column(String(8), default="en", server_default="en")
    notify_emergency: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    notify_medicine: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    notify_device: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    notify_activity: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    email_alerts: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    large_text: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    reduce_motion: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")


class AuthSession(Base):
    __tablename__ = "auth_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = fk("users.id", index=True)
    created_at: Mapped[datetime] = now()
    expires_at: Mapped[datetime] = mapped_column(TS)
    user_agent: Mapped[str | None] = mapped_column(String(200))


class PasswordReset(Base):
    __tablename__ = "password_resets"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[uuid.UUID] = fk("users.id", index=True)
    expires_at: Mapped[datetime] = mapped_column(TS)
    used_at: Mapped[datetime | None] = mapped_column(TS)


class Elder(Base):
    __tablename__ = "elderly_profiles"
    id: Mapped[uuid.UUID] = pk()
    full_name: Mapped[str] = mapped_column(String(120))
    preferred_name: Mapped[str | None] = mapped_column(String(60))
    birth_year: Mapped[int | None] = mapped_column(Integer)
    city: Mapped[str | None] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(20))
    language: Mapped[str] = mapped_column(String(8), default="hi", server_default="hi")
    notes: Mapped[str | None] = mapped_column(Text)
    # consent is given or withdrawn on the robot by the elder; caregivers can only withdraw it
    location_consent: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    camera_consent: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    activity_consent: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    consent_updated_at: Mapped[datetime | None] = mapped_column(TS)
    inactivity_hours: Mapped[int] = mapped_column(Integer, default=6, server_default="6")
    retention_days: Mapped[int] = mapped_column(Integer, default=90, server_default="90")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    created_at: Mapped[datetime] = now()


class CareLink(Base):
    __tablename__ = "caregiver_elder_links"
    __table_args__ = (UniqueConstraint("caregiver_id", "elder_id"), one_of("role", "viewer", "caregiver", "owner"))
    id: Mapped[uuid.UUID] = pk()
    caregiver_id: Mapped[uuid.UUID] = fk("users.id", index=True)
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    role: Mapped[str] = mapped_column(String(20), default="caregiver")
    relationship: Mapped[str | None] = mapped_column(String(60))
    created_at: Mapped[datetime] = now()
    revoked_at: Mapped[datetime | None] = mapped_column(TS)


class Invitation(Base):
    __tablename__ = "invitations"
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    email: Mapped[str] = mapped_column(String(254))
    role: Mapped[str] = mapped_column(String(20))
    relationship: Mapped[str | None] = mapped_column(String(60))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_by: Mapped[uuid.UUID | None] = fk("users.id", nullable=True, ondelete="SET NULL")
    expires_at: Mapped[datetime] = mapped_column(TS)
    accepted_at: Mapped[datetime | None] = mapped_column(TS)


class Robot(Base):
    __tablename__ = "robots"
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    name: Mapped[str] = mapped_column(String(80))
    room: Mapped[str | None] = mapped_column(String(80))
    pairing_hash: Mapped[str | None] = mapped_column(String(64), index=True)
    pairing_expires_at: Mapped[datetime | None] = mapped_column(TS)
    token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    paired_at: Mapped[datetime | None] = mapped_column(TS)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    online: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    last_seen_at: Mapped[datetime | None] = mapped_column(TS)
    created_at: Mapped[datetime] = now()


class Device(Base):
    __tablename__ = "connected_devices"
    __table_args__ = (one_of("kind", "light", "fan", "ac", "door_lock", "plug", "sensor", "other"),)
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    name: Mapped[str] = mapped_column(String(80))
    kind: Mapped[str] = mapped_column(String(20))
    room: Mapped[str | None] = mapped_column(String(80))
    is_on: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    pending: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    gpio_pin: Mapped[int | None] = mapped_column(Integer)
    updated_at: Mapped[datetime] = now()


class Medication(Base):
    __tablename__ = "medications"
    __table_args__ = (one_of("instruction", "after_food", "before_food", "any_time"),)
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    name: Mapped[str] = mapped_column(String(120))
    dosage: Mapped[str] = mapped_column(String(80))
    purpose: Mapped[str | None] = mapped_column(String(120))
    instruction: Mapped[str] = mapped_column(String(20), default="any_time")
    active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    created_at: Mapped[datetime] = now()


class MedicationSchedule(Base):
    __tablename__ = "medication_schedules"
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    medication_id: Mapped[uuid.UUID] = fk("medications.id", index=True)
    time_of_day: Mapped[time] = mapped_column(Time)
    days: Mapped[list[int]] = mapped_column(ARRAY(Integer))  # 0 = Monday
    announce: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    start_date: Mapped[date] = mapped_column(Date, server_default=func.current_date())
    end_date: Mapped[date | None] = mapped_column(Date)
    created_at: Mapped[datetime] = now()


class MedicationLog(Base):
    __tablename__ = "medication_logs"
    __table_args__ = (UniqueConstraint("schedule_id", "due_at"), one_of("status", "due", "snoozed", "taken", "missed", "skipped"),
                      Index("ix_medlog_elder_due", "elder_id", "due_at"))
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    medication_id: Mapped[uuid.UUID | None] = fk("medications.id", nullable=True, ondelete="SET NULL")
    schedule_id: Mapped[uuid.UUID | None] = fk("medication_schedules.id", nullable=True, ondelete="SET NULL")
    name: Mapped[str] = mapped_column(String(120))
    dosage: Mapped[str] = mapped_column(String(80))
    instruction: Mapped[str] = mapped_column(String(20), default="any_time", server_default="any_time")
    due_at: Mapped[datetime] = mapped_column(TS)
    status: Mapped[str] = mapped_column(String(12), default="due")
    snooze_until: Mapped[datetime | None] = mapped_column(TS)
    acted_at: Mapped[datetime | None] = mapped_column(TS)
    acted_by: Mapped[str | None] = mapped_column(String(20))
    source: Mapped[str] = mapped_column(String(12), default="system", server_default="system")


class Alert(Base):
    __tablename__ = "alerts"
    __table_args__ = (one_of("severity", "info", "warning", "critical"), one_of("source", *SOURCES),
                      one_of("kind", "sos", "fall", "inactivity", "battery", "temperature", "medicine", "offline", "unusual"),
                      Index("ix_alert_elder_time", "elder_id", "created_at"))
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    kind: Mapped[str] = mapped_column(String(20))
    severity: Mapped[str] = mapped_column(String(12))
    detail: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    source: Mapped[str] = mapped_column(String(12))
    created_at: Mapped[datetime] = now()
    acknowledged_at: Mapped[datetime | None] = mapped_column(TS)
    acknowledged_by: Mapped[uuid.UUID | None] = fk("users.id", nullable=True, ondelete="SET NULL")
    acknowledged_name: Mapped[str | None] = mapped_column(String(120))
    note: Mapped[str | None] = mapped_column(Text)


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (one_of("sender", "caregiver", "elder"), one_of("kind", "text", "announcement", "voice"),
                      Index("ix_message_elder_time", "elder_id", "created_at"))
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    sender: Mapped[str] = mapped_column(String(12))
    sender_id: Mapped[uuid.UUID | None] = fk("users.id", nullable=True, ondelete="SET NULL")
    sender_name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(14))
    body: Mapped[str] = mapped_column(Text, default="", server_default="")
    language: Mapped[str] = mapped_column(String(8), default="en", server_default="en")
    audio: Mapped[bytes | None] = mapped_column(LargeBinary, deferred=True)
    audio_mime: Mapped[str | None] = mapped_column(String(60))
    created_at: Mapped[datetime] = now()
    delivered_at: Mapped[datetime | None] = mapped_column(TS)
    heard_at: Mapped[datetime | None] = mapped_column(TS)


class Activity(Base):
    __tablename__ = "activity_records"
    __table_args__ = (one_of("kind", "movement", "rest", "meal", "medicine", "call", "interaction", "sleep"), one_of("source", *SOURCES),
                      Index("ix_activity_elder_time", "elder_id", "occurred_at"))
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    kind: Mapped[str] = mapped_column(String(14))
    note: Mapped[str | None] = mapped_column(String(200))
    source: Mapped[str] = mapped_column(String(12))
    occurred_at: Mapped[datetime] = now()


class Telemetry(Base):
    __tablename__ = "device_telemetry"
    __table_args__ = (one_of("source", *SOURCES), Index("ix_telemetry_elder_time", "elder_id", "recorded_at"),
                      CheckConstraint("battery BETWEEN 0 AND 100", name="ck_battery_range"))
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    robot_id: Mapped[uuid.UUID] = fk("robots.id", index=True)
    battery: Mapped[int | None] = mapped_column(Integer)
    charging: Mapped[bool | None] = mapped_column(Boolean)
    temperature_c: Mapped[float | None] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String(12))
    recorded_at: Mapped[datetime] = now()


class Location(Base):
    __tablename__ = "location_updates"
    __table_args__ = (one_of("source", *SOURCES), Index("ix_location_elder_time", "elder_id", "recorded_at"))
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    accuracy_m: Mapped[float | None] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String(12))
    recorded_at: Mapped[datetime] = now()


class CallSession(Base):
    __tablename__ = "communication_sessions"
    __table_args__ = (one_of("kind", "video", "voice", "camera"), one_of("status", "ringing", "active", "ended", "declined", "missed"),
                      Index("ix_call_elder_time", "elder_id", "started_at"))
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id")
    caregiver_id: Mapped[uuid.UUID | None] = fk("users.id", nullable=True, ondelete="SET NULL")
    caregiver_name: Mapped[str | None] = mapped_column(String(120))
    started_by: Mapped[str] = mapped_column(String(12))
    kind: Mapped[str] = mapped_column(String(12))
    status: Mapped[str] = mapped_column(String(12), default="ringing")
    started_at: Mapped[datetime] = now()
    answered_at: Mapped[datetime | None] = mapped_column(TS)
    ended_at: Mapped[datetime | None] = mapped_column(TS)


class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"
    id: Mapped[uuid.UUID] = pk()
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(20))
    relationship: Mapped[str | None] = mapped_column(String(60))
    priority: Mapped[int] = mapped_column(Integer, default=1, server_default="1")


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    elder_id: Mapped[uuid.UUID] = fk("elderly_profiles.id", index=True)
    actor: Mapped[str] = mapped_column(String(120))
    action: Mapped[str] = mapped_column(String(60))
    detail: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    created_at: Mapped[datetime] = now()
