# CRSP749 contract: Doctor finding fix fields and new checks

Branch `CRSP749-doctor-checks`, base `CRSP744-integration`. API types: `packages/contract/openapi.yaml` (`DoctorFinding.fix`), generated Go and TS already regenerated.

## Added to `DoctorFinding.fix` (all optional, existing shape unchanged)

| Field | Type | Meaning |
|---|---|---|
| `what` | string | What the fix does, one sentence. Filled for every finding that is not ok or info. |
| `target` | string | The object the fix changes (machine, runner, repository name). Absent for the controller. |
| `command` | string | Existing field: the crsp command, only when one exists. Never invented. |
| `admin` | boolean | True when the fix needs administrator rights (mirrors `needs_admin`). |

## New check ids (group, subject kind)

Each answers `skip` (unknown) when its source cannot be read; it never guesses.

- `github.webhook_late` (github, controller): last delivery older than 1 h while jobs are open.
- `assign.unservable` (repo, system or label): queued jobs whose labels no runner of this pool carries.
- `machine.cpucap` (machine, machine): CPU cap set on the machine but the agent reports it failed or not applied.
- `github.app.repo_permission` (github, repository): a pool repository the App cannot read.

Already detected, now with fix fields: `runner.service` (service stopped), `runner.orphan` (runner on GitHub that crsp has no record of), `runner.registered` (crsp record GitHub does not list).

CRSP745 reads `finding.fix.what`, `finding.fix.target`, `finding.fix.admin`; show nothing when a field is absent.
