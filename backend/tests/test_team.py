from fastapi.testclient import TestClient
from test_tasks import base, task

from app.auth import hasher
from app.db import Session, User
from app.main import app

path = "/api/v1/"


def student():
    with Session() as db:
        db.add(
            User(
                email="b@example.org", first="Bea", password=hasher.hash("test student")
            )
        )
        db.commit()
    c = TestClient(app, headers={"x-hub": "1"})
    assert c.post(
        path + "auth/login", json=dict(email="b@example.org", password="test student")
    ).is_success
    return c


def test_privacy(client):
    c = student()
    tid = c.post(base, json=task).json()
    assert (
        client.patch(base + "/" + tid, json={"status": "Completed"}).status_code == 404
    )
    q = base + "?team=true&start=2025-01-01&end=2025-01-01"
    assert not client.get(q).json()
    assert c.get(q).status_code == 403
    assert c.get(path + "audit-logs").status_code == 403
    c.put(base + "/" + tid, json={**task, "shared": True})
    c.patch(base + "/" + tid, json={"reflection": {"notes": "secret"}})
    assert "reflection" not in client.get(q).json()[0]
    for shared in [False, True]:
        bid = c.post(
            path + "blockers", json=dict(task=tid, title="Help", shared=shared)
        ).json()
        r = client.post(
            path + "blockers/" + bid, json=dict(message="Try again", status="Resolved")
        )
        assert r.is_success == shared
    assert len(client.get(path + "blockers?team=true").json()) == 1
    assert len(c.get(path + "blockers").json()) == 2
