# CRSP521: Pool Jobs list shows when a job ran and its result (Y)

Branch `CRSP521-integration`, base `origin/main`, draft pull request. Read `AGENTS.md`, `common.md`, the design-system checklist and `docs/design-system/` (CORE-1 to CORE-7; name the IDs you checked), `docs/features/` for the Pool screens (Jobs, run details). Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each in the pull request body.

## What the owner sees (console, Pool > Jobs, 02 Dec)

1. The list shows Job, Status, Machine and Start only. Finished jobs say Status "done" for every job, Machine "-", Start "not known". Nothing tells when a job ran or whether it passed.
2. The row button is named "Why", but it opens a details card (repository, workflow, job and attempt, run, branch, runner, state, waited, ran), not a reason. The name does not fit what it shows.
3. In the details card every finished job says "Waited 0 s" and "Ran: not yet", and "Runner: not placed yet", although the job ran on a pool runner and finished. The "done" state hides whether it succeeded, failed or was cancelled (moobable's CI failed on one job and still shows "done").

## Build

1. Find out why the data is missing: what the controller stores for a job it learns about from GitHub (workflow job events or the poll): queued, started, completed times, conclusion, runner name, labels, attempt. Fix the intake so those fields are stored and returned by the jobs endpoints for jobs seen both live and backfilled from history. A job whose times GitHub did not give shows "not known" with the reason, never "not yet" when it is done. Write the finding in the pull request body.
2. List columns for a finished job: Result (passed, failed, cancelled, skipped, in the app's status words and tones, never only "done"), Started (a clock time in the console's zone, with a relative form), Took (duration), Machine (the runner's machine). Waiting and running rows keep their columns (waiting: Waiting for, since). The Status column shows the live state or the result. Words in `docs/design-system/next-version/content.md` first, with a `CHANGES` entry.
3. Rename the row button "Why" to "Details", or to the wording the content file already uses for opening a job's card; keep a "Why waiting" explanation on waiting jobs only, inside the card, as the reason line. Check where else the word "Why" labels this button (Runs view, Queue pages) and make them agree.
4. The details card: Waited and Ran show real values for finished jobs ("Waited 12 s", "Ran 2 min 49 s"), Runner shows the runner name, State shows the result with its tone, a link "Open job" stays. Add the conclusion and, for a failed job, the failing step name if the job data has it.
5. Both layouts the owner uses must keep working (Terminal and the layout switch): change the shared Jobs parts only; no layout-local CSS. 393 px: the columns collapse to a two-line row (name, then result and time).
6. Docs: the Pool feature spec, change note via `docs_fold.py note`, `docs_check.py` green. DOM layout check at 360, 393 and 1300 px.

## Acceptance

Tests: a finished passed job, a failed job, a cancelled job, a job without times (backfilled), a running job, a waiting job, each in list and card; sorting stays "waiting first, then running, then latest finished". e2e spec in the pull request body: open Pool > Jobs with seeded finished jobs, see Result and Started and Took, open Details, see real Waited and Ran. Report in the pull request body: finding, changed files, tests with results, shared parts by name, checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
