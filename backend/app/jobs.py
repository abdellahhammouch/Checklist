import os
import secrets
from datetime import time, timedelta
from typing import Literal

from celery import Celery
from fastapi import Request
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


def scan(db, at):
    users = db.query(User).filter_by(active=True).all()
    team = db.get(Team, 1)
    settings = Preferences(**(team.defaults if team else {}))
    prefs = {u.id: Preferences(**u.preferences) for u in users}
    rest = {u.id: resting(db, u, at, prefs[u.id]) for u in users}

    def deliver(user, kind, title, body, target, stamp):
        if rest[user.id] or kind in prefs[user.id].disabled:
            return
        key = f"{user.id}/{target}/{kind}/{stamp}"
        if db.query(Notice).filter_by(key=key).first():
            return
        try:
            with db.begin_nested():
                db.add(
                    Notice(
                        owner=user.id,
                        kind=kind,
                        title=title,
                        message=body,
                        target=target,
                        key=key,
                    )
                )
        except IntegrityError:
            pass

    for u in users:
        local = at.astimezone(zone(u.zone))
        day = local.date()
        pref = prefs[u.id]
        if not rest[u.id]:
            db.query(Notice).filter_by(owner=u.id, kind="queued").update(
                {"kind": "reminder", "archived": "reminder" in pref.disabled}
            )
        work = (
            db.query(Task)
            .filter(
                Task.owner == u.id,
                Task.day.between(day - timedelta(days=1), day + timedelta(days=1)),
                Task.category != "break",
                Task.status.notin_(["Cancelled", "Postponed"]),
            )
            .all()
        )
        if (
            any(t.day == day for t in work)
            and local.time() >= time(21, 30)
            and not db.query(Record)
            .filter_by(owner=u.id, kind="review", day=day, title="Submitted")
            .first()
        ):
            deliver(
                u,
                "review",
                "Daily review",
                "Record what you learned today.",
                "review",
                day,
            )
        for project in db.query(Project).filter(
            Project.owner == u.id,
            Project.deadline.between(day, day + timedelta(days=1)),
            Project.status.notin_(["Archived", "Delivered"]),
        ):
            deliver(
                u,
                "deadline",
                "Deadline approaching",
                project.title,
                project.id,
                project.deadline,
            )
        for t in work:
            if t.status == "Completed":
                continue
            start = instant(t.day, t.start, t.zone)
            end = instant(t.day, t.end, t.zone)
            if t.status == "Pending" and start - timedelta(minutes=5) <= at < start:
                deliver(u, "before", "Starting in five minutes", t.title, t.id, start)
            if t.status == "Pending" and start <= at < min(
                start + timedelta(minutes=5), end
            ):
                deliver(u, "start", "Ready to start?", t.title, t.id, start)
            delay = end + timedelta(minutes=pref.delay)
            if end <= at < delay:
                deliver(u, "end", "Ready to update your task?", t.title, t.id, end)
            if delay <= at < end + timedelta(days=1):
                deliver(
                    u,
                    "late",
                    "Need help or more time?",
                    t.title + " · Adjust your plan if needed.",
                    t.id,
                    end,
                )
                if t.shared and pref.escalation and settings.escalation:
                    for admin in users:
                        if admin.admin and admin.id != u.id:
                            deliver(
                                admin,
                                "late",
                                "Check in with " + u.first,
                                t.title,
                                t.id,
                                end,
                            )
    db.query(Rate).filter(Rate.id < str(int(at.timestamp() / 300) - 1) + ":").delete()
    db.query(Grant).filter(Grant.expires < at).delete()
    db.commit()


@app.task(name="hub.scan")
def reminders():
    with Session() as db:
        scan(db, now())


@api.post("/internal/reminders", include_in_schema=False)
def scheduled_scan(request: Request, db: DB):
    """Supabase Cron calls the same idempotent scan as the local Beat worker."""
    key = os.getenv("HUB_CRON_SECRET", "")
    require(os.getenv("HUB_SERVERLESS") == "1" and len(key) >= 32)
    require(
        secrets.compare_digest(
            request.headers.get("authorization", "").encode(),
            ("Bearer " + key).encode(),
        ),
        "Unauthorized",
        401,
    )
    scan(db, now())
    return {"ok": True}
