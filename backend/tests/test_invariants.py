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
