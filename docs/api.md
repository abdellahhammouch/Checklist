# HTTP API

The machine-readable OpenAPI contract is available at [/api/v1/openapi.json](http://localhost:5180/api/v1/openapi.json). All paths below are relative to /api/v1. Send JSON, cookies and X-Hub set to 1 for writes. Errors use the detail field. Expect 401 for a missing session, 403 for restricted routes, 404 for inaccessible owned resources, 409 for conflicting changes, 413 for size limits, 422 for invalid input and 429 for throttling.

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Database connection check |
| POST | /auth/login, /auth/logout | Open or revoke a session |
| POST | /auth/invite, /auth/reset, /auth/password | Redeem invitation or reset code, change password |
| GET, PUT | /users/me | Profile and preferences |
| GET, POST, PUT | /members, /members/invite, /members/{id} | Directory, invitation, role and status |
| GET, POST, PUT | /projects, /projects/{id} | Visible projects and owner updates |
| GET, POST | /tasks | List or schedule work |
| PUT, PATCH, DELETE | /tasks/{id} | Replace schedule, change status or timer, delete |
| GET, PUT | /schedule-templates | Read, save or apply a template |
| POST | /weekly-plans/copy?start=YYYY-MM-DD | Copy the previous seven days |
| GET, POST | /blockers, /blockers/{id} | List or report problems and respond |
| GET, POST, PATCH | /notifications, /notifications/{id} | Inbox, administrator send, mark read or archive |
| POST | /imports | Preview or apply a plan |
| GET, POST, PUT | /records, /records/{id} | Reviews, goals, evidence, objectives and history |
| PUT | /targets | Personal target percentages |
| GET, PUT | /admin | Notification defaults |
| GET | /audit-logs | Last 100 shared events with offset |

Task queries require inclusive start and end dates. Optional owner, project, status, limit and offset refine a date-ordered result. Team mode uses team=true on tasks, records or blockers and requires the administrator role. A task PATCH can send `{"timer":"start"}`, `{"timer":"pause"}` or `{"status":"Completed"}`. Closing work seals its running interval. Postponement removes overdue status. Edit the scheduled date and reopen to resume.

Analytics and export operate on the authorized records in the client. No report is uploaded automatically. The API intentionally has no public account-creation endpoint.
