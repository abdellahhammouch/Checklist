from datetime import date, datetime, time, timedelta
from typing import Annotated, Literal

from fastapi import Query
from pydantic import Field
from sqlalchemy import or_

from .auth import DB, Input, Me, api, audit, require, zone
from .db import Entry, Membership, Notice, Project, Task, User, data, now, utc

categories = [
    "project_development",
    "theory",
    "mathematics",
    "machine_learning",
    "deep_learning",
    "generative_ai",
    "software_engineering",
    "data_engineering",
    "mlops",
    "testing",
    "debugging",
    "research",
    "documentation",
    "english",
    "french",
    "code_review",
    "portfolio",
    "interview_preparation",
    "meeting",
    "break",
    "other",
]
statuses = Literal[
    "Pending", "In progress", "Completed", "Blocked", "Postponed", "Cancelled"
]
Priority = Literal["low", "medium", "high", "critical"]
Title = Annotated[str, Field(min_length=1, max_length=180, pattern=r"\S")]


class ProjectInput(Input):
    title: Title
    start: date | None = None
    deadline: date | None = None
    status: Literal[
        "Planned",
        "In progress",
        "Testing",
        "Ready for delivery",
        "Delivered",
        "Archived",
    ] = "Planned"
    shared: bool = False
    details: dict[str, str] = {}
    collaborators: list[str] = []


def projects_for(db, u):
    return db.query(Project).filter(
        or_(
            Project.owner == u.id,
            Project.shared & u.admin,
            Project.id.in_(db.query(Membership.project).filter_by(owner=u.id)),
        )
    )


@api.get("/projects")
def projects(db: DB, me: Me):
    return [
        dict(
            **data(p),
            collaborators=[
                m.owner for m in db.query(Membership).filter_by(project=p.id)
            ],
        )
        for p in projects_for(db, me).order_by(Project.deadline)
    ]


@api.post("/projects")
@api.put("/projects/{pid}")
def project(p: ProjectInput, db: DB, me: Me, pid: str | None = None):
    item = db.get(Project, pid) if pid else Project(owner=me.id)
    require(item and item.owner == me.id)
    require(
        not (p.start and p.deadline and p.start > p.deadline),
        "Check project dates",
        422,
    )
    for k, v in p.model_dump(exclude={"collaborators"}).items():
        setattr(item, k, v)
    db.add(item)
    db.flush()
    db.query(Membership).filter_by(project=item.id).delete()
    for uid in set(p.collaborators):
        require(db.get(User, uid))
        db.add(Membership(owner=uid, project=item.id))
    audit(db, me, "Project saved", item.id, item.shared)
    db.commit()
    return item.id


class Details(Input):
    description: str = ""
    estimated_minutes: int | None = Field(None, gt=0, le=1440)
    learning_method: Literal[
        "theory", "implementation", "experiments", "explanation", ""
    ] = ""
    expected_result: str = ""
    completion_criteria: list[str] = []
    skills: list[str] = []
    subtasks: list[str] = []
    done: list[str] = []
    resources: str = ""


class Schedule(Input):
    day: date
    start: time
    end: time
    title: Title
    priority: Priority = "medium"
    category: str = "other"
    project: str | None = None
    shared: bool = False
    details: Details = Details()
    owner: str | None = None


class Reflection(Input):
    notes: str = ""
    learned: str = ""
    understanding: int | None = Field(None, ge=1, le=5)
    explain: str = ""
    independent: str = ""
    assistance: str = ""
    questions: str = ""
    difficulties: str = ""


class Update(Input):
    status: statuses | None = None
    timer: Literal["start", "pause", "stop"] | None = None
    reflection: Reflection | None = None
    actual_minutes: int | None = Field(None, ge=0, le=1440)


def instant(day, clock, tz):
    local = datetime.combine(day, clock).replace(tzinfo=zone(tz))
    value = local.astimezone(now().tzinfo)
    require(
        value.astimezone(zone(tz)).replace(tzinfo=None) == local.replace(tzinfo=None),
        "Nonexistent local time",
        422,
    )
    return value


def validate(p, tz):
    require(1900 <= p.day.year <= 2200, "Choose a year from 1900 to 2200", 422)
    require(p.category in categories, "Unknown category", 422)
    for t in (p.start, p.end):
        require(
            not (t.tzinfo or t.second or t.microsecond), "Use local HH:MM times", 422
        )
    require(
        p.end > p.start and instant(p.day, p.end, tz) > instant(p.day, p.start, tz),
        "End must follow start on the same day",
        422,
    )


def target(db, me, uid):
    require(not uid or uid == me.id or me.admin)
    u = db.get(User, uid or me.id, with_for_update=True)
    require(u and u.active)
    return u


def own(db, model, uid, me):
    item = db.get(model, uid, with_for_update=True)
    require(item and item.owner == me.id)
    return item


def conflict(db, uid, p, skip=None):
    return (
        db.query(Task)
        .filter(
            Task.owner == uid,
            Task.day == p.day,
            Task.start < p.end,
            Task.end > p.start,
            Task.id != skip,
            Task.status.notin_(["Cancelled", "Postponed"]),
        )
        .first()
    )


