import secrets
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select

from ..config import settings
from ..db import system_session
from ..hub import hub
from ..models import AuthSession, Caregiver, PasswordReset, User, UserPreference
from ..security import (COOKIE, check_password, current_user, digest, hash_password, norm_email, norm_phone, rate_limit,
                        start_session, utcnow)
from ..services import row, send_mail

router = APIRouter(prefix="/auth", tags=["Authentication"])
Password = Field(min_length=10, max_length=128)
Lang = Literal["en", "hi", "mr"]


class Login(BaseModel):
    email: str
    password: str = Field(max_length=128)
    _e = field_validator("email")(norm_email)


class Register(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str
    phone: str | None = None
    password: str = Password
    language: Lang = "en"
    accept_privacy: bool
    _e = field_validator("email")(norm_email)
    _p = field_validator("phone")(norm_phone)

    @field_validator("accept_privacy")
    @classmethod
    def _accept(cls, v):
        if not v:
            raise ValueError("Please read and accept the privacy notice")
        return v


class Forgot(BaseModel):
    email: str
    _e = field_validator("email")(norm_email)


class Reset(BaseModel):
    token: str = Field(max_length=100)
    password: str = Password


class ChangePassword(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Password


class ProfilePatch(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=120)
    phone: str | None = None
    city: str | None = Field(None, max_length=120)
    country: str | None = Field(None, max_length=80)
    _p = field_validator("phone")(norm_phone)


class Prefs(BaseModel):
    language: Lang | None = None
    notify_emergency: bool | None = None
    notify_medicine: bool | None = None
    notify_device: bool | None = None
    notify_activity: bool | None = None
    email_alerts: bool | None = None
    large_text: bool | None = None
    reduce_motion: bool | None = None


def me_payload(user_id):
    with system_session() as s:
        u, c, p = s.get(User, user_id), s.get(Caregiver, user_id), s.get(UserPreference, user_id)
        return {**row(u), "city": c and c.city, "country": c and c.country, "preferences": row(p, "user_id")}


@router.post("/register", status_code=201)
def register(body: Register, request: Request, response: Response):
    rate_limit(f"reg:{request.client.host}", 10)
    with system_session() as s:
        if s.scalar(select(User.id).where(User.email == body.email)):
            raise HTTPException(409, "An account with this email already exists. Sign in, or reset the password.")
        u = User(email=body.email, phone=body.phone, full_name=body.full_name.strip(), password_hash=hash_password(body.password))
        s.add(u)
        s.flush()
        s.add_all([Caregiver(user_id=u.id), UserPreference(user_id=u.id, language=body.language)])
        s.commit()
        start_session(s, u, request, response)
        uid = u.id
    return me_payload(uid)


@router.post("/login")
def login(body: Login, request: Request, response: Response):
    rate_limit(f"login:{request.client.host}:{body.email}")
    with system_session() as s:
        u = s.scalar(select(User).where(User.email == body.email))
        if not check_password(u and u.password_hash, body.password) or not u.is_active:
            raise HTTPException(401, "The email or password is not correct")
        start_session(s, u, request, response)
        uid = u.id
    return me_payload(uid)


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response):
    if t := request.cookies.get(COOKIE):
        with system_session() as s:
            s.execute(delete(AuthSession).where(AuthSession.token_hash == digest(t)))
            s.commit()
        hub.drop(token_hash=digest(t))
    response.delete_cookie(COOKIE, path="/")


@router.get("/me")
def me(user: User = Depends(current_user)):
    return me_payload(user.id)


@router.patch("/me")
def update_me(body: ProfilePatch, user: User = Depends(current_user)):
    with system_session() as s:
        u, c = s.get(User, user.id), s.get(Caregiver, user.id)
        for k, v in body.model_dump(exclude_unset=True).items():
            if k == "full_name" and not v:
                continue
            setattr(c if k in ("city", "country") else u, k, v)
        s.commit()
    return me_payload(user.id)


@router.patch("/me/preferences")
def update_prefs(body: Prefs, user: User = Depends(current_user)):
    with system_session() as s:
        p = s.get(UserPreference, user.id)
        for k, v in body.model_dump(exclude_none=True).items():
            setattr(p, k, v)
        s.commit()
    return me_payload(user.id)


@router.post("/change-password", status_code=204)
def change_password(body: ChangePassword, request: Request, user: User = Depends(current_user)):
    rate_limit(f"chg:{user.id}")
    with system_session() as s:
        u = s.get(User, user.id)
        if not check_password(u.password_hash, body.current_password):
            raise HTTPException(400, "The current password is not correct")
        u.password_hash = hash_password(body.new_password)
        s.execute(delete(AuthSession).where(AuthSession.user_id == u.id, AuthSession.token_hash != digest(request.cookies[COOKIE])))
        s.commit()


@router.post("/forgot-password")
def forgot(body: Forgot, request: Request):
    rate_limit(f"forgot:{request.client.host}", 6)
    out = {"message": "If this email has an account, a reset link is on its way."}
    with system_session() as s:
        u = s.scalar(select(User).where(User.email == body.email, User.is_active))
        if u:
            t = secrets.token_urlsafe(32)
            link = f"{settings.public_url}/reset-password?token={t}"
            s.add(PasswordReset(token_hash=digest(t), user_id=u.id, expires_at=utcnow() + timedelta(minutes=45)))
            s.commit()
            sent = send_mail(u.email, "Reset your MITRAM Care Connect password",
                             f"Open this link within 45 minutes to choose a new password:\n\n{link}\n\nIf you did not ask for this, ignore this mail.")
            if settings.is_dev and not sent:
                out["dev_reset_link"] = link  # only in development, when no mail server is configured
    return out


@router.post("/reset-password", status_code=204)
def reset(body: Reset, request: Request):
    rate_limit(f"reset:{request.client.host}", 10)
    with system_session() as s:
        r = s.get(PasswordReset, digest(body.token), with_for_update=True)
        if not r or r.used_at or r.expires_at < utcnow():
            raise HTTPException(400, "This reset link has expired or was already used. Ask for a new one.")
        uid, r.used_at = r.user_id, utcnow()
        s.get(User, uid).password_hash = hash_password(body.password)
        s.execute(delete(AuthSession).where(AuthSession.user_id == uid))
        s.commit()
    hub.drop(user_id=uid)
