# Delivery plan
1. Foundation and identity • verify invitations, cookies and roles.
2. Projects and planning • exercise timeline and timer invariants.
3. Collaboration • check shared views and private fields.
4. Notifications • check scheduling and deduplication.
5. Plan exchange • test transactions, reviews and export.
6. Learning and analytics • verify real aggregates.
7. Quality • run browser, CI-equivalent checks and document operations.

## Foundation
Auth API, schema, initial migration, Docker definitions, login and route catalogue. Identity test passed on SQLite. Shell and full stack verification pending.

## Productivity
Projects, task timeline, private notes, time entries, conflict handling, reusable schedules and week copy. Both backend tests passed. UI integration and browser checks pending.

## Collaboration
Assignment, team filters, blocker history, member lifecycle and administrator logs. Three tests passed including team privacy and private blocker denial.

## Notifications
Celery scan, quiet hours, preferences, inbox, manual messages and idempotency. Four backend tests passed. Live worker verification pending.

## Plan exchange
JSON schemas and examples, transactional preview and confirmation, versioned daily reviews, client-side report formats. Five API tests passed including preview rollback and review privacy. Browser export verification pending.

## Learning
Skill evidence, goals, shared objectives, targets, range-based Recharts analytics and week calendar implemented. Verification and integration in progress.

## Quality and release status
The core local MVP is implemented. The two Playwright scenarios ran separately in Chromium against isolated Docker Compose stacks. The second includes a chart-rendering assertion after the dark-theme contrast adjustment.

| Check | Local result |
|---|---|
| Pytest, SQLite | 10 passed |
| Pytest, dedicated PostgreSQL 17 database | 10 passed |
| Vitest and React Testing Library | 6 passed |
| Playwright, two users | Passed including a live Beat/worker overdue reminder, private ID denial, import and download |
| Playwright, weekly planner | Passed including 64 generated blocks, goal creation, chart and theme |
| Fresh Alembic upgrade and drift check | Passed on SQLite and PostgreSQL |
| Ruff, ESLint, strict TypeScript, Vite, Docker builds | Passed |
| Desktop and phone | Chromium screenshots inspected at 1440 and 390 pixels |
| Hosted GitHub Actions, HTTPS deployment, restore rehearsal | Not run |

Earlier failures included a Windows temporary directory permission issue, a Pydantic name collision, a bodyless DELETE check, a stale password button selector and a checkbox assertion that ran before the server responded. These were corrected and the affected suites rerun successfully. Starlette warns about the legacy HTTPX TestClient adapter. Plan migration to its successor when updating test dependencies.

### Decisions and remaining work

- One team per deployment. No external email or automatic ChatGPT integration. The operator issues recovery codes. Invitation links require a reachable application origin.
- Milestones are checked text lines. Skill labels and subtasks are embedded in task details. Progress is based on visible scheduled work. Shared project users see the project brief and their own tasks. Rich multi-owner milestone assignment and evidence links to individual task IDs remain future work.
- Weekly calendar and keyboard-accessible date/time editing are available. Drag-and-drop, a month grid, dedicated absence records and structured proposal approval are pending. Schedule proposals use messages. French is a stored preference. Interface text is English.
- Reports and charts are local projections. Project reports and project progress load all authorized personal task pages. Optimize for larger deployments with server aggregates and pagination for remaining collections. Daily and weekly navigation already request bounded time ranges.
- Add Firefox, WebKit and physical-device checks, screen-reader review, sustained concurrency testing, restore drills and a production security review before public use. Configure HTTPS, trusted proxy rate limits, dedicated database roles and secret management following docs/deployment.md.
- Local-only verification stacks use separate volumes. No paid services, public deployment or external accounts were created.

## Vercel and Supabase deployment preparation

Added the cloud entrypoint, frontend build and routing configuration, private schema and role setup, optional one-time account transfer, and a protected reminder endpoint for Supabase Cron. The local stack continues to support Docker and Celery.

Local checks passed for 13 backend tests, 6 frontend tests, type checking, production asset build, linting, and an isolated TLS PostgreSQL 17 exercise of migrations, schema permissions, secure login and reminder invocation.

## Hosted release, 2026-12-29

Deployed the React production build and Python function on Vercel Hobby. Supabase PostgreSQL in Paris hosts migration 001 in a private schema. A dedicated role uses transaction pooling. The owner approved transferring the existing administrator and two audit events. There were zero tasks at cutover. Sessions, invitations, recovery tokens and rate counters were excluded. The local backup was restored successfully in an isolated container.

Verified the live site in Chromium at 390 and 1440 pixels, including login redirects, a failed login for a nonexistent user, and HTTP 401 for private routes. The hosted health endpoint returned HTTP 200 after all local Hub containers and the temporary tunnel stopped. Supabase Cron invoked the protected reminder scan with HTTP 200. A successful sign-in with the owner's actual password remains for the owner to verify. The earlier two-user browser tests were conducted locally.

Production data now lives in Supabase. Local database changes do not synchronize. Do not repeat the initial transfer into the live database. Keep the original backup private. Future releases should use the existing Vercel project and preserve the production environment variables and stable alias used by Supabase Vault. Monitor usage limits and inactivity pauses on the free plans.