def apply(db, me, u, p, item=None):
    validate(p, u.zone)
    if p.project:
        require(
            projects_for(db, u).filter_by(id=p.project).first()
            and projects_for(db, me).filter_by(id=p.project).first(),
            "Add the assignee as a project collaborator first",
            422,
        )
    new = item is None
    if new:
        item = Task(owner=u.id, creator=me.id)
    for k, v in p.model_dump(exclude={"owner"}).items():
        setattr(item, k, v)
    item.zone = u.zone
    if me.id != u.id:
        item.shared = True
    db.add(item)
    db.flush()
    audit(db, me, "Task assigned" if new else "Schedule changed", item.id, item.shared)
    if (me.id != u.id or not new) and "schedule" not in u.preferences.get(
        "disabled", []
    ):
        db.add(
            Notice(
                owner=u.id,
                sender=me.id,
                title="New assignment" if new else "Schedule changed",
                message=f"{item.title} · {item.day} {item.start:%H:%M}",
                target=item.id,
                kind="schedule",
            )
        )
    return item


@api.post("/tasks")
@api.put("/tasks/{tid}")
def save(
    p: Schedule, me: Me, db: DB, tid: str | None = None, allow_overlap: bool = False
):
    u = target(db, me, p.owner)
    item = own(db, Task, tid, me) if tid else None
    require(not tid or u.id == me.id)
    validate(p, u.zone)
    overlap = conflict(db, u.id, p, tid)
    require(
        allow_overlap or not overlap,
        "Time conflict. Enable overlap to save both tasks.",
        409,
    )
    result = apply(db, me, u, p, item)
    db.commit()
    return result.id


def elapsed(task, entries):
    return max(
        0,
        task.correction
        + sum(
            int((utc(e.stopped or now()) - utc(e.created)).total_seconds())
            for e in entries
        ),
    )


def describe(task, entries, private=True):
    start = instant(task.day, task.start, task.zone)
    end = instant(task.day, task.end, task.zone)
    result = (
        data(task) if private else data(task, "reflection", "correction", "external")
    )
    return dict(
        **result,
        overdue=end < now()
        and task.status in ("Pending", "In progress", "Blocked")
        and task.category != "break",
        seconds=elapsed(task, entries),
        running=any(not e.stopped for e in entries),
        minutes=task.details.get("estimated_minutes")
        or int((end - start).total_seconds() / 60),
    )


def visible(db, me, team=False):
    require(not team or me.admin, "Administrator access required", 403)
    return db.query(Task).filter(Task.shared if team else Task.owner == me.id)


@api.get("/tasks")
def tasks(
    me: Me,
    db: DB,
    start: date,
    end: date,
    team: bool = False,
    owner: str | None = None,
    project: str | None = None,
    status: statuses | None = None,
    offset: int = Query(0, ge=0),
    limit: int = Query(500, ge=1, le=1000),
):
    q = visible(db, me, team).filter(Task.day.between(start, end))
    if owner:
        q = q.filter_by(owner=owner)
    if project:
        q = q.filter_by(project=project)
    if status:
        q = q.filter_by(status=status)
    rows = q.order_by(Task.day, Task.start, Task.id).offset(offset).limit(limit).all()
    entries = {}
    for e in db.query(Entry).filter(Entry.task.in_([t.id for t in rows])):
        entries.setdefault(e.task, []).append(e)
    return [describe(t, entries.get(t.id, []), not team) for t in rows]


@api.patch("/tasks/{tid}")
def change(tid: str, p: Update, me: Me, db: DB):
    t = own(db, Task, tid, me)
    entries = db.query(Entry).filter_by(task=tid).all()
    active = next((e for e in entries if not e.stopped), None)
    if p.timer == "start":
        require(
            p.status in (None, "In progress"), "Starting requires an active task", 422
        )
        require(
            not db.query(Entry).filter_by(owner=me.id, stopped=None).first(),
            "Pause the running timer first",
            409,
        )
        db.add(Entry(owner=me.id, task=tid))
        t.status = "In progress"
    elif active and (p.timer or (p.status and p.status != "In progress")):
        active.stopped = now()
    if p.status:
        t.status = p.status
    if p.reflection:
        t.reflection = p.reflection.model_dump()
    if p.actual_minutes is not None:
        t.correction = p.actual_minutes * 60 - sum(
            int((utc(e.stopped or now()) - utc(e.created)).total_seconds())
            for e in entries
        )
    t.updated = now()
    audit(db, me, "Task · " + t.status, tid, t.shared)
    db.commit()
    return True


@api.delete("/tasks/{tid}")
def remove(tid: str, me: Me, db: DB):
    t = own(db, Task, tid, me)
    audit(db, me, "Task deleted", tid, t.shared)
    db.delete(t)
    db.commit()
    return True


@api.post("/weekly-plans/copy")
def copy(start: date, me: Me, db: DB):
    target(db, me, me.id)
    rows = (
        visible(db, me)
        .filter(Task.day.between(start - timedelta(days=7), start - timedelta(days=1)))
        .all()
    )
    require(rows, "No tasks last week", 422)
    for t in rows:
        p = Schedule(
            day=t.day + timedelta(days=7),
            start=t.start,
            end=t.end,
            title=t.title,
            details={**t.details, "done": []},
            category=t.category,
            priority=t.priority,
            shared=t.shared,
            project=t.project,
        )
        require(not conflict(db, me.id, p), "Week contains a conflict", 409)
        apply(db, me, me, p)
    db.commit()
    return len(rows)
