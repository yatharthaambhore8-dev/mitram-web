import hashlib
import re
import secrets
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import scoped_session, system_session
from .models import AuthSession, CareLink, Robot, User

COOKIE = "mitram_session"
RANK = {"viewer": 0, "caregiver": 1, "owner": 2}
_ph = PasswordHasher()
_DUMMY = _ph.hash("not-a-real-password")


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def hash_password(p: str) -> str:
    return _ph.hash(p)


def check_password(hashed: str | None, p: str) -> bool:
    try:  # always do the work, so response time does not reveal which emails exist
        return _ph.verify(hashed or _DUMMY, p) and hashed is not None
    except Argon2Error:
        return False


def norm_email(v: str) -> str:
    v = v.strip().lower()
    if len(v) > 254 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]{2,}", v):
        raise ValueError("Enter a valid email address")
    return v


def norm_phone(v: str | None) -> str | None:
    """Indian numbers may be typed as 98xxxxxxxx, 098..., +91 98...; other countries need +country code."""
    if not v or not v.strip():
        return None
    d = re.sub(r"[\s\-()]", "", v)
    if m := re.fullmatch(r"(?:\+?91|0)?([6-9]\d{9})", d):
        return "+91" + m[1]
    if re.fullmatch(r"\+(?!91)\d{8,15}", d):
        return d
    raise ValueError("Enter a 10-digit Indian mobile number, or a number starting with + and the country code")


# ---- very small fixed-window limiter (per process) for sign-in, reset and pairing
_hits: dict[str, deque] = defaultdict(deque)


def rate_limit(key: str, limit: int = 8, window: int = 300):
    q, t = _hits[key], time.monotonic()
    while q and q[0] < t - window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many attempts. Wait five minutes and try again.")
    q.append(t)
    if len(_hits) > 5000:
        for k in [k for k, v in _hits.items() if not v or v[-1] < t - window]:
            _hits.pop(k, None)


def start_session(db: Session, user: User, request: Request, response: Response):
    token = secrets.token_urlsafe(32)
    db.add(AuthSession(token_hash=digest(token), user_id=user.id, expires_at=utcnow() + timedelta(days=settings.session_days),
                       user_agent=(request.headers.get("user-agent") or "")[:200]))
    db.commit()
    response.set_cookie(COOKIE, token, max_age=settings.session_days * 86400, httponly=True, samesite="lax", secure=not settings.is_dev, path="/")


def user_from_token(token: str | None) -> User | None:
    if not token:
        return None
    with system_session() as s:
        return s.scalar(select(User).join(AuthSession, AuthSession.user_id == User.id)
                        .where(AuthSession.token_hash == digest(token), AuthSession.expires_at > utcnow(), User.is_active))


def current_user(request: Request) -> User:
    u = user_from_token(request.cookies.get(COOKIE))
    if not u:
        raise HTTPException(401, "Please sign in")
    return u


def user_db(user: User = Depends(current_user)):
    with scoped_session(user_id=user.id) as s:
        yield s


def elder_access(min_role: str = "viewer"):
    """Dependency: the signed-in caregiver must hold an active link of at least `min_role` to {elder_id}."""
    def dep(elder_id: uuid.UUID, user: User = Depends(current_user)) -> CareLink:
        with system_session() as s:
            link = s.scalar(select(CareLink).where(CareLink.elder_id == elder_id, CareLink.caregiver_id == user.id, CareLink.revoked_at.is_(None)))
        if not link:
            raise HTTPException(404, "Profile not found")
        if RANK[link.role] < RANK[min_role]:
            raise HTTPException(403, "Your access does not allow this change")
        return link
    return dep


VIEW, CARE, OWN = (Depends(elder_access(r)) for r in ("viewer", "caregiver", "owner"))


def robot_from_token(token: str | None) -> Robot | None:
    if not token:
        return None
    with system_session() as s:
        return s.scalar(select(Robot).where(Robot.token_hash == digest(token)))


def current_robot(request: Request) -> Robot:
    h = request.headers.get("authorization", "")
    r = robot_from_token(h[7:] if h.startswith("Bearer ") else None)
    if not r:
        raise HTTPException(401, "This robot is not paired")
    return r


def robot_db(robot: Robot = Depends(current_robot)):
    with scoped_session(elder_id=robot.elder_id) as s:
        yield s
