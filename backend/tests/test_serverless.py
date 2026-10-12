import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.pool import NullPool

from app import jobs
from app.db import Base, Grant, User, build_engine, engine
from app.transfer import copy_records


def test_serverless_engine(monkeypatch):
    monkeypatch.setenv("HUB_SERVERLESS", "1")
    monkeypatch.setenv("DATABASE_URL", "sqlite:///bad.db")
    with pytest.raises(RuntimeError):
        build_engine()
    monkeypatch.setenv("DATABASE_URL", "postgresql://db.example.org:6543/postgres")
    engine = build_engine()
    assert engine.url.drivername == "postgresql+psycopg"
    assert isinstance(engine.pool, NullPool)
    engine.dispose()


def test_scheduler_requires_server_secret(client, monkeypatch):
    path = "/api/v1/internal/reminders"
    calls = []
    monkeypatch.setattr(jobs, "scan", lambda db, at: calls.append(at))
    monkeypatch.delenv("HUB_SERVERLESS", raising=False)
    assert client.post(path).status_code == 404
    monkeypatch.setenv("HUB_SERVERLESS", "1")
    monkeypatch.setenv("HUB_CRON_SECRET", "")
    assert client.post(path).status_code == 404
    key = "x" * 64
    monkeypatch.setenv("HUB_CRON_SECRET", key)
    assert client.post(path).status_code == 401
    assert (
        client.post(path, headers={"Authorization": "Bearer incorrect"}).status_code
        == 401
    )
    assert not calls
    assert client.post(path, headers={"Authorization": "Bearer " + key}).json() == {
        "ok": True
    }
    assert len(calls) == 1


def test_transfer_keeps_accounts_but_discards_grants(client):
    destination = create_engine("sqlite://")
    Base.metadata.create_all(destination)
    counts = copy_records(engine, destination)
    assert counts["users"] == 1
    with destination.connect() as db:
        assert db.scalar(select(User.admin))
        assert db.scalar(select(Grant.id)) is None
    with pytest.raises(ValueError, match="empty"):
        copy_records(engine, destination)
