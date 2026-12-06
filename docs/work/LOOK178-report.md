NOT READY

# LOOK178 (port P20): run page

Branch `LOOK178-run-page` off `origin/CRSP682-integration` (4bfd15e9). Draft PR into `CRSP682-integration`.

## Built
- `RunPage.tsx` rewritten from prototype `Run7Screen`: crumb Now > `<repo> #<id>`, title (GitHub run title), lead, result line with counts, failure message with "Open the log at the error", pane "What went wrong" (job log, error lines, last lines folded), needs-you banner, pane Jobs (graph + table, problems first, rest folded), Annotations, Artifacts, folded "More about this run" (attempts Tabs, facts, forecast, timeline, jobs table, savings; Q-R6), "More facts of the run" (checks link), action bar with Open on GitHub, Stop the run / Force stop, Re-run N failed jobs / Re-run all jobs (LOOK169 dialogs).
- `runWords.ts` (states and sentences, Q-R9 derived in the console), `RunPanes.tsx`, `runRoutes.tsx` (route `pool/now/runs/:runId`, built beside; the switch task wires it).
- Deleted `RunBoard.tsx`, `RunBoardTemplated.tsx` (Q-R6: one page body in every layout).
- Docs: web-console spec (Run page), content.md "Run page words", CHANGES entry, change note.

## Tests
- vitest console: 168 files, 1404 tests green (after fixing Jobs.test, followUps.test, PoolRadar.test); tsc and eslint clean; docs_check --strict 0/0.
- e2e: NOT run (cloud). Patch at `docs/work/LOOK178-e2e.patch` (ux-run-page.spec.ts, run-page-fixture.ts, jobs-doctor.spec.ts, ux-jobs-rows.spec.ts: region "Job graph" is now "Jobs"). Unverified against a browser.

## Not done
- Parity pairs (prototype vs console at 1300 and 393 px, Radar every preset, Terminal/Bulletin, 16-layout smoke): not run in this session. Hence NOT READY.

## Owner questions
- Q-R3: job summaries and cache hits per run: the API has no endpoint for them (owner answered "read by the agent in round 1"); the page has no panes for them. Needs a backend task.
- The old back link "Jobs" with the list filters is gone (prototype crumb is Now). Run links from the Jobs list still point at `/pool/runs/<id>`; Now, History and Checks link `/pool/now/runs/<id>`. The switch task must route both to the new page and drop the old address.
- Job links go to `/pool/now/jobs/<id>?line=<step>:<line>`; that route belongs to the job page task.
- Matrix groups in the graph: one node per job (no `matrix_group` on Job).
