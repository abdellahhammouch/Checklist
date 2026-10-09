from datetime import UTC, datetime

from test_tasks import base, task

from app.db import Notice, Session
from app.jobs import scan


def test_dedup(client):
    client.post(base, json=task)
    with Session() as db:
        for hour in (3, 9, 9):
            scan(db, datetime(2025, 1, 1, hour, 30, tzinfo=UTC))
        assert db.query(Notice).one().kind == "late"
    path = "/api/v1/notifications"
    row = client.get(path).json()[0]
    assert client.patch(path + "/" + row["id"]).is_success
    assert client.get(path).json()[0]["read"]
