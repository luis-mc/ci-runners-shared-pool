# CRSP824 + CRSP837 report (console port of LOOK508 and LOOK509)

Branch `CRSP824-runners-from-machine` (draft PR #1142). Started 2026-12-28 08:50 UTC.

## Inputs
- Prototype code: `a7e63b325^..26f2477b8` on origin/review-1207 (5 commits). Words: content.md "Runner words, LOOK508" and "LOOK509" on that branch.
- Not found on origin/review-1207 or any other branch: docs/work/LOOK508/{brief,report}.md, docs/work/LOOK509/{brief,report}.md and their screenshots. The port followed the prototype code, the content file and the owner decisions.

## Done (merged from reports A, B, C)
- A, LOOK508 (CRSP824): Go per-job count, contract regen, machine Runners tab (heading "Runners: n rules, m running now", button named by result, Linux rule row, "Made on this machine"), Add machine Review answer (Runners pane) and the Done fact "Runners made", old `/pool/runners/add` redirect, one shared runner count (`runnermodel/runnerCounts.ts`), words C110, specs, change notes, tests. Setup > Runners is read only (empty state words in `crsp/setup/runners/words.ts`).
- B, LOOK509 backend (CRSP837): GET /api/v1/runner-registrations and POST .../{registrationId}/remove (confirm query, admin), typed in openapi.yaml, gen code regenerated, role rules in api/authz.go; `runners.ListRegistrations` / `RemoveRegistrationByID`; facts refresh also reads the pool repositories' runner lists; Repositories "Needs you" with the problem code `runner_group_not_granted`; console data layer `api/registrations.ts`; e2e fixture `registrations()` (ten) and default handlers; words C111; specs R5.132 and R5.227; change notes.
- C, LOOK509 console (CRSP837): `screens/runners/RunnerRecords.tsx` and `Runners.tsx`: one shared `Table` of pool slots and registrations, columns State, Name, Kind, Machine, Repo, System, Labels, Last job, Why; filters Kind, Machine, Repo, State; count line; kind note; Remove registration row action (shared `Ask` dialog, busy "Removing"); bulk Remove stays off.
- D, parity check (this part): see below.

## Tests
- Go: `go test ./internal/runners ./internal/repos ./internal/api ./cmd/...` pass (B). Vitest: touched suites pass (`src/screens/runners`, `src/screens/crsp/setup`: 19 files, 223 tests, after D). `tsc --noEmit` clean for the console and for `e2e/tsconfig.json`; eslint and prettier --check clean on the files D touched; `scripts/design` vitest 16 files, 272 tests pass.
- Test changes by decision (C, D693), old -> new:
  - Runners.test "shows isolation and state word": Kind Persistent/Fresh tags, online-only -> Pool slot kind, busy word, job "running now" (LOOK509).
  - "type, size and system as tags": Largest job column -> System tag and Labels.
  - "lists Status, Runner, ... Largest job" -> State, Name, Kind, Machine, Repo, System, Labels, Last job, Why.
  - "filters by state, system and machine": System and Largest job selects -> Kind and Repo; busy is its own state.
  - table caption "Every runner of the pool" -> "Every runner record of the pool".
- Added by D: Runners.test "says Tick runners to pause or resume them, and has no bulk Remove".
- e2e specs were not run locally (the built `bin/crsp` is older than the head); the screens were rendered through the Vite dev server with the e2e `Mock` and `fixtures.ts`.

## Parity result
Method. The prototype was built and run: worktree of origin/review-1207 at /tmp/wt-proto, `apps/ci-run-prototype` served with Vite (symlinked node_modules, `openapi-fetch` installed in a scratch folder), Terminal layout (`?layout=current&crt=off`), the prototype's demo controller data. The real console was served with `vite` from `apps/controller-console` and answered by the e2e `Mock` (`signedIn()` plus the prototype's own machine, proposal, runner and overview replies dumped from the demo API, and `registrations()` from `fixtures.ts`). Both were screenshotted at 360, 393 and 1300 px (deviceScaleFactor 1) and their page text was diffed. Scripts: /tmp/claude-0/s/ (outside the repo). Real screenshots: `docs/work/CRSP824/shots/` (each cut at 1600 px height, 24 colours, 1.2 MB in all). Prototype screenshots are not saved in the repo (the prototype has the Review app chrome above the console, so the page heights differ by about 350 px at 360 px).

