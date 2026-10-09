from datetime import timedelta

from app.db import Entry, Session, now

base = "/api/v1/tasks"
task = dict(title="Design", day="2025-01-01", start="09:00", end="10:00")


def test_flow(client):
    path = base + "/" + client.post(base, json=task).json()
    assert client.post(base, json=task).status_code == 409
    assert client.put(path, json={**task, "title": "Plan"}).is_success
    assert client.patch(path, json={"timer": "start"}).is_success
    assert client.patch(path, json={"timer": "start"}).status_code == 409
    with Session() as db:
        db.query(Entry).update({"created": now() - timedelta(minutes=2)})
        db.commit()

    def read():
        return client.get(base + "?start=2025-01-01&end=2025-01-01").json()[0]

    assert read()["overdue"] and read()["running"]
    assert client.patch(path, json={"status": "Completed"}).is_success
    assert read()["seconds"] >= 120 and not read()["running"] and not read()["overdue"]
    assert client.post(base, json={**task, "end": "08:30"}).status_code == 422
