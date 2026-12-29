---
change: minor
task: CRSP837
---
New `GET /api/v1/runner-registrations` and `POST /api/v1/runner-registrations/{registrationId}/remove` (R5.132): the GitHub registrations of the runners beside the pool slots, each with its state, its pool slot, whether crsp made it, a Why line and the one fix, Remove registration, for a registration whose pool slot is gone. A repository with a registration that needs the person gets the problem code `runner_group_not_granted` under Needs you.
