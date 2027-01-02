# CRSP957-CRSP960 prototype: run and job pages

Branch `CRSP957-prototype` (from main dfd39542). Notes branch `CRSP957-work-notes`. No PR, no CI run. Prototype head 5af04278; the local branch gate passed on it.
The tasks are committed one by one, but reached GitHub in one push: each push waits for a passing gate.
Run it: `pnpm --filter ci-run-prototype dev`, http://127.0.0.1:5290. One layout: the current default.

## Read first
- The prototype app was not on main. It lived on `review-1207` (26f2477b). This branch brings it onto main (six old type errors fixed).
- Its copy of the console was stale and had no run page. It now holds main's console and contract at v0.1.136.
- Its copy of the shared UI package is gone: screens use `packages/ui` itself. Only four parts are local (the `tag` prop, below). The two old theme generator scripts that wrote into the copy are deleted. `packages/ui` is unchanged.

Both branches also carry rebuilt generated docs (`docs/index.html`, `llms.txt`, `features/index.md`, `architecture/decisions.md`). Only the generator stamp changed, to 'latest: unknown'; the pre-push guard requires it. So this branch holds those four files besides `docs/work`.

## Done
| Task | In the prototype |
|---|---|
| CRSP957 | 'Runs on' chip on timeline rows, Runs and Jobs tables, run header, job list, timeline, flow, board, checks. Filter defaults to My machines (GitHub-hosted, AWS, All). No Cancel run, Force cancel or Debug shell for a run crsp does not own; 'Cancel on GitHub' stays. Hosted jobs no longer say self-hosted; 'Ran on' is filled. A skipped job has no chip. |
| CRSP958 | Header: author, PR link, attempt, re-run by, skipped and carried counts. Carried job says its attempt. Problem box shows a clean error excerpt on its own line. 'Why it waits' for no runner online and schedule stuck, with links to the jobs. |
| CRSP959 | Going count matches the rows. Job list order matches the Timeline. Live mark on run pages. Cancel run is not primary; the one primary is the next step. The run timeline clock ticks in the same time base as 'Started'. Checks headline no longer says ready to merge while a check waits or was cancelled. A job cancelled before start shows no duration. |
| CRSP960 | Pages keep the last data while they reload; a run opens from the Timeline's data; links are read on hover and focus (run, job, checks). |

