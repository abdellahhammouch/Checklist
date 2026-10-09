import json
from pathlib import Path

from test_tasks import base
from test_team import student

from app.main import app


def test_import_review(client):
    assert app.openapi()["paths"]
    path = "/api/v1/"
    c = student()
    plan = json.loads(Path("../docs/daily.json").read_text())
    body = dict(plan=plan)

    def send():
        return c.post(path + "imports", json=body)

    assert send().json()[0]["action"] == "create"
    url = base + "?start=2027-01-04&end=2027-01-04"
    assert not c.get(url).json()
    body["confirm"] = True
    assert send().is_success
    assert send().json()[0]["action"] == "skip duplicate"
    assert len(c.get(url).json()) == 1
    plan["tasks"][0]["estimated_minutes"] = 9
    assert send().status_code == 422
    record = dict(
        day=plan["date"], kind="review", title="Draft", details={"fatigue": "4"}
    )
    rid = c.post(path + "records", json=record).json()
    assert c.put(
        path + "records/" + rid, json={**record, "title": "Submitted"}
    ).is_success
    assert len(c.get(path + "records").json()) >= 4
    assert not client.get(path + "records?team=true").json()
