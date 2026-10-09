from typing import Literal

from fastapi import Query

from .auth import DB, Admin, Input, Me, Preferences, api, audit, require
from .db import Audit, Blocker, Entry, Notice, Reply, Task, Team, User, data, now
from .planning import Title, own


class Problem(Input):
    task: str
    title: Title
    shared: bool = False
    details: dict[str, str] = {}


class Response(Input):
    message: Title | str
    status: Literal["Open", "Investigating", "Resolved", "Dismissed"]


def send(db, me, u, kind, title, message, target):
    if kind not in u.preferences.get("disabled", []):
        db.add(
            Notice(
                owner=u.id,
                sender=me.id,
                title=title,
                message=message,
                target=target,
                kind=kind,
            )
        )


@api.get("/blockers")
def problems(me: Me, db: DB, team: bool = False):
    require(not team or me.admin)
    q = db.query(Blocker).filter(Blocker.shared if team else Blocker.owner == me.id)
    return [
        dict(
            **data(b),
            replies=[
                data(r)
                for r in db.query(Reply).filter_by(blocker=b.id).order_by(Reply.created)
            ],
        )
        for b in q.order_by(Blocker.updated.desc())
    ]


@api.post("/blockers")
def report(p: Problem, me: Me, db: DB):
    t = own(db, Task, p.task, me)
    b = Blocker(owner=me.id, **p.model_dump())
    db.add(b)
    t.status = "Blocked"
    db.query(Entry).filter_by(task=t.id, stopped=None).update({"stopped": now()})
    db.flush()
    if p.shared:
        for u in db.query(User).filter_by(admin=True, active=True):
            if u.id != me.id:
                send(db, me, u, "blocker", "Help requested", b.title, b.id)
    audit(db, me, "Blocker reported", b.id, p.shared)
    db.commit()
    return b.id


@api.post("/blockers/{bid}")
def respond(bid: str, p: Response, me: Me, db: DB):
    b = db.get(Blocker, bid, with_for_update=True)
    require(b and (b.owner == me.id or (b.shared and me.admin)))
    b.status = p.status
    b.updated = now()
    b.resolved = now() if b.status in ("Resolved", "Dismissed") else None
    db.add(Reply(owner=me.id, blocker=bid, message=p.status + " · " + p.message))
    if me.id != b.owner:
        send(
            db, me, db.get(User, b.owner), "blocker", "Blocker response", p.message, bid
        )
    audit(db, me, "Blocker " + p.status, b.id, b.shared)
    db.commit()
    return True


@api.get("/audit-logs")
def logs(me: Admin, db: DB, offset: int = Query(0, ge=0)):
    return [
        data(a)
        for a in db.query(Audit)
        .filter_by(shared=True)
        .order_by(Audit.created.desc())
        .offset(offset)
        .limit(100)
    ]


@api.get("/admin")
def defaults(me: Admin, db: DB):
    row = db.get(Team, 1)
    return row.defaults if row else Preferences().model_dump(mode="json")


@api.put("/admin")
def configure(p: Preferences, me: Admin, db: DB):
    db.merge(Team(id=1, defaults=p.model_dump(mode="json")))
    audit(db, me, "Notification defaults changed", "team")
    db.commit()
    return True
