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
