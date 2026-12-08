# CRSP763 report: Doctor and Analytics UI for the extras (RELEASE-134)

Status: READY

## Steps
1. Branch `CRSP763-extras-ui` from origin/CRSP744-integration (0a7fc590); merged origin/CRSP760-doctor-data (3b1f836f) and origin/CRSP761-analytics-data (1609abbf): clean merge.
2. Pushed; draft PR #934 to main. Toolchain: Node 24.23.0, go1.27.4, golangci-lint v2.15.0 and gitleaks 8.30.1 in ~/bin.
3. Analytics half (items 6, 7) delegated to one Sonnet agent (files screens/analytics only); Doctor half done here.
4. Item 5 (D409): row expand shows `crsp saw` (CRSP760 `saw`) and `Blocks` with a link to each repository in `affects`; a repository page lists the machine and runner problems that block it, with `Caused by` linking the cause. Item 4 (D410): Doctor hides the leftovers pane once the removal is done (the done line stays). Item 3 (D410): `Get this machine ready` opens inside Doctor (shared `GetReadyWizard`, embedded), `?ready=<machine>&job=<id>` in the address so a reload shows the job (done after reload). Tests: `DoctorExtras.test.tsx` (8), doctor suite 119 pass.
5. Items 6, 7 (D405): Run failures pane `Passed on a re-run` (CRSP761 `reruns`), 24 h charts ask `bucket=hour` and draw 24 hourly points; analytics suite 92 pass.
6. Item 1 (D410): Machines and Runners Issues tabs draw the Doctor's one problem table; Runners keeps its own table for runner problems the Doctor does not name (each runner counted once). `FixIt.tsx` removed (no user left).
7. Item 2 (D410): machine page tabs Overview, Runners, Jobs, Settings, Health at `?tab=`; settings moved from More into Settings. Unit tests that read settings open `?tab=settings`. Console suite 1869 pass.
8. Docs: doctor, ci-run-insights and machines specs + change notes CRSP763; content.md section and CHANGES C44; docs_check --strict 0/0.

9. Branch gate (--no-publish, --keep-going) on b9277eb1: setup, secret-scan, change-notes, guards, lint, typecheck, lint-windows, lint-web, unit PASS; e2e 169 pass, 6 fail. All 6 from the machine page tabs: `pool-machines` "every section" (panes now per tab) and `design-layout` "Budget and slots fields top-align" (form now on Settings). Specs edited to open the tab that holds each pane (none skipped, renamed or moved). New spec `e2e/tests/web-console/doctor-extras.spec.ts` (3 tests: crsp saw and Blocks, wizard inside Doctor at `?ready=m1`, machine tabs at `?tab=`). The 18 touched tests pass locally.

10. Branch gate (--no-publish) on 5a575240: every step PASS, e2e whole suite PASS (175 tests).

## Choices taken (owner away)
- CRSP760 sends `saw` and `affects` (not `observed`/`what` as the brief says); the short what stays derived from the title (no API field).
- Leftovers: Doctor hides the pane once done even when an item was kept (as the prototype); a kept item comes back as a finding after the check that runs right after the removal.
- The wizard's Done primary inside Doctor says `Back to Doctor` (prototype `ready6.tsx`) and runs the checks again.
- Item 8 (Move to the pool): the existing disabled button with its reason stays (Analytics Run elsewhere); no endpoint, nothing new built (D404).
- Hourly chart labels are UTC hour starts (the API gives UTC); the prototype uses its simulated local clock.
- Runners Issues: the Doctor's runner findings and the controller's own runner issues share the pane (two tables when both exist), so no fix of either is lost.
- Machine page: the facts grid of the old More (State, Last seen, Slots in use) sits in Settings; Overview has the machine facts pane.
- Doctor expand: the repositories a problem blocks show as `Blocks` (new word: the prototype has no word for it on Doctor; `Caused by` is the repository page's side).

## Open questions for the owner
- None blocking. Please confirm the choices above, mainly the new word `Blocks` and UTC hour labels on the 24 h chart.