## Demo runs (one world)
| Run | State |
|---|---|
| 957001 | AWS and Linux server, running (AWS counts as crsp's own: Cancel run and Debug shell stay) |
| 957002 | queued: no runner online has the labels |
| 957003 | schedule stuck; job not started, planned target |
| 957004 | cancelled before start |
| 957005 | several failures, one timed out, one skipped |
| 957006 | attempt 2 with carried jobs and a skipped job |
| 957007 | GitHub-hosted only (Runs-on filter: GitHub-hosted or All) |

## Screenshots
`docs/work/CRSP957/shots`, `<state>-<1300|393|360>.jpg`, 2x, review bar hidden. Full page; at phone width the fixed bottom bar shows in the middle of a tall picture.
States are opened by address for the pictures; reachability by clicks is the crawl below.

## Speed (headless Chromium, demo data, not a real controller)
Press to content: run page 113-135 ms, job page 205 ms, checks page 135-171 ms.
With demo answers delayed 2.5 s, 150 ms after pressing a Timeline run the run page already shows title, header and jobs (`loading-run-at-150ms`).
A page with no data yet still shows the console's loading state. Job log lines are not kept between visits.

## Link crawl
Crawl from `/` following links and the Runs-on filter (no typed addresses): 220 pages, cap reached with 20 queued.
Reached all seven new runs and every one of their jobs, and checks pages.
Found on those: the AWS job's log failed to load (fixed after the crawl; checked by opening the page).
Left over on other pages: the faults listed under 'Old faults seen'.

## New words
In `docs/design-system/next-version/content.md`, section "Runs on and run page words", with change entry C-CRSP957-1.
Runs on; My machines; GitHub-hosted; AWS; All; Not started, planned: {target}; Cancel on GitHub; attempt {n}; re-run by {actor}; {n} skipped; {n} carried; Carried from attempt {n}; Why it waits; the no-runner and schedule-stuck sentences; Not offered to a runner; See the runners; Open the failed step; not finished; cancelled.

## Shared parts used
`PageHeader` (with `live`), `Tag`, `FilterBar` (select), `Table`, `RowTimeline`, `StateBoard`, `RunFlow`, `RunJobsList`, `Message`, `Code`, `Button`, `LinkButton`, `ExternalButton`, `Status`, `Cluster`, `Stack`, `Text`, `InfoPanel`.
No new component, no new stylesheet.

## Port plan
`packages/ui/src/components`: `RowTimeline.tsx`, `StateBoard.tsx`, `RunFlow.tsx`, `RunJobsList.tsx`: optional `tag?: string`, drawn with `Tag` (copy from `apps/ci-run-prototype/src/themes-css/snap/ui/components`). Component change: next-version first.

Contract and controller (prototype schema shows the shape):
| Field | Need |
|---|---|
| `RunsOn {kind: crsp, github, aws, none; name; planned; planned_kind}` | new |
| `Job.runs_on`, `RunSummary.runs_on[]`, `RunItem.runs_on[]`, `CommitCheck.runs_on` | new |
| `Job.carried_from_attempt` | new |
| `WaitReason: schedule_stuck` with its text | new; the controller must detect it |
| run actor, PR, attempt, re-run by | must be filled |
| GitHub-hosted runs in the run lists (D331) | must be stored and listed |

Console, same relative path under `apps/controller-console/src` as under `snap/console`:
| File | Change |
|---|---|
| `api/cache.ts` (new), `api/hooks.ts` | keep last data, seed a run from the lists |
| `screens/jobs/api.ts`, `crsp/common/model/hooks.ts`, `model/pages.ts` | use the cache |
| `crsp/common/prefetch.ts` (new), `shell/Shell.tsx` | read on hover and focus |
| `crsp/common/runsOn.tsx` (new), `common/words.ts`, `common/poolFilters.ts` | chip, filter, words |
| `crsp/common/model/types.ts`, `model/map.ts` | new fields, job order, no duration for never-started |
| `crsp/common/{runJobs,runsTimeline,jobsTimeline,runFlow,stateBoards}.tsx` | chips |
| `crsp/common/{crumbs,facts,failure,actions,runPageWords}` | header, labels, excerpt, buttons |
| `crsp/pool/run/{RunPage,JobInfo}.tsx` | header, why it waits, next step, facts |
| `crsp/pool/views/{RunsLive,RunsHistory,JobsLive,JobsHistory}.tsx` | filter, going count |
| `screens/jobs/{jobWords,words,WhyItWaits}` | stuck wait |
| `screens/runs/ChecksPage.tsx` | chip column, headline |
(`crsp/` above means `screens/crsp/`.)

## Design system checklist (v5)
- CORE-1 to CORE-7 read; CORE-1, CORE-2, CORE-3, UX-4 and UX-71 applied.
- Shared parts only; no new stylesheet or hand-made control. Design tests (`vitest --project design`) pass.
- Not run for the prototype: DOM layout kit. Measured instead: no sideways scroll at 360, 393, 1300 on the pictured pages.
- No wizard changed.

## Old faults seen, not fixed
- `/doctor`: React duplicate-key warning.
- `/pool/repositories`: a `<p>` nested in `<p>` warning.
- `/doctor` links to `/jobs/1002`, which is Page not found.
- Repository issues of moobable: React duplicate-key warning.
(`/repositories` crashed on the imported app; fixed here.)

## Not verified
- Anything against a real controller or GitHub: speed, live updates, that the API can supply the new fields, stuck detection.
- A real phone or a browser other than headless Chromium.
- Every page of the app: the crawl samples up to three pages of each address shape.
