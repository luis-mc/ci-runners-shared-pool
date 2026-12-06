READY

# LOOK179 (port P21): job page and log viewer

Branch `LOOK179-job-page` off `origin/CRSP682-integration` (4bfd15e9). Draft PR base `CRSP682-integration`.

## Built
- `JobPage.tsx` rewritten as the prototype's `Job7Screen`: breadcrumb, lead, result line, problem message with "Show the error in the log" (`?line=step:n`), Why it waits, Job card, Steps and log, Size of this job, measured peaks, Debug access, action bar (Open on GitHub; wait action / Stop the run / Back to the run / Re-run this job).
- New `JobLog.tsx` (reads `GET /jobs/{id}/log` step by step, hands steps to the shared LogViewer; "The log is ready when the job ends." while running, Q-X6 option b; grant guide on 409), `JobResources.tsx`, `WhyItWaits.tsx` (seven reasons, one next action each), `jobWords.ts`.
- Re-run opens P19's `RerunDialog` on this job; Stop opens `StopDialog`.
- Docs: web-console spec (Job page paragraph), `next-version/content.md` "Job page words", CHANGES entry, change note LOOK179.
- E2E: `docs/work/LOOK179-e2e.patch` (jobs-doctor job cases, ux-run-page job width case). Not applied under `e2e/`; the session applies and runs it on the owner's PC.

## Tests
- `pnpm --filter` equivalent: `vitest run src/screens` in apps/controller-console: 142 files, 1246 tests green; `tsc --noEmit` clean; eslint and prettier clean on touched files.
- E2E specs not run here (need the built binary and the local gate).

## Owner questions this task follows
- Q-X6 / Q-R1: followed the brief (option b: log after the job ends). NOTE: the owner's later answer in `questions.md` says "live tail now" (agent streams running output). The backend (P6) has no live stream, so there is none to show; a follow-up task must add the stream, then the pane can follow it.
- Q-R4: Re-run text kept by P19's dialog.

## Difference list (prototype vs console)
| Section | Detail | Prototype | Console | Why |
|---|---|---|---|---|
| Job card | Saved against GitHub-hosted | fact | left out | no per-job source (run savings are "would end sooner", not minutes saved); owner question |
| Size of this job | disk series | CPU, memory and disk | CPU and memory | `JobResources` has no disk; owner question |
| Size of this job | size capacity | from the job's size | from the `crsp-<size>` label; no label, raw cores and GB | the API has no size field |
| Steps and log | live tail | follows live | after the job ends | Q-X6 above |
| Measured peaks | not in prototype | none | old "CPU and memory" pane kept under Size of this job (charts repeat) | `MeasuredBlock` is private to `insights/JobInsights.tsx`, not mine; export it and drop the duplicate charts |
| Summary from the job | folded markdown | not built | no REST source (Q-R3) |
| Concurrency action | opens the run it waits for | opens `blocking_run_id` run when the controller sends it, else this run | |
| Address | `/pool/now/jobs/:id` | `/pool/jobs/:id` | the switch task wires the route and nav (common.md) |
| Parity pairs | 1300/393, Radar presets, Terminal/Bulletin, 16-layout smoke | not run here (no prototype server or harness in the cloud session) | to run at the join |

## Files outside my list that I need touched
- `insights/JobInsights.tsx`: export `MeasuredBlock` so the pane can merge.
- The switch task: route `/pool/now/jobs/:jobId` to `JobPage`.
