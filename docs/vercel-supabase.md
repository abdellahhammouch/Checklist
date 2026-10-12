# Vercel Hobby and Supabase Free

This deployment serves the static React build and a single Python function from one Vercel domain. PostgreSQL holds the accounts, sessions and application records in a private schema. Supabase Cron triggers the existing reminder scan. The hosted version needs no Redis service, Celery process, Docker host or permanent laptop connection. The original Compose deployment still uses Celery.

## Free-plan limits

Use only a personal, noncommercial [Vercel Hobby](https://vercel.com/pricing) project and a dedicated [Supabase Free](https://supabase.com/pricing) project. Decline paid trials, upgrades and payment prompts. Free accounts have quotas and availability limits. Supabase can pause inactive projects after a week. A one-minute schedule uses up to 44,640 HTTP calls in a 31-day month. Monitor usage and database size, including scheduled job history. No uptime guarantee applies. Choose nearby regions.

## Database setup

1. Start with a new Supabase Free project. Leave the hub schema outside the Data API and disable that API if unused. Use the SQL editor to run [schema setup](../deploy/supabase-schema.sql) once. Set a unique random password for hub_runtime using the interactive psql password command in that file. Keep credentials in a password manager.
2. For migrations only, use a session pooler connection as the database owner. Set HUB_SERVERLESS=1 and DATABASE_URL in a private shell. Use the PostgreSQL URI from Connect with its actual password URL-encoded. From backend run `uv sync --locked` and `uv run alembic upgrade head`. The cloud engine sets the search path to hub for every transaction. Apply [runtime permissions](../deploy/supabase-permissions.sql) as the owner after migrations.
3. For a fresh installation use `uv run python -m app.cli admin you@example.org`. For an existing installation, skip administrator creation and follow the transfer steps below. Keep owner credentials out of Vercel.

## Existing Hub data

Back up the existing database using [the backup instructions](deployment.md) before cutover. Confirm the destination project and migration revision. During the final transfer, pause source writes and reminder workers. Leave the original database intact.

From backend, set HUB_SOURCE_URL to the original PostgreSQL connection using the postgresql+psycopg driver. Keep DATABASE_URL pointed at the new database and HUB_SERVERLESS=1. Run `uv run python -m app.transfer` where both databases are reachable. The command checks for an empty destination and copies application rows in dependency order in one destination transaction. It checks row counts, preserves user IDs and password hashes, and excludes sessions, invitation tokens, password recovery codes and rate counters. Sign in again and reissue outstanding invitations. If transfer fails, resume the original deployment and investigate before retrying. Never upload a backup to Vercel or Git.

## Application

Use the repository root as the Vercel project directory. Use the Other framework preset with the checked-in vercel.json. The production secrets are:

- DATABASE_URL — transaction pooler URI on port 6543 using the dedicated hub_runtime role. For shared Supavisor, replace the postgres prefix in postgres.PROJECT_REF with hub_runtime and keep the project reference. Use a URL-encoded password.
- HUB_CRON_SECRET — a randomly generated secret of at least 32 characters, used solely for the reminder endpoint.

Set secrets only for production, never with a VITE_ prefix. Keep preview deployments separate from production data. api/index.py enforces secure cookies and cloud mode. Use Python 3.13 and Node 24. The root requirements.txt comes from backend/uv.lock. Regenerate it from backend with `uv export --frozen --no-dev --no-hashes --no-emit-project --offline --no-cache --output-file ../requirements.txt` after changing dependencies.

## Scheduling and acceptance checks

Enable pg_cron, pg_net and Vault in the dedicated project. In Vault set hub_origin to the stable production HTTPS origin without a trailing slash and hub_cron_secret to the same secret as HUB_CRON_SECRET. Run [the schedule](../deploy/supabase-cron.sql) as the database owner. This follows [Supabase's scheduling pattern](https://supabase.com/docs/guides/functions/schedule-functions). Limit database logins to trusted operators because pg_net briefly queues the authorization header. Never put database keys in that header.

Check /login, /api/v1/health and anonymous denial on /api/v1/users/me. Verify the existing administrator can log in, check task and review counts, test an invitation and confirm an overdue reminder appears once. Check scheduled HTTP responses for 200 status. Confirm remote access from another device with the source application stopped before retiring the temporary tunnel. Retain the old database and encrypted backup until the transfer has been verified.
