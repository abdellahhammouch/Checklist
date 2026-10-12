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
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import NullPool


def now():
    return datetime.now(UTC)


def utc(dt):
    return dt.replace(tzinfo=UTC)


def build_engine():
    if os.getenv("HUB_SERVERLESS") != "1":
        return create_engine(
            os.getenv("DATABASE_URL", "sqlite:///hub.db"),
            pool_pre_ping=True,
            hide_parameters=True,
        )

    url = make_url(os.environ["DATABASE_URL"])
    if url.get_backend_name() != "postgresql" or not url.host:
        raise RuntimeError("Cloud deployments require a PostgreSQL connection")
    # Supavisor transaction pooling cannot retain prepared statements or session state.
    remote = create_engine(
        url.set(drivername="postgresql+psycopg"),
        poolclass=NullPool,
        connect_args={
            "prepare_threshold": None,
            "sslmode": "require",
            "connect_timeout": 10,
        },
        hide_parameters=True,
    )

    @event.listens_for(remote, "begin")
    def private_schema(connection):
        connection.exec_driver_sql("SET LOCAL search_path TO hub")

    return remote


engine = build_engine()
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


class User(Row, Base):
    __tablename__ = "users"
    email = Column(String, unique=True, nullable=False)
    password = field()
    first = field()
    last = field()
    admin = Column(Boolean, nullable=False, default=False)
    active = Column(Boolean, nullable=False, default=True)
    zone = field("Africa/Casablanca")
    language = field("en")
    preferences = Column(JSON, default=dict)
    templates = Column(JSON, default=dict)
    targets = Column(JSON, default=dict)


class Grant(Row, Base):
    __tablename__ = "grants"
    owner = fk("users", True)
    email = field()
    kind = field()
    expires = stamp(nullable=False)


class Rate(Base):
    __tablename__ = "rates"
    id = Column(String, primary_key=True)
    count = Column(Integer)


class Project(Row, Base):
    __tablename__ = "projects"
    owner = fk("users")
    title = field()
    shared = Column(Boolean, default=False)
    start = Column(Date)
    deadline = Column(Date)
    status = field("Planned")
    details = Column(JSON, default=dict)


class Membership(Row, Base):
    __tablename__ = "memberships"
    owner = fk("users")
    project = fk("projects")
    __table_args__ = (UniqueConstraint("owner", "project"),)


class Task(Row, Base):
    __tablename__ = "tasks"
    owner = fk("users")
    creator = fk("users", delete="RESTRICT")
    project = fk("projects", True, "SET NULL")
    title = field()
    day = Column(Date, nullable=False, index=True)
    start = Column(Time, nullable=False)
    end = Column(Time, nullable=False)
    zone = field()
    status = field("Pending")
    priority = field("medium")
    category = field("other")
    shared = Column(Boolean, nullable=False, default=False)
    details = Column(JSON, default=dict)
    reflection = Column(JSON, default=dict)
    correction = Column(Integer, default=0)
    external = Column(String)
    __table_args__ = (
        CheckConstraint('"end" > start'),
        UniqueConstraint("owner", "day", "external"),
        Index("day_owner", "owner", "day"),
    )


class Entry(Row, Base):
    __tablename__ = "entries"
    owner = fk("users")
    task = fk("tasks")
    stopped = stamp()
    __table_args__ = (
        Index(
            "one_running",
            "owner",
            unique=True,
            postgresql_where=text("stopped IS NULL"),
            sqlite_where=text("stopped IS NULL"),
        ),
    )


class Blocker(Row, Base):
    __tablename__ = "blockers"
    owner = fk("users")
    task = fk("tasks")
    title = field()
    shared = Column(Boolean, default=False)
    status = field("Open")
    details = Column(JSON, default=dict)
    resolved = stamp()


class Reply(Row, Base):
    __tablename__ = "replies"
    owner = fk("users")
    blocker = fk("blockers")
    message = field()


class Record(Row, Base):
    __tablename__ = "records"
    owner = fk("users")
    kind = field()
    day = Column(Date, index=True)
    title = field()
    shared = Column(Boolean, default=False)
    details = Column(JSON, default=dict)
    __table_args__ = (
        Index(
            "one_review",
            "owner",
            "day",
            unique=True,
            postgresql_where=text("kind='review'"),
            sqlite_where=text("kind='review'"),
        ),
    )


class Notice(Row, Base):
    __tablename__ = "notices"
    owner = fk("users")
    sender = fk("users", True, "SET NULL")
    title = field()
    message = field()
    kind = field()
    target = field()
    read = stamp()
    archived = Column(Boolean, default=False)
    key = Column(String, unique=True)


class Audit(Row, Base):
    __tablename__ = "audit"
    actor = fk("users")
    action = field()
    target = field()
    shared = Column(Boolean, default=False)


class Team(Base):
    __tablename__ = "team"
    id = Column(Integer, primary_key=True)
    defaults = Column(JSON, default=dict)


def data(row, *omit):
    return {
        c.name: getattr(row, c.name)
        for c in row.__table__.columns
        if c.name not in omit
    }
