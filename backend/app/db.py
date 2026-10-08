import os
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Time,
    UniqueConstraint,
    create_engine,
    event,
    text,
)
from sqlalchemy.orm import declarative_base, sessionmaker


def now():
    return datetime.now(UTC)


def utc(dt):
    return dt.replace(tzinfo=UTC)


engine = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///hub.db"),
    pool_pre_ping=True,
    hide_parameters=True,
)
if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def enforce(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


Session = sessionmaker(engine, expire_on_commit=False)
Base = declarative_base()


def stamp(**kw):
    return Column(DateTime(timezone=True), **kw)


def fk(table, nullable=False, delete="CASCADE"):
    return Column(
        String,
        ForeignKey(table + ".id", ondelete=delete),
        nullable=nullable,
        index=True,
    )


def field(default=""):
    return Column(String, nullable=False, default=default)


class Row:
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    created = stamp(default=now, nullable=False)
    updated = stamp(default=now, onupdate=now, nullable=False)
