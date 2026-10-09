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
