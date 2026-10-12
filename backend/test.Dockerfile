FROM python:3.13-slim
WORKDIR /src/backend
RUN pip install --no-cache-dir uv==0.12.10
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen
ENV PATH="/src/backend/.venv/bin:$PATH"
COPY app app
COPY tests tests
COPY alembic alembic
COPY alembic.ini .
CMD ["pytest","tests","-q"]
