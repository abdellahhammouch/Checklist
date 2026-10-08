# Working on AI Engineering Hub

Read README.md and IMPLEMENTATION_STATUS.md before changing the application. Keep the modular FastAPI service and strict React client. Use uv sync --locked under backend and npm ci under frontend. When changing dependency specifications update the corresponding lockfile.

Treat team data as a filtered projection. Scope object reads and writes on the server, keep personal feedback private, preserve at least one active administrator and test with two accounts. Avoid credentials, token material and user content in logs and fixtures. Preserve time zone semantics, timer uniqueness, notification deduplication and transactional preview rollback.

Add Alembic revisions for schema changes. Never modify an applied migration. Run Ruff, Pytest, ESLint, Prettier, Vitest, production build and the relevant Playwright workflows using isolated databases. The test suite drops tables in its test database. Never aim it at user data. Update the guides and report only checks you executed.