| Screen | 360 | 393 | 1300 | Result |
|---|---|---|---|---|
| 1a Machine > Runners, Windows machine (GameRoomPC) | same | same | same | Same heading, columns, rows, Linux rule line, buttons, status line, combinations table, "Made on this machine". Two known differences that are main's, not the port's: the lead line (main LOOK498 names the real button) and the count badge "2" on the pane. |
| 1b Machine > Runners, Linux machine | same | same | same | Same (one rule row, "Jobs start containers as needed, up to n at once."). |
| 2 Add machine, Review with the Runners pane (Windows, Linux) | same | same | same | Pane "Runners", "Kept Windows runners", "Size per job", None for now, Linux sentence, "Change this later..." identical. Step names differ ("Open it there", "Verify" in main, "Open on that computer", "Check" in the older prototype) and the admin-rights lines come from the mocked join plan. |
| 3 Add machine Done, "Runners made" | same | same | same | Windows: "1 Windows kept runner; 1 Linux runner (a fresh one for each job). 2 asked, 1 fit: this machine has room for 1 Windows runner." identical. Linux: real says "1 Linux runner (a fresh one for each job)"; the prototype said "...; 1 Linux kept runner" (a prototype bug, not copied). |
| 4a Setup > Runners, 15 slots + 10 registrations | same | same | same | Same columns, filters, count line, kind note, "Pool slot: ...", "Not made by crsp", "Made by hand..." and "Its pool slot on X was removed..." rows. Differences fixed below. One unavoidable difference: the "Made by hand ... offline" reason says "It is offline" (the API has no last-seen time), the prototype says "It has not reported for 12 days". |
| 4b Remove registration dialog | same | same | same | Title, two bullets, Cancel, Remove registration: identical text and layout. |
| 4c Empty state | words only | words only | words only | The prototype has no empty list to render (its First run moment opens the Set up wizard). Compared to content.md LOOK508: "No runners yet. Windows and macOS machines get runners from their machine page. Linux jobs need none." and "Open Machines" are identical. |

Fixes made by D:
1. Setup > Runners tick line said "Tick runners to pause, resume or remove them." while bulk Remove is off: now "Tick runners to pause or resume them." (`crsp/setup/runners/words.ts`, content.md row, CHANGES C111 note, new unit test).
2. e2e fixture `registrations()` now mirrors the prototype's world: machine names as the prototype shows them (GameRoomPC, Mac mini, Windows build box, Linux server, Raspberry Pi 5, Studio PC) and `winbuild-org-signing` made by hand (it showed "Its pool slot is gone" with no reason).

## Open items
- Prototype briefs, reports and screenshots (docs/work/LOOK508, LOOK509) are missing on origin/review-1207; the parity above is against the prototype rendered from its code.
- The Overview card title still counts all runner records (the machine page and the Overview line agree, the card title does not).
- The luismc-docs plugin (`docs_check.py`, `docs_fold.py`) is not installed: change notes were written by hand in the existing format and `docs_check.py` was not run.
- Stale comments: some comments in `MachineRunners.tsx`, `Runners.tsx` and `words.ts` still say "prototype `RunnersScreen`" or name LOOK-RUNNERS; not changed.
- The prototype's Windows Review step needs "Later" and "Finish" in Get ready (restart needed); parity for Done was read after those clicks.
- Remove of a registration with a record (not a stray) goes through `DeleteOfflineRegistration`: it also drops that slot's record for the repository (B).
- e2e not run locally; run `gh workflow run <workflow> --ref CRSP824-runners-from-machine` for the web-console specs.
