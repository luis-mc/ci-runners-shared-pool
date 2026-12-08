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
Not done yet (next step).
