# Architecture

```mermaid
flowchart LR
 Browser --> Nginx
 Nginx --> FastAPI
 FastAPI --> PostgreSQL
 Beat --> Redis
 Redis --> Worker
 Worker --> PostgreSQL
```

React Router keeps the selected workspace in the URL. TanStack Query caches permitted records separately for team and personal queries. Mutations invalidate client queries. The server remains authoritative. Local intervals only animate the timer between refreshes. React Hook Form and Zod handle sign-in, while native form constraints and Pydantic validate workspace edits. Tailwind utilities and a small shared component library use native controls and modal dialogs. Recharts loads on demand.

SQLAlchemy sessions span a single request. Mutations commit after permission checks and validation. Uncommitted work is rolled back on session close. PostgreSQL owner locks serialize imports and weekly plan writes. A partial unique index resolves races between simultaneous timer starts. The test suite also uses SQLite for fast feedback. PostgreSQL is the deployment and concurrency target.

## Scheduling and metrics

The worker scans each minute. It evaluates local wall time, protected breaks, preferences, deadlines and task state. A database uniqueness constraint prevents repeated delivery for a recipient, reminder type, target and scheduled instant. Archiving keeps that key. Manual reminders during quiet hours wait for the next allowed scan. Assignment messages, assistance replies and announcements appear directly in the inbox. Escalation requires both team permission and the student's opt-in. The study team can adjust scheduling defaults without a paid service.

Completion uses completed work divided by all work except breaks and cancelled tasks. Postponed work stays in the denominator but stops being overdue. Recorded minutes are the sum of timer intervals and manual corrections, rounded for display. Scheduled minutes use the estimate or the interval length. Team cards use shared records only. Calendar dates use the scheduled student's day. Review reflections and skill evidence provide learning context independently of completion.

## Boundaries
One team per deployment. React uses a same-origin /api/v1 gateway. FastAPI owns authorization and transactions. PostgreSQL holds users, hashed sessions and one-use grants, projects, dated tasks, time intervals, blockers, reviews, objectives, notifications and audit events. Task dates and times represent wall time in a saved IANA zone. Instants use UTC. Celery Beat triggers a database scan through Redis. Durable unique keys guard delivery across retries. Use typed relational fields for ownership, lifecycle and scheduling, JSON for variable learning reflections and templates.
