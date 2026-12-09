---
change: minor
task: LOOK232
---
Bug fix: opening a run or job page no longer sends a signed-in user to /sign-in. The job log reads its permission check without a user principal, never answers 401 for a fault below the session check, and the console asks /api/v1/me once before a 401 from a data call signs the user out.
