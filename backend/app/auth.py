import hashlib
import os
import secrets
from datetime import time, timedelta
from typing import Annotated, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from sqlalchemy.orm import Session as Connection

from .db import Audit, Grant, Rate, Session, Team, User, data, now, utc

api = APIRouter(prefix="/api/v1")
hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_hex())
secure = os.getenv("SECURE_COOKIE", "true") == "true"
cookie = "__Host-hub" if secure else "hub"


def require(ok, message="Not found", status=404):
    if not ok:
        raise HTTPException(status, message)


def database():
    with Session() as db:
        yield db


DB = Annotated[Connection, Depends(database)]


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def audit(db, user, action, target, shared=True):
    db.add(Audit(actor=user.id, action=action, target=target, shared=shared))


def issue(db, kind, email, owner=None):
    raw = secrets.token_urlsafe(32)
    db.add(
        Grant(
            id=digest(raw),
            email=email,
            kind=kind,
            owner=owner,
            expires=now()
            + timedelta(hours={"session": 24, "invite": 48, "reset": 1}[kind]),
        )
    )
    return raw


def check(db, key, kind, lock=False):
    grant = db.get(Grant, digest(key), with_for_update=lock)
    require(
        grant and grant.kind == kind and utc(grant.expires) > now(),
        "Invalid or expired credentials",
        401,
    )
    return grant


def current(request: Request, db: DB):
    user = db.get(User, check(db, request.cookies.get(cookie, ""), "session").owner)
    require(user and user.active, "Sign in required", 401)
    return user


Me = Annotated[User, Depends(current)]


def admin(me: Me):
    require(me.admin, "Administrator access required", 403)
    return me


Admin = Annotated[User, Depends(admin)]


def limit(request: Request, db: DB):
    from sqlalchemy.dialects import postgresql, sqlite

    window = int(now().timestamp() / 300)
    key = f"{window}:{digest(request.client.host)}"
    dialect = postgresql if db.bind.dialect.name == "postgresql" else sqlite
    query = (
        dialect.insert(Rate)
        .values(id=key, count=1)
        .on_conflict_do_update(index_elements=["id"], set_={"count": Rate.count + 1})
        .returning(Rate.count)
    )
    hits = db.scalar(query)
    db.commit()
    require(hits <= 35, "Please try again in five minutes", 429)


def verify(user, password):
    try:
        return (
            hasher.verify(user.password if user else dummy, password)
            and user
            and user.active
        )
    except VerificationError:
        return False


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=12000)


class Address(Input):
    email: EmailStr


class Login(Address):
    password: str


class Password(Input):
    password: str = Field(min_length=12, max_length=256)


class Redeem(Password):
    token: str
    first: str = Field(default="", max_length=80)
    last: str = Field(default="", max_length=80)


class Change(Password):
    old: str


class Preferences(Input):
    quiet_start: time = time(22)
    quiet_end: time = time(8)
    delay: int = Field(default=15, ge=1, le=720)
    escalation: bool = False
    disabled: list[str] = []

    @field_validator("quiet_start", "quiet_end")
    @classmethod
    def quiet_local(cls, v):
        if v.tzinfo:
            raise ValueError("Use local time without an offset")
        return v


def zone(value):
    try:
        return ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, "Unknown timezone")


class Profile(Address):
    first: str = Field(min_length=1, max_length=80)
    last: str = Field(max_length=80)
    zone: str
    language: Literal["en", "fr"]
    preferences: Preferences

    @field_validator("zone")
    @classmethod
    def valid(cls, v):
        zone(v)
        return v


class Role(Input):
    admin: bool
    active: bool


def public(u):
    return data(u, "password", "preferences", "templates", "targets", "language")


@api.post("/auth/login", dependencies=[Depends(limit)])
def login(p: Login, db: DB, response: Response):
    u = db.query(User).filter_by(email=p.email.lower()).first()
    require(verify(u, p.password), "Invalid or expired credentials", 401)
    token = issue(db, "session", u.email, u.id)
    db.commit()
    response.set_cookie(
        cookie, token, secure=secure, httponly=True, samesite="lax", max_age=86400
    )
    return public(u)


@api.post("/auth/logout")
def logout(request: Request, response: Response, db: DB):
    db.query(Grant).filter_by(
        id=digest(request.cookies.get(cookie, "")), kind="session"
    ).delete()
    db.commit()
    response.delete_cookie(cookie, secure=secure, httponly=True)
    return True


@api.post("/members/invite")
def invite(p: Address, me: Admin, db: DB):
    email = p.email.lower()
    require(not db.query(User).filter_by(email=email).first(), "Already a member", 409)
    token = issue(db, "invite", email)
    audit(db, me, "Invitation created", "team")
    db.commit()
    return {"token": token}


def revoke(db, u):
    db.query(Grant).filter_by(owner=u.id).delete()


@api.post("/auth/{kind}", dependencies=[Depends(limit)])
def redeem(
    kind: Literal["invite", "reset", "password"],
    p: Redeem | Change,
    db: DB,
    request: Request,
):
    if kind == "password":
        u = current(request, db)
        require(isinstance(p, Change) and verify(u, p.old), "Invalid credentials", 401)
        revoke(db, u)
    else:
        require(isinstance(p, Redeem), "Token required", 422)
        grant = check(db, p.token, kind, True)
        if kind == "invite":
            require(p.first.strip(), "First name required", 422)
            team = db.get(Team, 1)
            u = User(
                email=grant.email,
                first=p.first,
                last=p.last,
                preferences=team.defaults if team else {},
            )
            db.add(u)
            db.delete(grant)
        else:
            u = db.get(User, grant.owner)
            require(u.active)
            revoke(db, u)
    u.password = hasher.hash(p.password)
    db.commit()
    return True


@api.get("/users/me")
def profile(me: Me):
    return data(me, "password")


@api.put("/users/me")
def update(p: Profile, me: Me, db: DB):
    for k, v in p.model_dump(mode="json").items():
        setattr(me, k, v)
    me.email = p.email.lower()
    db.commit()
    return True


@api.get("/members")
def members(me: Me, db: DB):
    rows = db.query(User).order_by(User.first).all()
    return [
        public(u) if me.admin else dict(id=u.id, first=u.first, last=u.last)
        for u in rows
        if u.active or me.admin
    ]


@api.put("/members/{uid}")
def role(uid: str, p: Role, me: Admin, db: DB):
    admins = (
        db.query(User)
        .filter_by(admin=True, active=True)
        .order_by(User.id)
        .with_for_update()
        .all()
    )
    u = db.get(User, uid, with_for_update=True)
    require(u)
    require(
        u not in admins or len(admins) > 1 or (p.admin and p.active),
        "Keep at least one active administrator",
        409,
    )
    u.admin, u.active = p.admin, p.active
    revoke(db, u)
    audit(db, me, f"Member active={p.active}, admin={p.admin}", uid)
    db.commit()
    return True
