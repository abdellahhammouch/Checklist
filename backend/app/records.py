from datetime import date
from typing import Literal

from sqlalchemy import or_

from .auth import DB, Input, Me, api, audit, require
from .db import Record, data
from .planning import Title, own


class Note(Input):
    title: Title
    day: date
    kind: Literal["review", "goal", "skill", "objective"]
    shared: bool = False
    details: dict[str, str] = {}


@api.get("/records")
def notes(db: DB, me: Me, team: bool = False):
    require(not team or me.admin)
    q = db.query(Record)
    if team:
        q = q.filter_by(shared=True)
    else:
        q = q.filter(or_(Record.owner == me.id, Record.kind == "objective"))
    return [data(r) for r in q.order_by(Record.updated.desc())]


@api.post("/records")
@api.put("/records/{rid}")
def save(p: Note, db: DB, me: Me, rid: str | None = None):
    require(p.kind != "objective" or me.admin)
    r = own(db, Record, rid, me) if rid else Record(owner=me.id)
    require(not rid or r.kind == p.kind)
    if p.kind == "review":
        require(p.title in ("Draft", "Submitted"), "Invalid review state", 422)
        require(
            all(
                p.details.get(k, "") in ("", "1", "2", "3", "4", "5")
                for k in ("fatigue", "focus")
            ),
            "Use a score from 1 to 5",
            422,
        )
        if rid:
            db.add(
                Record(
                    owner=me.id,
                    kind="revision",
                    title=r.title,
                    day=r.day,
                    details=r.details,
                )
            )
    for k, v in p.model_dump().items():
        setattr(r, k, v)
    if p.kind == "objective":
        r.shared = True
    db.add(r)
    db.flush()
    audit(db, me, p.kind + " saved", r.id, r.shared)
    db.commit()
    return r.id


@api.put("/targets")
def targets(p: dict[str, int], db: DB, me: Me):
    require(
        all(0 <= v <= 100 for v in p.values()), "Use percentages from 0 to 100", 422
    )
    me.targets = p
    db.commit()
    return True
