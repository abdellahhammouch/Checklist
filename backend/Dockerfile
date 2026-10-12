FROM python:3.13-slim
WORKDIR /app
RUN pip install --no-cache-dir uv==0.12.10
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
COPY app app
COPY alembic alembic
COPY alembic.ini .
USER 10001
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--no-access-log"]
