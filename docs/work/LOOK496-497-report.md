# LOOK496 (Doctor) and LOOK497 (Where jobs run) report, 22 Dec 2026

Branches: `LOOK496-doctor-fixes`, `LOOK497-where-fixes` (each its own draft PR). No merge, not marked ready.

## LOOK496 Doctor

| Item | Result |
|---|---|
| a. counts | Header gets an `other` fact (info + skip) and the live sentence says `N other`, so failed + warnings + pass + other = Checks tab. The finished line says the results count (findings), not the plan length: "Checked at {time}, in {s} s: {n} results." Test in `Doctor.test.tsx`. |
| b. links | `repo.vars.runner` link no longer names `count=1` (the Runners tab ignores it and shows its own count). `workflow.labels` findings (both from the needs scan and from the workflow read) now carry one exact action, the same place as the CRSP_RUNS_ON row: `Open {machine} runners`, or `Add a machine`. The link has no count and no labels, so the grouped row "N repositories: ..." shares one place and shows the button. Tests in `needs_test.go`. |
| c. permission step 1 | `permStep1Text` says: on the App's Permissions page, expand "Repository permissions", set Actions to "Read and write", press Save changes. |
| e. pool memory | `machine.pool.memory` uses the controller's own `PoolSizeCheck` (new `doctor.PoolVerdict` on `PoolMemory`, filled in `areas_adapters.go`). A pool that fits is OK; one that does not is a warning with the controller's reason and the button `Open {machine} settings` (the machine's Settings tab holds the pool size). Unknown figures say nothing. The old p95-vs-cap logic stays only when no verdict is given (tests). Test `TestPoolMemoryUsesControllerVerdict`. |
| f. runner registered | Offline on GitHub: the row opens `{machine} runners` (crsp owns the runner). Not registered: new `Runner.CreatedAt`; for 5 minutes after crsp made the runner the finding is an info "waiting for GitHub to see it" with no button; after that, the red finding with Remove. Test `TestRunnerRegisteredGraceAndOfflineAction`. A runner crsp does not own is `runner.orphan` and already has Remove. |
| g. retired words | `checkAgain` (doctorWords, ManualFold, ProblemTable) is `Try again`; the machine Issues row `Check again` is `Try again`; help topic text follows. `Checking` (busy label) is not in the retired table and was kept. Tests updated. |
| h. Issues counts | Cause of 5 vs 4: the machine page added missing components to its count, the Machines list did not. `machineIssues` now holds the missing components, so the list, the machine page and its tab count alike (`issuesOfMachine` filters them). The Runners list counted every `runner`-subject finding of any check; it now uses the same `isSetupIssue` rule (moved to `doctor/areas.ts`). I could not read the live Doctor data (the console needs a sign-in), so the "2" on Setup > Runners with both runners online is explained by the rule difference only (a runner-subject finding of a check that is not `machine.*` or `runner.*`); not confirmed on the live data. Runner status words were not touched (LOOK498). Test `MachineIssues.test.ts`. |

Docs: change note `docs/features/doctor/changes/LOOK496.md`; next-version `content.md` rows and `CHANGES.md` C-LOOK496-1. `Docs: none` for cli, web-console and dependency-setup specs (the doctor note covers them).

## LOOK497 Where jobs run

| Item | Result |
|---|---|
| Off place tab | The GitHub-hosted and AWS tabs open and start with the place's On switch (new `PlaceSwitch.tsx`), saved at once, the same setting as the Places table. The old Note with `Open Where jobs run` is gone; the line under the switch says the place is off. |
| AWS stays Off with a reason | The AWS switch (tab and table) cannot be turned On and says `This controller cannot start AWS machines.`; an AWS place that is already on can be turned off. |
| Save with a missing label | Each place says its own message (AWS: "AWS needs a label while it is on."), the summary starts with "Nothing was saved. Fix the field marked below.", the label field is marked (`aria-invalid`), scrolled to and focused. Tests in `WherePage.test.tsx`. |
| System no machine offers | When that rule is "Don't run: those jobs fail" and a place is on, a note under Places says turning a place on changes nothing for those jobs, with the button `Send them to the places at once` (sets the other choice in the draft; Save still applies). |
| Order in two places | In the current main the Order column is read-only numbers and the arrows list (`OrderList`) is the only control, so there is already one control. Not changed. If the live v0.1.115 shows two controls, that is older than main. |

Docs: web-console change note `LOOK497`; next-version `content.md` (Place tab that is Off) and `CHANGES.md` C-LOOK497-1. `Docs: none` for the machines spec.

## Checks run

- Go: `go test ./internal/doctor/... ./cmd/crsp` and the branch gate (5643 passed on the second run; the first run had one Windows temp-directory cleanup flake in `internal/update`, unrelated, passes alone).
- vitest: doctor, runners, machines, help, crsp screens, `scripts/design` (design-system-follow guard) all green; prettier and gofmt clean.
- docs: `docs_index.py build`, `design_system.py visuals`, `docs_check.py` 0 errors.

## Not done / notes

- The AWS Add a machine row, Role ARN, Region, instance types, Disconnect and Persistent AWS machine need controller routes that do not exist; out of scope by the owner's decision (AWS stays Off with a reason).
- Live page checks were not possible (sign-in needed), so behaviour is proven by tests, not on the running console.
