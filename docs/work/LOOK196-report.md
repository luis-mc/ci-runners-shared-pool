# LOOK196 report

Branch LOOK196-runs-timeline off LOOK145-prototype-review. Prototype app apps/ci-run-prototype, default layout (Radar).

## Where
Nav: Now > Runs (new tab between Now and History). URL path `/pool/runs`. Both lists on that page: Running now, Past runs.

## What
- Running now: runs with a job queued or running, live on the mock clock (3 runs, one `failing` with a red job). Row: status glyph + word, `CI #2731` (opens the run page), repo, `ready PR #866`, pool machines, elapsed, started. Row opens in place to the job timeline.
- Past runs: latest 20 finished, newest first, 3 repos, 5 to 28 jobs each with queue waits; row has Took and Ended; filters Result (All, Passed, Failed, Cancelled) and Repository.
- Job timeline = shared Waterfall: light hatched = queue wait, solid = running, red = failed, forecast bracket for running jobs, now line, duration at the right (new optional `value` on Waterfall rows). A job bar opens the existing job page.
- Shared parts: Table (detail rowOpen, fold lines), Waterfall, Status, Segmented, SelectField, Pane, PageHeader, DateTime, CappedList, Freshness, Crumbs. No app CSS, no style=.
- Demo link targets: run and job links open the prototype's recorded demo runs and jobs (the mock runs have no own pages).

## Checks
- prototype typecheck, build, eslint on touched files: pass. packages/ui tests: 1333 pass. docs_check --strict: 0 errors 0 warnings.
- Playwright (Chromium) at 1300, 393, 360: 23 rows (3 + 20), no horizontal overflow, no console errors. Shots: docs/work/LOOK196-shots/runs-{1300,393,360}.png.
- No e2e spec committed (sandbox rule); spec text is in the PR body.
