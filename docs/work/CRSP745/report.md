# CRSP745 report: port Doctor (RELEASE-131)

Status: IN PROGRESS. Doctor page, problem table, leftovers pane and element-page problem panes ported; parity screenshots next.

## Done
- packages/ui: `PageHeader` gains `facts` and `live` (title-line counts, live mark; additive, a header without them is unchanged), `SummaryItems` exported, CSS moved from the prototype; test `PageHeaderLine.test.tsx`. components.md 1 amended, CHANGES C30. Analytics and Settings may use the same props.
- Doctor (`screens/doctor`): `Doctor.tsx` rewritten on the LOOK214 layout; new `ProblemTable.tsx` (the one problem table + `ProblemsPane`), `problems.ts` (finding → row model, short what, help topic, `problemPath`), `doctorWords.ts`, `ElementProblems.tsx`; `Leftovers.tsx` reshaped (columns per machine, Remove/Cancel, opened from the row). Old `FixIt.tsx` and `DoctorChecks.tsx` removed.
- Element pages: machine page, runner page, repository page get "Needs you"; Setup Machines ("Machine and runner setup issues", replaces the hand list), Runners ("Runner setup issues", new `issues` prop on `RunnersList`), Repositories ("Repository issues").
- Links: Overview warnings and the worst finding open `<object page>#problem-<id>`, else `/doctor#problem-<id>`.
- Words: content.md "Doctor words (CRSP745)", CHANGES C31. Feature spec section 4 rewritten, change note `features/doctor/changes/CRSP745.md`.
- Tests: console 1792 pass (doctor 111), packages/ui 1264 pass, `pnpm -r typecheck` and `pnpm -r lint` clean, design-system-follow green, docs_check --strict 0/0.

## Gaps and owner questions
- Column "Check" of the passing tables is a retired word in this design-system version; the console says "What it checks". Keep, or un-retire Check?
- The API has one `detail` per finding: the prototype's separate "crsp saw" line is not drawn (Why shows `detail`, else the fix text). Short what is derived from the title (no API field).
- Prototype "Caused by" on a repository (a machine problem shown on the repositories it hurts) needs a cause link the API does not send; only problems whose subject is that repository show there.
- Machines and Runners lists show their issues as a pane under the list; the prototype has Issues tabs (a Setup layout change outside Doctor).
- Machine page keeps the health pane "Needs a look" (machine health facts the doctor does not report) under the new "Needs you".
- "Get this machine ready" opens the console's wizard page (`/pool/machines/<id>/ready`) instead of drawing the wizard inside Doctor.
- After leftovers removal the pane stays (with per-item results) next to "The N leftovers are handled."; the prototype hides it.

## Parity list
Screens in `docs/work/CRSP745/screens/`: `proto-*` is the prototype (`/doctor?problem=docker,disk,webhook,service,runners`, machine page `?problem=docker,service`), `console-*` the console on the mocked API (5 problems, 3 passing checks), at 1300, 393 and 360 px. No sideways scroll on any console page. Console errors: only 404s of endpoints the scratch mock does not answer (`/api/v1/events`, machine `uptime` and `pool-size-check`), none from the Doctor.

Doctor page, same in both:
- Title line: "Doctor", red "N to fix", "· N pass", green live dot with the time (phone: time only).
- To fix pane, red title with count: one row a problem, failures first; status icon, the object as a link, the short what; fix button on the row (danger for removals); phone: the button under the line.
- Leftovers row says "Remove N" and opens the leftovers pane; registration removals ask in a dialog.
- Passing pane with count: one fold per area "<Area> N pass", the suggestions line, "Run checks again" at the end; More fold below; "N safe to fix at once." with Fix all N as the primary.

Doctor page, differences:
- Prototype has a sortable "Problem ↕" header (phone: a Sort button); the console column sorts by clicking the header but shows no ↕ until sorted and no phone Sort button (shared `Table` behaviour, not changed in a Doctor task).
- Console Fix all bar is the shared sticky `ActionBar` (stays at the bottom of the viewport); the prototype draws it after More.
- Console shows the CRSP layout's pane-number keys (¹To fix, ²Passing) and the "Live updates paused" note of the dev mock; the prototype draws its review banner instead. Frame differences, not Doctor.
- Prototype's object names (Linux server, 3 machines) come from its demo data; the console uses `subject.name` from the API, so a leftovers problem is one row a machine, not one "3 machines" row.
- Prototype rows like "CPU cap did not apply", "runner wrong labels", "no permission to read Actions settings" have no doctor check in the API yet; the console shows what the API reports.

Machine page (GameRoomPC), same: "Needs you N" pane at the top of the page with the same problem rows and fix buttons; `#problem-<id>` scrolls to the row.
Machine page, differences: the prototype's machine page has Overview/Runners/Jobs/Settings/Health tabs (a Setup layout outside Doctor); the console keeps its panes and its health pane "Needs a look" under "Needs you".

Fixed during the check: the no-run and could-not-load states had no primary; "Run checks" is now the action bar's primary there (UX-4), which also removes an uneven gap the DOM layout scan found.

