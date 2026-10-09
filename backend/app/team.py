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
