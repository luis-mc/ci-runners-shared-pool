# RELEASE-85: console performance fixes (brief for agents C and D)

Owner, 29 Nov (D185, D186, D188): fix every open finding of the console performance audit, and write a 1 second page budget into the console spec.

The findings, with file and line, are in this folder: `performance-audit.md`. Read the finding of each of your tasks in full before you touch code. A finding is a claim: confirm it in the code first. If the code does not match the finding, say so in your report and do not invent a fix.


## Setup (cloud)

- Read `docs/work/agent-common.md` on branch `CRSP383-work-notes` (`git fetch origin CRSP383-work-notes && git show origin/CRSP383-work-notes:docs/work/agent-common.md`).
- Before the first push: Node 24, gitleaks 8.30.1 in `~/bin`, and `GOTOOLCHAIN=go1.27.4 GOBIN=$HOME/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`. Push with `PATH=/tmp/node24/bin:$HOME/bin:$PATH GOTOOLCHAIN=go1.27.4`. The preinstalled golangci-lint is too old and fails the lint step of the pre-push hook.
- The hook prints `G1 5 breaks` and `G4 5 breaks` for Go files you did not touch. Those lines are known and are not the failure. When a push fails, find the line that says FAIL (`python3 scripts/delivery/fast_guards.py`, logs in `.delivery/logs/pre-push/`) and fix that cause.
- Push in the foreground with a 10 minute timeout. Never end your turn while a push runs.

## Rules

- Branch `<first task id>-<slug>` from `origin/main`. One draft pull request, base `main`. Draft only: never mark ready, never merge, no comments, no issues, no reviews.
- Touch only the files your tasks own (table below). If a fix needs a file of another agent, stop at that file and write what you need in your report.
- Every fix has a test that fails before the fix and passes after it. Run the touched packages' tests (`go test ./<pkg>/...`, `pnpm --filter <app> test`). No sleeps in tests, per-test timeout 10 s at most.
- Planted fake secrets in tests are built at run time, never literals. Never touch `.gitleaksignore`, `.gitleaks.toml`, a hook, a known list or a guard. Never `--no-verify`.
- A behaviour change updates the feature spec in the same branch and adds a change note: `python3 <luismc-docs>/scripts/docs_fold.py note --doc features/<feature> --task <TASK> --change minor --text "..."`. If the script is not in the cloud box, write the note text in the pull request body under "Change notes to add at the join" and do not edit a version table by hand. A change that needs no doc says `Docs: none, <reason>` in the commit message.
- No report or brief file in the pull request (nothing under `docs/work/`). The report is the pull request body.
- No attribution lines in commits or the pull request body.
- Do not change what the user sees unless the finding needs it. A new word the user sees goes in the design-system `content`.

## Who owns what

| Agent | Tasks, in order | Owns |
|---|---|---|
| C, controller performance | CRSP439, CRSP441, CRSP443, CRSP444 | `apps/controller/internal/runners/view.go`, `jobsdata_read.go`, the store read paths and the event hub named in the findings |
| D, console performance and spec | CRSP440, CRSP442, page budget | `apps/controller-console/src/screens/jobs/api.ts` and the console bundle; `docs/features/web-console/spec.md` R6.12 |


## Notes per task

- CRSP439: cache the runner list per scope with a short life and refresh on the events that change it; the page must not call GitHub on every load.
- CRSP441: Groups and Stats must not load the whole window into memory; cap `forecast_points`; look at the 4-connection write pool.
- CRSP440: a job event updates the cached lists in place or refetches only the list it changes, never all of them.
- CRSP442: first JavaScript is 301,352 B gzipped against a 307,200 B budget. Split what the first screen does not need so there is real room; state the new number.
- Page budget (agent D): change web-console R6.12 so a console page is usable within 1 second on the local network (first screen and each later page), live event on screen within 2 seconds stays. Add the change note. If a test or check holds the 2 second number, change it to 1 second and report whether it passes; do not weaken any other number.

## Report (the pull request body)

READY or NOT READY first. Then per task: what was wrong (confirmed or not), what you changed (files), the test that proves it, what you did not check. Then: commands run and their result, change notes still to add, anything that needs another agent's file.
