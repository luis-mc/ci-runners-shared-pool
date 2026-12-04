---
change: minor
task: CRSP598
---
The update service records when the running version was first started (installed.json in the update work folder, only when the saved version differs) and returns it as installed_at in GET /api/v1/update/status.
