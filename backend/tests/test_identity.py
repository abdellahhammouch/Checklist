from datetime import timedelta

from fastapi.testclient import TestClient

from app.db import Grant, Session, now
from app.main import app


def test_identity(client):
    path = "/api/v1/"
    assert TestClient(app).post(path + "auth/logout").status_code == 403
    me = client.get(path + "users/me").json()
    assert "password" not in me
    assert (
        client.put(
            path + "members/" + me["id"], json=dict(active=False, admin=True)
        ).status_code
        == 409
    )
    token = client.post(
        path + "members/invite", json={"email": "b@example.org"}
    ).json()["token"]
    body = dict(token=token, first="Bea", password="for-tests-only")
    assert client.post(path + "auth/invite", json=body).is_success
    assert client.post(path + "auth/invite", json=body).status_code == 401
    with Session() as db:
        db.query(Grant).update({"expires": now() - timedelta(days=1)})
        db.commit()
    assert client.get(path + "users/me").status_code == 401
