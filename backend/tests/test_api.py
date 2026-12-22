"""End-to-end API tests against a real PostgreSQL database (mitram_test)."""
import os
from datetime import datetime, timedelta

os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:54329/mitram_test")
os.environ["ENVIRONMENT"] = "development"
os.environ["SMTP_HOST"] = ""
os.environ["LIBRETRANSLATE_URL"] = ""

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import select, text

from app import security
from app.db import engine, scoped_session, system_session
from app.main import app
from app.models import Alert, Elder, MedicationLog, MedicationSchedule
from app.security import utcnow
from app.services import TZ, tick

H = {"X-Requested-With": "mitram"}


@pytest.fixture(scope="session", autouse=True)
def database():
    with engine.begin() as c:
        c.execute(text("DROP SCHEMA public CASCADE"))
        c.execute(text("CREATE SCHEMA public"))
    command.upgrade(Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini")), "head")


@pytest.fixture(autouse=True)
def fresh_limits():
    security._hits.clear()


@pytest.fixture(scope="session")
def server():
    with TestClient(app) as c:  # runs the lifespan, so the hub has its event loop
        yield c


N = [0]


def user(server, name="Asha Kulkarni"):
    N[0] += 1
    c = TestClient(app, headers=H)
    c.portal = server.portal
    r = c.post("/api/auth/register", json={"full_name": name, "email": f"u{N[0]}@mitram.demo", "phone": "098765 43210", "password": "a-long-password", "accept_privacy": True})
    assert r.status_code == 201, r.text
    c.me = r.json()
    return c


def elder(c):
    r = c.post("/api/elders", json={"full_name": "Test Aaji", "language": "mr"})
    assert r.status_code == 201
    return r.json()["id"]


def robot(c, e):
    r = c.post(f"/api/elders/{e}/robots", json={"name": "Hall robot"}).json()
    t = TestClient(app).post("/api/robot/pair", json={"code": r["pairing_code"]})
    assert t.status_code == 200, t.text
    rc = TestClient(app, headers={"Authorization": f"Bearer {t.json()['token']}"})
    rc.portal = c.portal
    rc.token = t.json()["token"]
    return rc, r


def test_registration_and_session(server):
    c = user(server)
    assert c.me["phone"] == "+919876543210" and "password_hash" not in c.me
    assert c.get("/api/auth/me").status_code == 200
    assert c.post("/api/auth/register", json={"full_name": "X Y", "email": c.me["email"], "password": "a-long-password", "accept_privacy": True}).status_code == 409
    assert TestClient(app).post("/api/auth/register", json={"full_name": "X Y", "email": "bad", "password": "short", "accept_privacy": False}).status_code == 422
    old = dict(c.cookies)
    c.post("/api/auth/logout")
    c.cookies.update(old)
    assert c.get("/api/auth/me").status_code == 401  # the session is dead on the server, not just in the browser


def test_cookie_requests_need_header(server):
    c = user(server)
    assert TestClient(app, cookies=dict(c.cookies)).post("/api/elders", json={"full_name": "Forged"}).status_code == 403


def test_login_wrong_password_and_limit(server):
    c = user(server)
    a = TestClient(app, headers=H)
    codes = [a.post("/api/auth/login", json={"email": c.me["email"], "password": "wrong-password"}).status_code for _ in range(9)]
    assert codes[0] == 401 and codes[-1] == 429


def test_password_reset_once(server):
    c = user(server)
    link = TestClient(app).post("/api/auth/forgot-password", json={"email": c.me["email"]}).json()["dev_reset_link"]
    assert "dev_reset_link" not in TestClient(app).post("/api/auth/forgot-password", json={"email": "nobody@mitram.demo"}).json()
    body = {"token": link.split("token=")[1], "password": "another-password"}
    a = TestClient(app, headers=H)
    assert a.post("/api/auth/reset-password", json=body).status_code == 204
    assert a.post("/api/auth/reset-password", json=body).status_code == 400
    assert c.get("/api/auth/me").status_code == 401  # old sessions end
    assert a.post("/api/auth/login", json={"email": c.me["email"], "password": "another-password"}).status_code == 200


def test_strangers_see_nothing(server):
    a, b = user(server), user(server, "Stranger")
    e = elder(a)
    paths = ["overview", "medicines", "alerts", "messages", "location", "activity", "devices", "robots", "calls", "contacts", "caregivers", "audit", "export", "telemetry", "medicine-logs"]
    for p in paths:
        assert a.get(f"/api/elders/{e}/{p}").status_code == 200, p
        assert b.get(f"/api/elders/{e}/{p}").status_code == 404, p
        assert TestClient(app).get(f"/api/elders/{e}/{p}").status_code == 401, p
    assert b.delete(f"/api/elders/{e}").status_code == 404


def test_database_blocks_other_elders_by_itself(server):
    a, b = user(server), user(server)
    e = elder(a)
    with scoped_session(user_id=b.me["id"]) as s:
        assert s.scalars(select(Elder)).all() == []
        s.add(Alert(elder_id=e, kind="sos", severity="critical", source="system"))
        with pytest.raises(Exception, match="row-level security"):
            s.commit()
    with scoped_session(user_id=a.me["id"]) as s:
        assert [str(x.id) for x in s.scalars(select(Elder))] == [e]
        with pytest.raises(Exception, match="permission denied"):
            s.execute(text("SELECT password_hash FROM users"))


def test_invite_viewer_then_revoke(server):
    a, b = user(server), user(server)
    e = elder(a)
    code = a.post(f"/api/elders/{e}/invitations", json={"email": b.me["email"], "role": "viewer"}).json()["code"]
    assert user(server).post("/api/elders/accept-invite", json={"code": code}).status_code == 400  # wrong account
    assert b.post("/api/elders/accept-invite", json={"code": code}).status_code == 200
    assert b.get(f"/api/elders/{e}/overview").status_code == 200
    assert b.post(f"/api/elders/{e}/messages", json={"body": "hi"}).status_code == 403
    with scoped_session(user_id=b.me["id"]) as s:
        s.add(Alert(elder_id=e, kind="sos", severity="critical", source="system"))
        with pytest.raises(Exception, match="row-level security"):
            s.commit()
    assert a.delete(f"/api/elders/{e}/caregivers/{a.me['id']}").status_code == 409  # last owner
    assert a.delete(f"/api/elders/{e}/caregivers/{b.me['id']}").status_code == 204
    assert b.get(f"/api/elders/{e}/overview").status_code == 404


def test_medicine_lifecycle(server):
    a = user(server)
    e = elder(a)
    body = {"name": "Amlodipine", "dosage": "5 mg", "instruction": "after_food", "schedules": [{"time_of_day": "08:30"}, {"time_of_day": "20:30"}]}
    m = a.post(f"/api/elders/{e}/medicines", json=body).json()
    body["schedules"] = [{"time_of_day": "09:00"}, {"time_of_day": "20:30", "days": [0, 2, 4]}]
    assert a.put(f"/api/elders/{e}/medicines/{m['id']}", json=body).status_code == 200
    got = a.get(f"/api/elders/{e}/medicines").json()[0]["schedules"]
    assert [s["time_of_day"] for s in got] == ["09:00:00", "20:30:00"] and got[1]["days"] == [0, 2, 4]
    assert a.post(f"/api/elders/{e}/medicines", json={**body, "schedules": []}).status_code == 422

    # two days later the 09:00 reminder is due once, is missed after the grace period, and raises one alert
    day = datetime.now(TZ).replace(hour=9, minute=1, second=0, microsecond=0) + timedelta(days=2)
    tick(day)
    tick(day)
    with system_session() as s:
        lg = s.scalars(select(MedicationLog).where(MedicationLog.elder_id == e, MedicationLog.due_at < day)).all()
        assert [x.status for x in lg if x.due_at.astimezone(TZ).date() == day.date()] == ["due"]
    tick(day + timedelta(minutes=50))
    tick(day + timedelta(minutes=51))
    assert len([x for x in a.get(f"/api/elders/{e}/alerts").json() if x["kind"] == "medicine"]) == 1
    assert a.delete(f"/api/elders/{e}/medicines/{m['id']}").status_code == 204
    assert a.get(f"/api/elders/{e}/medicines").json() == []


def test_robot_pairing_consent_and_telemetry(server):
    a = user(server)
    e = elder(a)
    r, info = robot(a, e)
    assert TestClient(app).post("/api/robot/pair", json={"code": info["pairing_code"]}).status_code == 400  # single use
    assert r.get("/api/robot/state").json()["elder"]["full_name"] == "Test Aaji"
    assert r.post("/api/robot/location", json={"lat": 19.9, "lng": 73.7}).status_code == 403
    assert a.get(f"/api/elders/{e}/location").json()["last"] is None
    r.post("/api/robot/consent", json={"kind": "location", "granted": True})
    assert r.post("/api/robot/location", json={"lat": 19.9, "lng": 73.7}).status_code == 201
    assert a.get(f"/api/elders/{e}/location").json()["last"]["lat"] == 19.9
    a.post(f"/api/elders/{e}/consent/location/withdraw")
    assert a.get(f"/api/elders/{e}/location").json() ["last"] is None
    for b in (30, 18, 17):
        assert r.post("/api/robot/telemetry", json={"battery": b, "charging": False}).status_code == 201
    al = a.get(f"/api/elders/{e}/alerts").json()
    assert [x["kind"] for x in al] == ["battery"] and al[0]["source"] == "device"
    assert r.post("/api/robot/telemetry", json={"battery": 400}).status_code == 422
    a.post(f"/api/elders/{e}/simulate", json={"event": "fall"})
    assert a.get(f"/api/elders/{e}/alerts").json()[0]["source"] == "simulated"
    ack = a.post(f"/api/elders/{e}/alerts/{al[0]['id']}/acknowledge", json={"note": "Plugged in"}).json()
    assert ack["acknowledged_name"] == "Asha Kulkarni"


def test_offline_medicine_answer_is_accepted_later(server):
    a = user(server)
    e = elder(a)
    r, _ = robot(a, e)
    now = datetime.now(TZ).replace(second=0, microsecond=0)
    due = now - timedelta(minutes=70)
    a.post(f"/api/elders/{e}/medicines", json={"name": "Metformin", "dosage": "500 mg", "schedules": [{"time_of_day": due.strftime("%H:%M")}]})
    with system_session() as s:
        sc = s.scalar(select(MedicationSchedule).where(MedicationSchedule.elder_id == e))
        sc.created_at, sid = utcnow() - timedelta(days=2), str(sc.id)
        s.commit()
    tick()
    assert a.get(f"/api/elders/{e}/medicine-logs").json()[0]["status"] == "missed"
    ans = r.post("/api/robot/medicine", json={"schedule_id": sid, "due_at": due.isoformat(), "action": "taken", "acted_at": (due + timedelta(minutes=3)).isoformat()})
    assert ans.status_code == 200 and ans.json()["status"] == "taken"
    assert datetime.fromisoformat(ans.json()["acted_at"]) == due + timedelta(minutes=3)
    assert a.get(f"/api/elders/{e}/alerts?state=open").json() == []


def wait_for(ws, event):
    for _ in range(12):
        m = ws.receive_json()
        if m["event"] == event:
            return m["data"]
    raise AssertionError(event)


def test_realtime_call_and_signalling(server):
    a = user(server)
    e = elder(a)
    r, _ = robot(a, e)
    assert a.post(f"/api/elders/{e}/calls", json={"kind": "video"}).status_code == 409  # offline
    server.cookies.update(dict(a.cookies))
    with server.websocket_connect("/api/ws") as cg:
        cg.send_json({"type": "auth"})
        wait_for(cg, "ready")
        with server.websocket_connect("/api/ws") as rb:
            rb.send_json({"type": "auth", "token": r.token})
            wait_for(rb, "ready")
            assert wait_for(cg, "robot.status")["online"] is True
            call = a.post(f"/api/elders/{e}/calls", json={"kind": "video"}).json()
            assert wait_for(rb, "call.incoming")["id"] == call["id"]
            assert r.post(f"/api/robot/calls/{call['id']}/accept").status_code == 200
            assert wait_for(cg, "call.accepted")["status"] == "active"
            cg.send_json({"type": "signal", "call_id": call["id"], "payload": {"sdp": "offer"}})
            assert wait_for(rb, "call.signal")["payload"] == {"sdp": "offer"}
            rb.send_json({"type": "signal", "call_id": call["id"], "payload": {"sdp": "answer"}})
            assert wait_for(cg, "call.signal")["payload"] == {"sdp": "answer"}
            a.post(f"/api/elders/{e}/messages", json={"body": "नमस्कार", "language": "mr"})
            msg = wait_for(rb, "message.created")
            r.post(f"/api/robot/messages/{msg['id']}/heard")
            assert wait_for(cg, "message.updated")["heard_at"]
            a.post(f"/api/elders/{e}/calls/{call['id']}/end")
            assert wait_for(rb, "call.ended")["status"] == "ended"
            r.post("/api/robot/alert", json={"kind": "sos"})
            assert wait_for(cg, "alert.created")["severity"] == "critical"
        assert wait_for(cg, "robot.status")["online"] is False
    server.cookies.clear()


def test_foreign_origin_cannot_open_socket(server):
    with pytest.raises(Exception):
        with server.websocket_connect("/api/ws", headers={"origin": "https://evil.example"}) as w:
            w.receive_json()


def test_voice_devices_and_erasure(server):
    a = user(server)
    e = elder(a)
    v = a.post(f"/api/elders/{e}/messages/voice", files={"audio": ("a.webm", b"fake-audio", "audio/webm;codecs=opus")}, data={"language": "hi"})
    assert v.status_code == 201 and "audio" not in v.json()
    assert a.get(f"/api/elders/{e}/messages/{v.json()['id']}/audio").content == b"fake-audio"
    assert a.post(f"/api/elders/{e}/messages/voice", files={"audio": ("a.html", b"<script>", "text/html")}).status_code == 415
    d = a.post(f"/api/elders/{e}/devices", json={"name": "Hall light", "kind": "light"}).json()
    assert a.post(f"/api/elders/{e}/devices/{d['id']}/switch", json={"is_on": True}).json()["is_on"] is True
    assert a.post(f"/api/elders/{e}/devices", json={"name": "Relay", "kind": "fan", "is_simulated": False}).status_code == 422
    assert a.post(f"/api/elders/{e}/translate", json={"text": "hi", "source": "en", "target": "hi"}).status_code == 503
    assert a.patch("/api/auth/me/preferences", json={"language": "mr"}).json()["preferences"]["language"] == "mr"
    assert a.post(f"/api/elders/{e}/contacts", json={"name": "Neighbour", "phone": "12345"}).status_code == 422
    assert a.get(f"/api/elders/{e}/export").json()["messages"]
    assert a.delete(f"/api/elders/{e}").status_code == 204
    assert a.get("/api/elders").json() == []
