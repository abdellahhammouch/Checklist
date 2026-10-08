import os
from uuid import uuid4

import pytest

os.environ["DATABASE_URL"] = os.getenv(
    "TEST_DATABASE_URL", f"sqlite:///test-{uuid4()}.db"
)
os.environ["SECURE_COOKIE"] = "false"
from fastapi.testclient import TestClient

from app.auth import hasher
from app.db import Base, Session, User, engine
from app.main import app

password = "only-for-tests"


@pytest.fixture
def client():
    assert engine.dialect.name == "sqlite" or engine.url.database.endswith("_test")
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with Session() as db:
        db.add(
            User(
                first="Alex",
                email="a@example.org",
                admin=True,
                password=hasher.hash(password),
            )
        )
        db.commit()
    c = TestClient(app, headers={"x-hub": "1"})
    assert c.post(
        "/api/v1/auth/login", json=dict(email="a@example.org", password=password)
    ).is_success
    yield c
    engine.dispose()
