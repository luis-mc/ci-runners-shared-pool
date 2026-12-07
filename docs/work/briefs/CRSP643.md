# CRSP643: pool runner workspace clean-up fails, runner then refuses every job

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Branch `CRSP643-pool-clean-workspace` off origin/main, push first, DRAFT PR into main, report in the PR body.

Bug (T-36, luis-mc/comics-organizer switch PR #2022, 05 Dec 01:15 UTC, Linux persistent pool runner gameroompc-pool-4-r<repoId>): all 5 "Linux suites" jobs fail in crsp's own steps: "Set up runner" = failure, "Stop what this job started" = failure, "Complete runner" = failure. Annotation:
```
this runner is not clean (the clean-up of the last job left /state/<runner>/_work/comics-organizer/comics-organizer/crates in place), so it takes no job until it is
```
So the per-job clean-up of the persistent runner's `_work` dir cannot remove what a previous job left (likely files owned by another uid — e.g. written by a container step / docker volume as root, or read-only files from cargo/rust builds), and the "not clean" guard then fails every next job on that runner: one bad job poisons the runner.

Find the clean-up and guard code (grep "is not clean", "takes no job until"; apps/controller/internal/backend/container/persistent*.go, the job hooks / ACTIONS_RUNNER_HOOK_JOB_STARTED/COMPLETED scripts, images/). Fix:
1. Clean-up removes whatever the job left, whatever owner or mode (e.g. run the removal as root inside the runner container / `docker exec -u 0`, chmod -R u+w before rm, or a helper container mounting the dir) — scoped strictly to that runner's own `_work` path; never follow symlinks out of it.
2. If clean-up still fails, the runner repairs itself (retry with the root path, then recreate the runner's work dir) before refusing jobs, and the console names the runner and the path (no silent poison).
Tests: unit tests for the clean-up with a root-owned/read-only tree (use a temp dir and simulated ownership where root isn't available; Docker integration test if the persistent suite has one). Spec requirement + change note (docs_fold.py note) in the runner/pool feature spec. Never weaken a test. Repo PUBLIC; never touch .gitleaksignore/.gitleaks.toml; never --no-verify; no AI attribution; never force-push.
Final message: READY or NOT READY, head sha, PR number, cause, fix, tests.
