# LOOK220 report: Jobs and Runs grouped by run (D361)

Branch `LOOK220-grouped-lists` (from `LOOK219-mobile-lists-menu`), draft PR #908 to `LOOK145-prototype-review`.

## Steps
- [x] Step zero: setup (Node 24, gitleaks, golangci-lint built with go1.27.4, hooksPath, pnpm install), branch, draft PR.
- [x] Shared grouped-rows part in `packages/ui`: `GroupedTable` (component 121), CSS `.ds-table[data-grouped]`.
- [x] Jobs lists grouped by run: Jobs Live, History, Issues (stuck, failed in the last hour); a machine's jobs; a runner's last 10 jobs.
- [x] Runs list: Repository its own column, a run row opens to its jobs in the same part (closed by default).
- [x] Phone (<= 699 px): two lines a row.
- [x] Pages checked at 360/393/1300.
- [x] Docs: components.md 121, content.md "Grouped lists words, LOOK220", CHANGES entry, web-console change note.

## What changed
- `packages/ui/src/components/GroupedTable.tsx` (new, exported): a real table of group rows (runs) with item rows (jobs) indented under them. Columns say `role: 'status' | 'name'` or give `group` / `item` cells and their phone line (`groupLine`, `itemLine`, `end`). The whole row opens its page (click anywhere but the link/button, or Enter); one link per row (the name, in the text colour); other facts muted plain text; state word left out when every row of a kind has one state (mark + spoken word kept); a count button (`3 jobs`, `aria-expanded`, `aria-controls`) opens/closes a group; `open` (default true) sets the start state.
- Phone: line 1 = mark + name (one line, ellipsis) + time at the right; line 2 = one facts cell (`data-facts`, ' · ', ellipsis), for a run with the count button at its end. Run line 2 = repository · how it started · start (the "also" model of the owner: the current phone Runs row); job line 2 = machine · runner. No state word on screen on a phone.
- Prototype `apps/ci-run-prototype/src/runjobs220.tsx` (new): `RunJobsTable` and `JobsByRun` (the one wrapper over GroupedTable for runs and jobs). Used by `reporting11.tsx` (Runs Live/History, Jobs Live/History/Issues) and `pool11.tsx` `HistoryTable` (machine page Jobs tab, runner page Last 10 jobs).
- Removed page-local row code it replaces: `runColumns`, `RunDetail`, `jobColumns`, `JobDetail` (reporting11), the hand-built `HistoryTable` columns with page-built `/jobs/...` and `/runs/...` links (pool11).
- Words: `WORDS.runAndJob` (Run and job), `WORDS.time` (Time), `WORDS.noRunner` (no runner), `jobCount` (1 job / n jobs).
- Not touched: FilterBar / filter rows (LOOK221), `Table`.

## Checks
- Prototype typecheck: ok. ESLint on touched files: ok.
- `packages/ui` vitest: 133 files, 1396 tests passed (new `GroupedTable.test.tsx`, 6 tests).
- `scripts/design` vitest: 12 files, 240 tests passed. Guards none-yet, citation-test, layout-roles, spacing-tokens: ok. wordslint: ok.
- docs_check --strict: 0 errors, 0 warnings.
- Headless Chromium at 360, 393 and 1300 px, no console errors, no sideways scroll, no overlapping cells, at most one link a row:
  - touched: /jobs, /jobs/history, /jobs/issues, /runs, /runs/history, /pool/machines/gameroompc?tab=jobs, /pool/runners/gameroompc/pool-2?tab=overview (screenshots here).
  - other Pool pages on the shared parts: /overview, /repositories, /repositories/history, /pool/machines, /pool/runners, /doctor, /analytics: all ok (`Table` itself is unchanged; the new CSS is scoped to `[data-grouped]`).
- Behaviour (393 and 1300): a run's count button opens 3 job rows (aria-expanded false -> true); a press on a job row opens `/jobs/<id>`; a press on a run row opens `/runs/<id>`.

## Choices for the owner to confirm
- Run row on a phone follows the later owner note (line 1 = mark + title · workflow #n + time; line 2 = repository · trigger · start). The job count is the open/close button at the end of line 2 rather than a text fact.
- The Runs list no longer opens to the run's facts and timeline in place; it opens to its job rows (same part), and the run page has the rest.
- Run rows no longer list the machines (not in the brief's run header row); each job row shows its machine.
- Phone breakpoint for the grouped part is 699 px (brief); `Table`'s own fold stays at 599 px.

## CI on d75e12d5 (07 Dec, 20:28)
- `web tests`, `oldPaths.test.ts`: my GroupedTable test wrote `/jobs/...` strings (an old address the guard forbids). Fixed: the test uses `/job/...`.
- `web tests`, `RunPage.test.tsx` (one Jobs table) and `MachineDiskFloor.test.tsx` ('10  GB'): these were broken before this PR. They fail locally with my `packages/ui` changes taken out (LOOK219 tip). Not touched here.
- `lint`, `scripts/ci/test_ci_areas.py::test_every_tracked_file_is_mapped`: also broken before this PR. `apps/ci-run-prototype/**` is not in `scripts/delivery/ci-areas.json` on LOOK145-prototype-review, LOOK221, LOOK222 or main (79 unmapped files on the base, 89 here because of the new prototype file). `8f080824` passed only because lint was skipped for a docs-only change. Proposed fix, to land once on the base for every LOOK agent: add an area `"prototype": {"paths": ["apps/ci-run-prototype/**"], "jobs": ["types", "web-tests"]}`. I did not change it here: CI config is outside this brief, and editing it forces a full CI run on every branch.

## CI on e436d6c0 (07 Dec, 20:35)
- CI, dev-standards and website all report success, but CI skipped every job (`decide` skipped too; only the e2e roll-up ran). The code jobs (`tests`, `lint`, `web tests`) last ran on d75e12d5.
- The oldPaths fix (3135f4dd) has passed locally (ui vitest 1396/1396) and has not been re-run in CI.
- The pre-existing reds above (RunPage, MachineDiskFloor, test_ci_areas) are still on the base. A full run of this branch would fail on them until the base is fixed.
- Verdict: NOT READY. This PR's code is clean locally. The blockers are the base fixes listed above.
