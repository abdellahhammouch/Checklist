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
