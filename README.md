# AI Engineering Hub

A private study planner for a small team, with independent checklists, project work, timers, blocker conversations, learning evidence and manual ChatGPT plan exchange. No paid API key is required.

For remote access see [Private hosting with no monthly service fees](docs/free-hosting.md).

For hosting independent of your computer, see [Vercel Hobby and Supabase Free](docs/vercel-supabase.md).

## Start on Windows

Install Docker Desktop with Linux containers and Compose v2. Run these commands from the repository root in PowerShell. The first line generates a local database secret only if one does not already exist. Preserve .env with its matching database volume.

```powershell
if (!(Test-Path .env)) { python -c "import pathlib,secrets;pathlib.Path('.env').open('x').write('POSTGRES_PASSWORD='+secrets.token_hex(24)+'\nSECURE_COOKIE=false\n')" }
docker compose up -d --build --wait
docker compose exec backend python -m app.cli admin you@example.org
```

Use your own email. Enter a password of at least 12 characters at the hidden prompt, then your first name. Open [AI Engineering Hub](http://localhost:5180) and sign in. If Python is unavailable, copy .env.example to .env and supply a random 48-character hexadecimal value for POSTGRES_PASSWORD. Set PORT in .env if 5180 is occupied.

On macOS or Linux with OpenSSL create the file once using `test -f .env || printf 'POSTGRES_PASSWORD=%s\nSECURE_COOKIE=false\n' "$(openssl rand -hex 24)" > .env`, then use the same Compose commands. Stop services with `docker compose down`. Run `docker compose up -d --wait` to resume. Migrations run at startup. To check the current revision run `docker compose exec backend alembic current`.

## First session

1. Open the **Personal workspace** switch at the top of the sidebar to enter the team workspace. Choose **Members → Invite collaborator**. Enter their email and create the invitation. Send the single-use link privately. Localhost links work on this machine only. Use a separate browser profile for local testing. A remote teammate needs a securely reachable deployment.
2. The collaborator opens the link, enters their name and a new password, then signs in with the invited address. Set the timezone in Settings before planning. Africa/Casablanca is the default.
3. Create a project under **My Projects**. Check the collaborator's name to grant project access. Choose **Team Overview → Assign task** to schedule work for them. Their own tasks are private unless shared. Open **Member Progress** for the shared timeline.
4. Open **My Day**. Start a timer or check off a task. The three-dot menu provides editing, private notes, blocker reports and other actions. Request assistance explicitly on the blocker form. Review responses under My Day. For a holiday or absence use a break block with an explanatory title. Use meeting blocks for workshops.
5. Under **Weekly Planner**, edit the schedule template. Check Apply to create the selected week, or leave Apply off to save preferences. Remove optional lines for lighter days. Adjust dates and times via Edit.
6. Open **Import / Export**, download the daily template or use [docs/daily.json](docs/daily.json), change the date and timezone as needed, paste or upload it and select a project. Choose **Preview plan**, inspect each action, then **Confirm import**. Open the matching date under My Day. The bundled example uses 2027-01-04.
7. Save a draft or submit a Daily Review. Under Import / Export choose the report period, sections and format. Check the preview and copy or download it manually.

Optional sample project for an existing account runs with `docker compose exec backend python -m app.cli seed you@example.org`. For recovery, the deployment operator verifies identity, runs `docker compose exec backend python -m app.cli reset you@example.org` in a private terminal and securely delivers the one-time code. Use **Reset password** on the login page.

## Development and testing

Use Python 3.13 with uv and Node 24 with npm. The frontend dev server proxies /api to port 8000. For isolated native development run the following from backend, setting SECURE_COOKIE=false for local HTTP. DATABASE_URL defaults to a local SQLite file when absent. Use Compose to exercise PostgreSQL and scheduled jobs.

```sh
uv sync --locked
uv run alembic upgrade head
uv run python -m app.cli admin you@example.org
uv run uvicorn app.main:app --reload --no-access-log
```

In a second terminal, run `npm ci` and `npm run dev` from frontend. For verification use the following commands from the repository root.

```sh
cd backend
uv sync --locked
uv run ruff check app tests alembic
uv run ruff format --check app tests alembic
uv run pytest tests -q
cd ../frontend
npm ci
npm run lint
npx prettier --check src e2e
npm test
npm run build
```

Tests use a separate SQLite database by default. Only set TEST_DATABASE_URL to a disposable PostgreSQL database ending in _test. Pytest recreates its tables. For Playwright, use a separate Compose project and fresh volume. Set HUB_ADMIN and HUB_PASSWORD privately for the test administrator and HUB_URL for its gateway. Run `npx playwright install chromium` then `npm run e2e` in frontend. The workflow creates accounts and data and waits for a real scheduled notification. See [.github/workflows/checks.yml](.github/workflows/checks.yml) for reproducible isolated setup.

## Guides

[Implementation status](IMPLEMENTATION_STATUS.md) · [Architecture](docs/architecture.md) · [Database diagram](docs/database.md) · [REST API](docs/api.md) · [Security](docs/security.md) · [Plan format](docs/json-import-schema.md) · [Deployment and backups](docs/deployment.md)
