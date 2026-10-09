import os
from datetime import time, timedelta
from typing import Literal

from celery import Celery
from sqlalchemy.exc import IntegrityError

from .auth import DB, Admin, Input, Me, Preferences, api, audit, require, zone
from .db import (
    Grant,
    Notice,
    Project,
    Rate,
    Record,
    Session,
    Task,
    Team,
    User,
    data,
    now,
)
from .planning import Title, instant, own
from .team import send

app = Celery("hub", broker=os.getenv("REDIS_URL", "redis://localhost"))
app.conf.beat_schedule = {"scan": {"task": "hub.scan", "schedule": 60.0}}


class Message(Input):
    recipient: str | None = None
    kind: Literal[
        "reminder", "announcement", "update", "help", "encouragement", "proposal"
    ]
    title: Title
    message: Title
    target: str = ""


@api.post("/notifications")
def message(p: Message, me: Admin, db: DB):
    users = db.query(User).filter_by(active=True)
    if p.recipient:
        users = users.filter_by(id=p.recipient)
    require(users.first())
    for u in users:
        if p.kind == "reminder" and resting(db, u, now(), Preferences(**u.preferences)):
            if "reminder" not in u.preferences.get("disabled", []):
                send(db, me, u, "queued", p.title, p.message, p.target)
        else:
            send(db, me, u, p.kind, p.title, p.message, p.target)
    audit(db, me, "Sent " + p.kind, p.recipient or "team")
    db.commit()
    return True
