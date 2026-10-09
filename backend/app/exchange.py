from datetime import date, time, timedelta
from typing import Literal

from pydantic import Field, model_validator

from .auth import DB, Input, Me, api, audit, require, zone
from .db import Entry, Record, Task
from .planning import (
    Details,
    Priority,
    Schedule,
    Title,
    apply,
    conflict,
    instant,
    target,
    validate,
)


class PlanTask(Details):
    external_id: Title
    title: Title
    start_time: time
    end_time: time
    category: str
    priority: Priority
    estimated_minutes: int = Field(gt=0, le=1440)


class Day(Input):
    date: date
    timezone: str
    project_name: str = ""
    learning_objectives: list[Title] = []
    tasks: list[PlanTask] = Field(min_length=1, max_length=100)


class Daily(Day):
    schema_version: Literal["1.0"]
    plan_type: Literal["daily"]


class Weekly(Input):
    schema_version: Literal["1.0"]
    plan_type: Literal["weekly"]
    days: list[Day] = Field(min_length=1, max_length=7)

    @model_validator(mode="after")
    def unique(self):
        dates = {d.date for d in self.days}
        if len(dates) != len(self.days) or max(dates) - min(dates) > timedelta(days=6):
            raise ValueError("Use unique dates in one seven-day period")
        return self


class Import(Input):
    plan: Daily | Weekly = Field(discriminator="plan_type")
    owner: str | None = None
    project: str | None = None
    shared: bool = False
    mode: Literal["merge", "skip", "replace"] = "merge"
    confirm: bool = False


@api.post("/imports")
def ingest(p: Import, db: DB, me: Me):
    u = target(db, me, p.owner)
    rows = []
    for d in [p.plan] if isinstance(p.plan, Daily) else p.plan.days:
        zone(d.timezone)
        require(
            d.timezone == u.zone, "Plan timezone must match the recipient profile", 422
        )
        seen = set()
        added = 0
        for raw in d.tasks:
            item = Schedule(
                day=d.date,
                start=raw.start_time,
                end=raw.end_time,
                title=raw.title,
                category=raw.category,
                priority=raw.priority,
                project=p.project,
                shared=p.shared,
                details=Details(**raw.model_dump(include=set(Details.model_fields))),
            )
            validate(item, u.zone)
            require(
                (
                    instant(item.day, item.end, u.zone)
                    - instant(item.day, item.start, u.zone)
                ).total_seconds()
                == raw.estimated_minutes * 60,
                "Duration mismatch for " + raw.title,
                422,
            )
            require(
                raw.external_id not in seen, "Repeated external_id within plan", 422
            )
            seen.add(raw.external_id)
            q = db.query(Task).filter_by(owner=u.id, day=d.date).with_for_update()
            if me.id != u.id:
                q = q.filter_by(shared=True)
            existing = (
                q.filter_by(external=raw.external_id).first()
                or q.filter_by(title=item.title, start=item.start, end=item.end).first()
            )
            if existing and me.id != u.id and existing.creator != me.id:
                require(False, "Only the original assigner may reimport this task", 409)
            overlap = conflict(db, u.id, item, existing.id if existing else None)
            action = "create"
            if existing:
                action = "replace" if p.mode == "replace" else "skip duplicate"
            if overlap:
                action = "skip conflict" if p.mode == "skip" else "conflict"
            if action == "replace" and (
                existing.status != "Pending"
                or existing.reflection
                or existing.details.get("done")
                or db.query(Entry).filter_by(task=existing.id).first()
            ):
                action = "protected"
            rows.append(
                dict(
                    day=d.date,
                    start=item.start,
                    end=item.end,
                    title=item.title,
                    action=action,
                    project=d.project_name,
                )
            )
            if action in ("create", "replace"):
                t = apply(db, me, u, item, existing)
                t.external = raw.external_id
                db.flush()
                added += 1
        if added:
            for objective in d.learning_objectives:
                if (
                    not db.query(Record)
                    .filter_by(owner=u.id, day=d.date, title=objective, kind="goal")
                    .first()
                ):
                    db.add(
                        Record(
                            owner=u.id,
                            kind="goal",
                            day=d.date,
                            title=objective,
                            shared=p.shared or u.id != me.id,
                        )
                    )
    if p.confirm:
        require(
            not any(r["action"] in ("protected", "conflict") for r in rows),
            "Resolve conflicts or choose skip",
            409,
        )
        db.add(
            Record(
                owner=u.id,
                kind="import",
                title=p.mode,
                day=d.date,
                details={
                    "changes": str(
                        sum(r["action"] in ("create", "replace") for r in rows)
                    )
                },
            )
        )
        audit(db, me, "Plan imported", u.id, me.id != u.id or p.shared)
        db.commit()
    else:
        db.rollback()
    return rows
