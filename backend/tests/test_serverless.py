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
