# Plan exchange

[Daily example](daily.json) · [Weekly example](weekly.json) · [Request JSON Schema](import-schema.json)

The UI accepts the plan itself. The schema describes the full HTTP request. Its plan field discriminates daily and weekly formats. Both use schema_version 1.0. A daily plan contains date, timezone and tasks. Optional project_name and learning_objectives provide context. A weekly plan has a days array of one to seven unique day objects in a seven-day span. The day objects omit plan_type and schema_version.

Give ChatGPT the example and ask for JSON only. Specify real study dates and your profile timezone. A project name in the file never grants access. Select an existing project in the UI and add the assignee as a collaborator before assigning project work.

Each task needs a unique external_id within its day, a title, local 24-hour start_time and end_time, estimated_minutes matching elapsed time, category and priority. Use low, medium, high or critical. Valid category strings are listed in backend/app/planning.py. Methods are theory, implementation, experiments and explanation. The example shows optional learning fields. Additional properties are rejected. Use up to 100 tasks per day and 500 KiB per file. Times must stay on one day and use the recipient's IANA zone. Nonexistent wall times are rejected. Repeated clock times use the first occurrence.

Preview validates and executes the proposed database changes, then rolls the transaction back. Confirmation rechecks against current rows under a per-recipient lock. If another writer changed the schedule, results may differ from the preview. Merge skips matching IDs or matching title/time and rejects overlaps. Skip omits overlaps too. Replace only changes matching pending tasks without recorded intervals, completed subtasks or reflections. Other collisions abort the batch. No project is created implicitly. Import history records the mode and number of changed rows.

Daily, weekly, project and summary reports use the current user's authorized records. Use Only shared tasks and blockers to filter private work. Raw notes, scores and reviews are opt-in. The summary shows totals. CSV exports task columns. Markdown, text and JSON include selected sections. Preview for sensitive content in free text before manually sending anything to ChatGPT.
