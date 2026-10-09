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
