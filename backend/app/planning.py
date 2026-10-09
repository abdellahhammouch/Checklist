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
