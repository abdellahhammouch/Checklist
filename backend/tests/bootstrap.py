"""Create an ephemeral browser-test account in an isolated Compose stack."""

import os

from app.auth import hasher
from app.db import Session, User

with Session() as db:
    db.add(
        User(
            email=os.environ["HUB_ADMIN"],
            password=hasher.hash(os.environ["HUB_PASSWORD"]),
            admin=True,
            first="Tester",
        )
    )
    db.commit()
