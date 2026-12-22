import asyncio
import contextlib
import logging
import time

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .config import settings
from .db import system_session
from .hub import Client, hub
from .models import Robot
from .routers import auth, care, elders, robots
from .security import COOKIE, digest, robot_from_token, user_from_token, utcnow
from .services import purge, tick
from .web import mount

log = logging.getLogger("mitram")


async def scheduler():
    last_purge = None
    while True:
        try:
            await asyncio.to_thread(tick)
            if last_purge is None or time.monotonic() - last_purge > 86400:
                await asyncio.to_thread(purge)
                last_purge = time.monotonic()
        except Exception:
            log.exception("Scheduler run failed; retrying")
        await asyncio.sleep(20)


@contextlib.asynccontextmanager
async def lifespan(_):
    hub.loop = asyncio.get_running_loop()
    task = asyncio.create_task(scheduler())
    yield
    task.cancel()


app = FastAPI(
    title="MITRAM Care Connect API", version="1.0.0", lifespan=lifespan, docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None,
    description="Caregiver routes use an httpOnly session cookie and need the header `X-Requested-With: mitram` on every change. "
                "Robot routes use `Authorization: Bearer <device token>`, obtained by pairing. "
                "Records carry a `source`: device, simulated, caregiver or system.")


@app.middleware("http")
async def guard(request: Request, call_next):
    # A cross-site page cannot add this header without a CORS preflight, so cookie requests cannot be forged.
    if request.method not in ("GET", "HEAD", "OPTIONS") and COOKIE in request.cookies and request.headers.get("x-requested-with") != "mitram":
        return JSONResponse({"detail": "Missing X-Requested-With header"}, 403)
    r = await call_next(request)
    r.headers["X-Content-Type-Options"] = "nosniff"
    r.headers.setdefault("Referrer-Policy", "same-origin")
    r.headers["X-Frame-Options"] = "DENY"
    r.headers.setdefault("Cache-Control", "no-store")
    if settings.public_url.startswith("https://"):
        r.headers["Strict-Transport-Security"] = "max-age=31536000"
    return r


app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Content-Type", "Authorization", "X-Requested-With"])


@app.exception_handler(RequestValidationError)
async def invalid(_, exc: RequestValidationError):
    """Short, readable messages. Never echoes the submitted values, which may hold passwords."""
    errs = [{"field": str(e["loc"][-1]), "message": e["msg"].removeprefix("Value error, ")} for e in exc.errors()]
    return JSONResponse({"detail": errs[0]["message"] if errs else "Invalid request", "errors": errs}, 422)


for r in (auth.router, elders.router, care.router, robots.router, robots.device):
    app.include_router(r, prefix="/api")


@app.get("/api/health", tags=["System"])
def health():
    with system_session() as s:
        s.execute(text("SELECT 1"))
    return {"status": "ok"}


@app.get("/api/config", tags=["System"])
def public_config():
    stun = [u.strip() for u in settings.stun_urls.split(",") if u.strip()]
    return {"ice_servers": [{"urls": stun}] if stun else [], "translation": bool(settings.libretranslate_url),
            "simulation": settings.simulation_enabled, "email": bool(settings.smtp_host), "demo": settings.is_dev}


def _robot_seen(robot_id, online: bool):
    with system_session() as s:
        r = s.get(Robot, robot_id)
        if r:
            r.online, r.last_seen_at = online, utcnow()
            s.commit()


_cleanup: set[asyncio.Task] = set()


async def _robot_left(robot: Robot):
    if hub.robot_online(robot.elder_id):  # the screen and the sensor agent may both be connected
        return
    await asyncio.to_thread(_robot_seen, robot.id, False)
    hub.publish(robot.elder_id, "robot.status", {"robot_id": robot.id, "online": False}, to="caregivers")
    for cid, (e, _) in list(robots.active_calls.items()):
        if e == robot.elder_id:
            robots.active_calls.pop(cid, None)
            hub.publish(e, "call.ended", {"id": cid, "status": "ended"}, to="caregivers")


async def _authenticate(sock: WebSocket):
    hello = await asyncio.wait_for(sock.receive_json(), 10)
    if isinstance(hello, dict) and hello.get("token"):
        tok = str(hello["token"])
        robot = await asyncio.to_thread(robot_from_token, tok)
        return (Client(sock, robot_elder=robot.elder_id, token_hash=digest(tok)), robot) if robot else (None, None)
    tok = sock.cookies.get(COOKIE)
    u = await asyncio.to_thread(user_from_token, tok)
    return (Client(sock, user_id=u.id, token_hash=digest(tok), elders=await asyncio.to_thread(hub.load_elders, u.id)) if u else None), None


@app.websocket("/api/ws")
async def ws(sock: WebSocket):
    """Caregivers authenticate by cookie. Robots send {"type":"auth","token":...} first, so the token never appears in a URL."""
    origin = (sock.headers.get("origin") or "").rstrip("/")
    if origin and origin not in settings.origins:
        return await sock.close(code=4403)
    await sock.accept()
    try:
        c, robot = await _authenticate(sock)
    except (asyncio.TimeoutError, WebSocketDisconnect, ValueError, KeyError):
        with contextlib.suppress(Exception):
            await sock.close(code=4400)
        return
    if not c:
        return await sock.close(code=4401)
    hub.clients.add(c)
    turn = [{"urls": settings.turn_url, "username": settings.turn_username, "credential": settings.turn_password}] if settings.turn_url else []
    try:
        if robot:
            await asyncio.to_thread(_robot_seen, robot.id, True)
            hub.publish(robot.elder_id, "robot.status", {"robot_id": robot.id, "online": True}, to="caregivers")
        await sock.send_json({"event": "ready", "data": {"turn": turn}})
        while True:
            m = await sock.receive_json()
            kind = m.get("type") if isinstance(m, dict) else None
            if kind == "ping":
                if robot:
                    await asyncio.to_thread(_robot_seen, robot.id, True)
                await sock.send_json({"event": "pong"})
            elif kind == "signal" and (call := robots.active_calls.get(str(m.get("call_id")))):
                elder_id, cg = call
                data = {"call_id": m["call_id"], "payload": m.get("payload")}
                if c.robot_elder == elder_id:
                    hub.publish(elder_id, "call.signal", data, to="caregivers", user_id=cg)
                elif c.user_id == cg and elder_id in c.elders:
                    hub.publish(elder_id, "call.signal", data, to="robot")
    except (WebSocketDisconnect, RuntimeError, ValueError):
        pass
    finally:
        hub.clients.discard(c)
        if robot:  # a separate task, so it finishes even though this connection is being torn down
            task = asyncio.create_task(_robot_left(robot))
            _cleanup.add(task)
            task.add_done_callback(_cleanup.discard)


mount(app)  # last, because it answers every remaining path
