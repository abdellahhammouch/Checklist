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
