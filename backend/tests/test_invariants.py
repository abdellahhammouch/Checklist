import json
from datetime import UTC, date, datetime, time
from pathlib import Path

from test_tasks import base, task
from test_team import path, student

from app.auth import issue
from app.db import Grant, Notice, Session, User
from app.jobs import scan
from app.planning import instant


def test_template_and_copy(client):
    days = client.get(path + "schedule-templates").json()
    assert days["6"] == "" and "22:00" in days["0"]
    url = path + "schedule-templates"
    body = dict(days=days, start="2027-01-04")
    assert client.put(url, json=body).is_success
    assert client.put(url, json=body).status_code == 409
    rows = client.get(base + "?start=2027-01-04&end=2027-01-10").json()
    assert len(rows) == 64
    client.patch(base + "/" + rows[0]["id"], json={"status": "Completed"})
    assert client.post(path + "weekly-plans/copy?start=2027-01-11").is_success
    assert (
        client.get(base + "?start=2027-01-11&end=2027-01-11").json()[0]["status"]
        == "Pending"
    )


def test_clock_change_and_quiet(client):
    z = "Africa/Casablanca"
    assert instant(date(2025, 3, 5), time(9), z).hour == 9
    assert instant(date(2025, 5, 5), time(9), z).hour == 8
    assert (
        client.post(
            base, json={**task, "day": "2025-04-06", "start": "02:30", "end": "03:30"}
        ).status_code
        == 422
    )
    with Session() as db:
        u = db.query(User).one()
        u.preferences = {"quiet_start": "06:00", "quiet_end": "12:00"}
        db.add(Notice(owner=u.id, kind="queued", title="Manual"))
        db.commit()
        scan(db, datetime(2025, 1, 1, 9, tzinfo=UTC))
        assert not client.get(path + "notifications").json()
        scan(db, datetime(2025, 1, 1, 12, tzinfo=UTC))
        assert client.get(path + "notifications").json()[0]["kind"] == "reminder"


def test_reset_and_revocation(client):
    with Session() as db:
        u = db.query(User).one()
        token = issue(db, "reset", u.email, u.id)
        db.commit()
    body = {"token": token, "password": "changed-for-test"}
    assert client.post(path + "auth/reset", json=body).is_success
    assert client.post(path + "auth/reset", json=body).status_code == 401
    assert client.get(path + "users/me").status_code == 401
    with Session() as db:
        assert not db.query(Grant).count()


def test_weekly_rollback(client):
    p = json.loads(Path("../docs/weekly.json").read_text())
    p["days"][1]["tasks"][0]["end_time"] = "09:02"
    assert (
        client.post(path + "imports", json=dict(plan=p, confirm=True)).status_code
        == 422
    )
    url = base + "?start=2027-01-04&end=2027-01-06"
    assert client.get(url).json() == []
    p["days"][1]["tasks"][0]["end_time"] = "10:30"
    assert client.post(path + "imports", json=dict(plan=p, confirm=True)).is_success
    assert len(client.get(url).json()) == 2


def test_member_isolation(client):
    c = student()
    uid = c.get(path + "users/me").json()["id"]
    tid = client.post(base, json=task).json()
    assert c.delete(base + "/" + tid).status_code == 404
    assert (
        c.post(
            path + "notifications",
            json={"kind": "announcement", "title": "x", "message": "x"},
        ).status_code
        == 403
    )
    assert (
        c.post(
            base, json={**task, "owner": client.get(path + "users/me").json()["id"]}
        ).status_code
        == 404
    )
    assert client.put(
        path + "members/" + uid, json={"admin": False, "active": False}
    ).is_success
    assert c.get(path + "users/me").status_code == 401
