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


@api.get("/notifications")
def inbox(me: Me, db: DB):
    return [
        data(n, "key")
        for n in db.query(Notice)
        .filter_by(owner=me.id, archived=False)
        .filter(Notice.kind != "queued")
        .order_by(Notice.created.desc())
    ]


@api.patch("/notifications/{nid}")
def read(nid: str, me: Me, db: DB, archive: bool = False):
    if nid == "all":
        db.query(Notice).filter(Notice.kind != "queued").filter_by(
            owner=me.id, read=None
        ).update({"read": now()})
    else:
        n = own(db, Notice, nid, me)
        if not n.read:
            n.read = now()
        if archive:
            n.archived = True
    db.commit()
    return True


def resting(db, u, at, p):
    local = at.astimezone(zone(u.zone))
    clock = local.time()
    a, b = p.quiet_start, p.quiet_end
    quiet = a <= clock < b if a <= b else clock >= a or clock < b
    return (
        quiet
        or db.query(Task)
        .filter(
            Task.owner == u.id,
            Task.day == local.date(),
            Task.category == "break",
            Task.status != "Cancelled",
            Task.start <= clock,
            Task.end > clock,
        )
        .first()
    )
