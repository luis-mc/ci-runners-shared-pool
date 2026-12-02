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

## Added 02 Dec 14:00 (owner decision): the list is Run-first, jobs inside the run

The owner finds the relation between a Run and its Jobs unclear: the list is jobs, the filter area has a Jobs/Runs switch, rows show only a run number, and a re-run shows the same job twice. Do this in the same pull request, replacing the flat job list on Pool > Jobs:

1. One row per run (a workflow execution on a commit): workflow and branch or pull request, trigger, Result (passed, failed, cancelled, running, waiting), Started, Took, a jobs summary ("3 jobs: 1 passed, 1 failed, 1 skipped") and the attempt number. A re-run is one row ("attempt 2"), earlier attempts listed in the run's details.
2. **No side card.** The row button, named "Details", goes to the run's own full page in the console (a route of its own, with a back link to the list that keeps the filters). Remove the side details card from the list: it adds a step and little value. Put into the row itself what the card showed that matters (repository, workflow, branch or pull request, trigger, runner or machines used, Waited, Ran, Result, attempt, and for a waiting run the reason it waits, on its own line). The run page shows everything: a header with the same facts, the table of its jobs (runner and machine, Waited, Ran, Result, failing step for a failed job, the waiting reason for a waiting job, Open job on GitHub), earlier attempts, and Open on GitHub for the run. If a run page route already exists (check the router and the Runs view), extend it instead of making a second one.
3. Remove the side card and the Jobs/Runs switch from the filter area. The state chips (All, Queue, Running, Done) become a Result filter. Range, repository, machine, branch, runner type and group-by stay. Check that "Group by" still reads sensibly on runs.
4. One line under the page title: "A run is one workflow on a commit. A job is one piece of it that a runner takes." Words in `content.md` first.
5. Live and Queue Analysis stay job-level (what waits or runs now); do not change them, only keep their links to a run working.
6. A run that GitHub no longer lists, or whose jobs the controller never saw, shows "jobs not known" with the reason, never zero jobs and never "not yet".
7. Tests and the e2e spec cover: one run with two attempts shows one row; a failed run; a run with mixed job results; the Result filter; the run page's job table and the Details link keeping filters on return; 393 px collapses to a two-line row. Use the shared list, filter and details parts only.

## Added 02 Dec 14:05 (owner): Jobs over time is empty

Overview and Pool Machines show the "Jobs over time" timeline (`SlotTimeline.tsx`, data from `/api/v1/timeline`) with "No job ran, runs or waits in the last 24 hours" although moobable's jobs ran on pool-1, -2 and -4 between 13:27 and 13:31 UTC today. Same root cause as the Jobs list ("Start: not known", "Machine: -", "Runner: not placed yet"): the controller keeps no start, finish or runner for jobs it learns about from GitHub. Fix the intake once, so the list, the run page and the timeline all read the same stored times and runner. Check `/api/v1/timeline` returns a bar for a job with a runner, a start and a finish (the slot of its machine), and for a job whose runner is known only by name (match the runner name to the machine and slot). Test: a finished job from the last hour appears as a bar on its slot row; a job with no runner match appears in a "not placed" row with the reason, never dropped silently. Say in the pull request body what the timeline query filtered out before.

## Acceptance

Tests: a finished passed job, a failed job, a cancelled job, a job without times (backfilled), a running job, a waiting job, each in list and card; sorting stays "waiting first, then running, then latest finished". e2e spec in the pull request body: open Pool > Jobs with seeded finished jobs, see Result and Started and Took, open Details, see real Waited and Ran. Report in the pull request body: finding, changed files, tests with results, shared parts by name, checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
