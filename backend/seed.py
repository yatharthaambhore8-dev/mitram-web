"""Synthetic demonstration data. Every person, number and reading here is invented; records are marked 'simulated'.
Safe to run again: it replaces only the demo profile. Refuses to run in production."""
import random
import sys
from datetime import datetime, time, timedelta

from sqlalchemy import select

from app.config import settings
from app.db import system_session
from app.models import (Activity, Alert, Caregiver, CallSession, CareLink, Device, Elder, EmergencyContact, Location, Medication, MedicationLog,
                        MedicationSchedule, Message, Robot, Telemetry, User, UserPreference)
from app.security import hash_password, utcnow
from app.services import TZ

PASSWORD = "Mitram@Demo2026"
PEOPLE = [("priya@mitram.demo", "Priya Deshpande", "Bengaluru", "India", "owner", "Daughter", "en"),
          ("rohan@mitram.demo", "Rohan Deshpande", "Dubai", "UAE", "viewer", "Son", "mr")]

if not settings.is_dev and "--force" not in sys.argv:
    sys.exit("Refusing to create demo accounts in production (their password is public).")
random.seed(11)
now = utcnow()
today = now.astimezone(TZ).replace(hour=0, minute=0, second=0, microsecond=0)

with system_session() as s:
    users = []
    for email, name, city, country, *_, lang in PEOPLE:
        u = s.scalar(select(User).where(User.email == email))
        if not u:
            u = User(email=email, full_name=name, password_hash=hash_password(PASSWORD))
            s.add(u)
            s.flush()
            s.add_all([Caregiver(user_id=u.id, city=city, country=country), UserPreference(user_id=u.id, language=lang)])
        users.append(u)
    for e in s.scalars(select(Elder).where(Elder.is_demo)).all():
        s.delete(e)
    s.flush()
    el = Elder(full_name="Kamala Deshpande", preferred_name="Kamala ji", birth_year=1948, city="Nashik, Maharashtra", language="mr", is_demo=True,
               notes="Prefers calls after 5 pm. Hears better on the left side.", location_consent=True, camera_consent=False, activity_consent=True,
               consent_updated_at=now - timedelta(days=20), created_at=now - timedelta(days=30))
    s.add(el)
    s.flush()
    E = {"elder_id": el.id}
    for u, p in zip(users, PEOPLE):
        s.add(CareLink(caregiver_id=u.id, role=p[4], relationship=p[5], **E))
    rb = Robot(name="MITRAM in the hall", room="Hall", is_simulated=True, **E)
    s.add(rb)
    s.flush()
    s.add_all([EmergencyContact(name="Sunita Joshi", relationship="Neighbour", phone="+919800000001", priority=1, **E),
               EmergencyContact(name="Priya Deshpande", relationship="Daughter", phone="+919800000002", priority=2, **E)])
    s.add_all(Device(name=n, kind=k, room=r, is_on=on, **E) for n, k, r, on in (
        ("Hall light", "light", "Hall", True), ("Hall fan", "fan", "Hall", True), ("Bedroom light", "light", "Bedroom", False),
        ("Main door", "door_lock", "Entrance", True), ("Geyser plug", "plug", "Bathroom", False)))

    meds = (("Amlodipine", "5 mg, 1 tablet", "Blood pressure", "after_food", (time(8, 30),)), ("Metformin", "500 mg, 1 tablet", "Sugar", "after_food", (time(13, 30), time(20, 30))),
            ("Calcium + D3", "1 tablet", "Bones", "any_time", (time(10, 0),)))
    for name, dose, why, ins, times in meds:
        m = Medication(name=name, dosage=dose, purpose=why, instruction=ins, created_at=now - timedelta(days=30), **E)
        s.add(m)
        s.flush()
        for t in times:
            sc = MedicationSchedule(medication_id=m.id, time_of_day=t, days=list(range(7)), created_at=now - timedelta(days=30), start_date=(now - timedelta(days=30)).date(), **E)
            s.add(sc)
            s.flush()
            for d in range(0, 14):
                due = datetime.combine((today - timedelta(days=d)).date(), t, TZ)
                if due > now:
                    continue
                miss = (d, t.hour) in ((3, 13), (8, 20))
                s.add(MedicationLog(medication_id=m.id, schedule_id=sc.id, name=name, dosage=dose, instruction=ins, due_at=due, status="missed" if miss else "taken",
                                    acted_at=None if miss else min(now, due + timedelta(minutes=random.randint(1, 24))), acted_by=None if miss else "elder", source="simulated", **E))
                if miss:
                    s.add(Alert(kind="medicine", severity="warning", source="simulated", detail={"name": name, "dosage": dose}, created_at=due + timedelta(minutes=45),
                                acknowledged_at=due + timedelta(minutes=70), acknowledged_name="Priya Deshpande", note="Called her. Taken with dinner.", **E))

    day = ((6, 40, "movement", None), (7, 30, "meal", "Tea and breakfast"), (9, 15, "movement", "Walk in the society garden"), (11, 0, "interaction", "Asked for the time"),
           (13, 0, "meal", "Lunch"), (14, 15, "rest", None), (16, 30, "movement", None), (18, 10, "call", "Priya Deshpande"), (20, 0, "meal", "Dinner"), (22, 15, "sleep", None))
    for d in range(8):
        for h, mi, k, n in day:
            at = today - timedelta(days=d) + timedelta(hours=h, minutes=mi + random.randint(-12, 12))
            if at < now and random.random() > .12:
                s.add(Activity(kind=k, note=n, source="simulated", occurred_at=at, **E))
    level = 88.0
    for i in range(48):
        chg = 18 <= i < 27
        level = min(100, level + 6) if chg else max(24, level - 1.9)
        s.add(Telemetry(robot_id=rb.id, battery=round(level), charging=chg, temperature_c=round(26 + 3 * random.random(), 1), source="simulated", recorded_at=now - timedelta(minutes=30 * (47 - i)), **E))
    s.add_all([Alert(kind="fall", severity="critical", source="simulated", detail={}, created_at=now - timedelta(days=5, hours=3), acknowledged_at=now - timedelta(days=5, hours=2, minutes=56),
                     acknowledged_name="Priya Deshpande", note="Demonstration of the fall alert.", **E),
               Alert(kind="battery", severity="warning", source="simulated", detail={"battery": 19}, created_at=now - timedelta(hours=14), **E)])
    s.add(Location(lat=19.9975, lng=73.7898, accuracy_m=40, source="simulated", recorded_at=now - timedelta(hours=1), **E))
    for mins, who, kind, body, lang in ((1500, "caregiver", "text", "आई, सकाळचं औषध घेतलं का?", "mr"), (1490, "elder", "text", "हो, घेतलं.", "mr"),
                                        (300, "caregiver", "announcement", "आज संध्याकाळी सहा वाजता फोन करते.", "mr"), (290, "elder", "text", "बरं, वाट बघते.", "mr")):
        at = now - timedelta(minutes=mins)
        s.add(Message(sender=who, sender_id=users[0].id if who == "caregiver" else None, sender_name="Priya Deshpande" if who == "caregiver" else "Kamala ji", kind=kind, body=body, language=lang,
                      created_at=at, delivered_at=at, heard_at=at + timedelta(minutes=2), **E))
    for d, k, dur in ((1, "video", 14), (2, "voice", 6), (4, "video", 21)):
        at = today - timedelta(days=d) + timedelta(hours=18, minutes=10)
        s.add(CallSession(caregiver_id=users[0].id, caregiver_name="Priya Deshpande", started_by="caregiver", kind=k, status="ended", started_at=at, answered_at=at + timedelta(seconds=9), ended_at=at + timedelta(minutes=dur), **E))
    s.commit()
print(f"Demo ready. Sign in with {PEOPLE[0][0]} (owner) or {PEOPLE[1][0]} (view only), password {PASSWORD}")
