# Relational design

```mermaid
erDiagram
    USERS ||--o{ GRANTS : owns
    USERS ||--o{ PROJECTS : manages
    USERS ||--o{ MEMBERSHIPS : joins
    PROJECTS ||--o{ MEMBERSHIPS : includes
    PROJECTS o|--o{ TASKS : groups
    USERS ||--o{ TASKS : assigned
    USERS ||--o{ TASKS : creates
    TASKS ||--o{ ENTRIES : times
    USERS ||--o{ ENTRIES : runs
    TASKS ||--o{ BLOCKERS : encounters
    USERS ||--o{ BLOCKERS : reports
    BLOCKERS ||--o{ REPLIES : contains
    USERS ||--o{ REPLIES : writes
    USERS ||--o{ RECORDS : owns
    USERS ||--o{ NOTICES : receives
    USERS o|--o{ NOTICES : sends
    USERS ||--o{ AUDIT : acts
```

A deployment has one team. Team stores notification defaults, rates stores short-lived authentication counters. Grants store digests of sessions, invitations and recovery codes. Invitations have an email before the user exists. Business rows use UUID strings. PostgreSQL enforces referential integrity, unique project membership, task time order and unique external IDs per owner and day. Partial unique indexes enforce one open interval per user and one current review per user and date.

Records separate goals, evidence, objectives, reviews, previous revisions and import receipts by kind. Optional fields, subtask lists, skill tags, templates and preferences use JSON so the small team can evolve the forms without adding a table for each optional answer. Project milestones use one line per milestone and a checked prefix. Extract these fields into related tables if cross-project querying or simultaneous editing becomes important.

Days and weeks are projections of dated tasks. Time entries hold start and stop instants. Corrections offset their total. Project deletion would detach tasks. Deleting a task also deletes intervals, blockers and replies, and retains the content-free audit event. Accounts are deactivated through the API. No audit update or deletion endpoint exists.

The initial Alembic revision freezes the schema independently of future models. Run migrations before serving traffic. In development use alembic check to detect drift.
