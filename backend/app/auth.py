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
