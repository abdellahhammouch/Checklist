"""Vercel entrypoint. Never fall back to ephemeral SQLite in the cloud."""

import os

os.environ["HUB_SERVERLESS"] = "1"
os.environ["SECURE_COOKIE"] = "true"

from backend.app.main import app as app  # noqa: E402
