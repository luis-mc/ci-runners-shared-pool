# CRSP645: GET /api/v1/github/repositories hangs; repository page and Add runners never load

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Branch `CRSP645-repos-never-hang` off origin/main, push first, DRAFT PR into main, report in the PR body.

Bug (T-37, owner's crsp v0.1.61, 05 Dec 04:05 UTC): `GET /api/v1/github/repositories?pool=on&limit=100` (Add runners step 1 "Reading machines") and the repository list behind `/setup/pool/luis-mc/comics-organizer` stay pending for over a minute; every other call (machines, runners, setup, doctor/findings, update/status, events) answers at once. The pages show "Loading the repository" / "Reading machines" forever with no error and no way out. It happened while 4 switch-PR CI runs were using GitHub's API heavily (possible rate limit or a slow/serial per-repository GitHub call, or a lock held across a GitHub call).

Find the handler (api handlers for github repositories, the repos service/cache it calls). Fix so the endpoint never hangs:
1. Serve from the stored repository list/cache at once; refresh from GitHub in the background (single-flight), never while holding a lock other requests need.
2. Every GitHub call it makes has a deadline (context timeout); on timeout or rate limit, answer with the stored data plus a `stale`/reason the console already understands (the response has `stale`), never block.
3. No per-repository GitHub call in a loop on the request path (batch or move to background).
4. Console: Add runners and the repository page show the stale reason and keep working with stored data; a failed load shows the error with Try again (no endless spinner).
Tests: handler test with a fake GitHub that blocks -> response within the deadline with stale data; test that a slow refresh does not block a second request; vitest for the stale/failed states. Spec requirement + change note. Never weaken a test. Repo PUBLIC; never touch .gitleaksignore/.gitleaks.toml; never --no-verify; no AI attribution; never force-push.
Final message: READY or NOT READY, head sha, PR number, cause, fix, tests.
