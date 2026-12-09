# LOOK234 / LOOK237 report (RELEASE-135)

Branch LOOK234-doctor-issues-parity, draft PR #942.

## Done
- Shared Problem table (apps/controller-console/src/screens/doctor/ProblemTable.tsx): every row has one action: the engine fix, Remove/Delete in danger style (asks first), Start, Add a machine; else `Open <page>` (Runners, Machines, Repositories, Pool configuration, Shared services, Settings) or `I did this, check again`.
- Grouping (new problemGroups.ts): offline runners of one machine, one problem across repositories, leftovers of several machines. Group button acts on all members; expand lists them. Registration removals stay one row each.
- Result of a done fix stays above the table; busy word on each running row; Fix all runs safe fixes only (destructive never in it).
- Doctor Passing folds use the six areas Pool, GitHub and webhook, Repositories, Machines, Runners, Images and caches.
- Machines Issues tab draws the same table (pane "Machine and runner setup issues N"); same file text as RELEASE-134's MachineIssues so the join is clean.
- Controller: DoctorFinding.machine {id,name} (OpenAPI, Go, generated TS, test) on runner.registered findings.
- Design system next-version: content.md Row action words + Doctor words, CHANGES C44. No UI-package contract change (Table's `action` slot already existed), so no component change.
- Docs: doctor and web-console specs, change notes LOOK237, LOOK234.

## Tests
go test -race doctor, api: pass. vitest controller-console: pass (3 Doctor/Leftovers tests updated for the new area names and one grouped leftovers row; intent kept). vitest scripts/design: pass. e2e: jobs-doctor, runners-images-doctor, pool-machines, machines-panes, ux-routes: pass.

## Remaining differences from the prototype (screenshots at 1300 and 393)
- Prototype shows padevia "Allow Actions read": the real finding has no action id for the GitHub App permission, so the row says `Open Shared services` (no automatic fix in the controller).
- Real "Remove N" / "Delete docker-4" labels come from the controller action labels (Remove), not the prototype's wording.
- Fix all bar shows when two or more safe fixes exist (unchanged rule); the prototype always shows it.
- Page chrome (header, notes, key hints) is the console's own layout.
- Suggestions line depends on /insights/summary.
