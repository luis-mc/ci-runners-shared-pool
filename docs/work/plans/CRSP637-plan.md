# CRSP637 plan: turn-on UX fixes (CRSP633 browser test, T-1..T-29)

Source: `docs/work/turn-on-test/log.md` (this branch). Code read at origin/main f72f9bc, plus open PRs #771 (CRSP630), #774 (CRSP632), #781 (CRSP629), #784 (CRSP628) and origin/CRSP605-integration 0ff1195.
STEP ZERO for every implementer: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it, but branch off the base named in your `delivery` block and open the draft PR into that base.

## 0. Owned elsewhere (not planned here)

| Issue | Owner |
|---|---|
| T-8, T-9, T-10, T-11 (pool volumes chown, raw error x3, "fix the cause", runner number reuse) | CRSP635 (plan `docs/work/plans/CRSP634-plan.md`) |
| Review "Missing a runner" before turn-on (T-17 Review part); ubuntu-latest / Switch offer on Review (T-27 Review part) | CRSP630, PR #771 |
| App always asks Actions write | CRSP632, PR #774 |
| Browsers layer "Adding layer" -> "Getting ready" | CRSP629, PR #781 |
| Windows "service already exists" | CRSP628, PR #784 |

## 1. Root causes and fixes

Class: **bug** / **words** / **UX** (rule IDs from `docs/design-system/v4` + `next-version`, CORE-1..7).
Paths: console = `apps/controller-console/src/`, Go = `apps/controller/`.

### Priority issues

**T-22 BLOCKER: Done says Windows "Ready, served by gameroompc-win-1" while win-1 is failed.** Bug; CORE-5, UX-19.
- Cause: `cmd/crsp/needs_pool.go:127-135` (`NeedsPool`) feeds the matcher the pool runner's parent record, whose state is always Idle (`internal/runners/pool.go:77`), and skips every per-repository registration (`if rec.PoolRunnerID != "" { continue }`, :128). The failure lives on the registration. The matcher does filter on state (`internal/needs/match.go:159-165` `takes()`), it just never sees it.
- Fix: in `NeedsPool`, give each pool runner a per-repository state: the state of its registration for this repository (scope repo = r.ID, or org = r.Owner) when one exists; else the roll-up of its registrations (failed/offline when none is idle or busy); else the parent's state (ephemeral pool runner). Carry `Unclean` from registrations. Console needs no change (`check.tsx` uses the server status).

**T-24 BLOCKER: Switch PR "Could not open the pull request. GitHub refused: a permission is missing".** Bug; UX-6 (dead end), UX-38 (blocked action says why before the press), CORE-5.
- Cause: a 403 becomes `github.ErrForbidden` (`internal/github/client.go:338`) -> fixed text at `internal/api/handlers_auth.go:212-213` (same text `internal/repos/plan.go:506-507`); `screens/repositories/RunsOnPr.tsx:178-179` prefixes "Could not open the pull request." No permission name, no grant. The grant flow (D218) exists only on CRSP605-integration: `internal/github/optional_permissions.go` (`OptionalPermissions`, `PermissionsForRunsOnPR = {contents_write, pull_requests_write}`), `repos/runsonpr.go:250 requireOptional` -> 409 `needs_permission` with a grant (`api/handlers_repos.go:604 optionalGrantError`), `screens/GrantGuide.tsx`. The **workflows** permission (needed to change files under `.github/workflows`) is in none of them. #774 only moves Actions to write; no overlap beyond the file `optional_permissions.go`.
- Fix (reuse, no new flow): add `workflows_write {GitHub: "workflows", Level: "write"}` to `OptionalPermissions` and `PermissionsForRunsOnPR`; enum value in `packages/contract/openapi.yaml` (`OptionalPermissionGrantPermission`), regenerate. `RunsOnPr.tsx`: before the press, call `GET /api/v1/github/grant` with the 3 permissions when the preview is "change"; not ready -> "Open the pull request" disabled with reason "crsp needs permission to change workflow files" and `<GrantGuide>` beside it (as `check.tsx:500`); on a 409 `needs_permission` after the press, same GrantGuide with `onReady` = retry. A remaining raw 403 says which permission GitHub names when GitHub's message names one. Doctor: `internal/doctor/checks/githubapp.go:113 appPermissions` adds a Warn when any repository is in pull-request mode or has a Switch offer open and the installation lacks `PermissionsForRunsOnPR`; fix link = grant pages. Console Doctor draws findings generically (no change).

**T-27 BLOCKER: false success, "The jobs ... run on the pool now", "Labels match", for a repo whose every job asks ubuntu-latest.** Bug; CORE-4, UX-30 (Done shows what really happened).
- Cause: `screens/repositories/poolWizard.ts:254-285 doneSentence` returns the success sentence whenever `fixesLeft` is empty; fixes = sum of `openFix` (`RepositoryWizard.tsx:693`, `WhatNow.tsx:70`), and `openFix` (`check.tsx:81-82`) counts only `needs_fix`/`needs_runner`, so hosted (`not_served`) counts 0. "Runner online"/"Labels match" come from `planSummary.ts:253-277 poolCheck`, which compares the `CRSP_RUNS_ON_*` variables to online runners and never asks whether a job reads them. Status word "using the pool" (`RepositoryWizard.tsx:713-716`). #771 fixes the Review side only (hosted need -> `change_workflow`, `hostedOnly` Review note); it leaves the status `not_served`, so Done stays green and WhatNow draws no Needs part (fixes == 0).
- Fix: count jobs the pool serves. Pass `hostedOnly` / `served` counts through `Waiting`; new `doneSentence` case (tone needs-you): "The pool is on for X, but 0 of 3 jobs use it: every job names GitHub's own runners. Switch them to crsp runners." `poolCheck` takes the needs: "Labels match" only when at least one need is ready and served by the pool. Status word "pool on, no job uses it". WhatNow draws the Needs part (with Switch) in that case.

**T-26: old label pool-main -> "Missing a runner / Add this runner" instead of Switch.** Bug; CORE-5, UX-6.
- Cause: with #771, this need (read from `CI_RUNS_ON`, `VariableSet`) falls into `variableFix` -> `ActSetVariable` (`needs/match.go:301-308`), still not Switch (without #771: `match.go:316-339` ActAddRunner). The fix cascade is `matchOne` (`match.go:221-351`). Also the Switch PR would leave the job out: `internal/routing/patch.go:338-342` skips a `FromCI` job when `ReachesCrsp(labels)` (:282-289), true for any non-hosted label, so `pool-main` "reaches crsp".
- Fix: (1) `match.go`, before `variableFix`: a pre-crsp variable (not `CRSP_*`) whose labels hold a non-generic label no crsp runner carries -> `ActChangeWorkflow`, words "CI_RUNS_ON asks for pool-main, a label no crsp runner has. Switch to crsp runners." (2) `ReachesCrsp` becomes "some crsp runner carries all these labels": `MakePatchWith` gets the crsp label set from `routing/service.go:598`.

**T-23: "this system runners exist, but none carries kvm"; Switch offered for kvm.** Words (CORE-3) + bug (CORE-4, UX-6).
- Cause: `match.go:313` uses `osTitle(n.OS)`, falling back to "this system" (:218) when labels name no OS. The Switch PR changes only variable-routed jobs (`patch.go:68`, a line without `${{` skipped at :348) and hosted ones (:164); a literal `[self-hosted, kvm]` is neither, so Switch gives "Nothing to change".
- Fix: words "Linux and Windows runners exist, but none carries kvm" (name the candidate systems; "Runners exist, but none carries kvm" when none). Offer `change_workflow` only when the routing patch would change that job; a literal capability label gets `ActAddRunner` with `AddRunner.Labels = [kvm]`, OS default linux, `bestMachine`. Note: #771's new test expects literal `[self-hosted, pool-main]` -> change_workflow; that expectation is the same wrong one and is corrected here (a fix of a wrong assert, with the reason in the PR body, not a weakening).
- Also "ci-fallback: Can't tell": `needs/scan.go:197` keeps `${{ inputs.os == 'windows' && 'windows-latest' || 'ubuntu-latest' }}` as Unresolved. Fix: for `a && 'x' || 'y'` with every leaf a quoted literal, emit one Need per literal (here both hosted -> "Not served" + Switch).

**T-19 / T-17: runner page "GitHub does not list this runner" + Register again answers "GitHub lists every registration ... nothing to register again"; table says idle.** Bug; UX-19, UX-6, CORE-1.
- Cause: table = `GET /runners` ListView, best-registration state (`internal/runners/pool.go:487-517 poolViewBase`) -> idle. Page = GetView: `can_reregister` true if any registration has it (pool.go:477-480); `CanReregister` (`runners/reregister.go:375-389`, :386) is true for any failed registration of a pool runner whether GitHub lists it or not. Failed registrations get no GitHub facts (`runners/factcache.go:80 wantsFacts`); the parent reason is empty, so `screens/runners/RunnerPage.tsx:168` falls back to a made-up "GitHub does not list this runner." Button: `ReregisterRunner` (reregister.go:207-247) refuses each listed registration (:259), swallows it for pool runners (:237) and answers :245; `retryOnce` skips listed ones too (:183), so nothing ever repairs them.
- Fix: one per-registration function `registrationNeed(reg, ghList)` -> none / register (GitHub does not list it) / setUp (failed but listed). Read GitHub facts for failed registrations too. `CanReregister`, `poolViewBase` state + reason (worst need beats idle, naming the repository) and `ReregisterRunner` all use it; a failed-but-listed registration takes the "set up again" path instead of being refused. Delete the fallback text at `RunnerPage.tsx:168` and its copy in `Runners.tsx`. Before a repository has the pool on, no registration is expected: no banner (matches #771's Review wording).

**T-20: "Turn on" pressable while Review reads; first press lost.** UX; UX-54, UX-19, UX-38, UX-29, UX-13, CORE-5.
- Cause: `RepositoryWizard.tsx:795-804` disables the primary while `read < n` (reports filled by `check.tsx:332-344` once `scanned`), but the shared Wizard shows a wait only in `phase==='loading'` (`packages/ui/src/components/Wizard.tsx:213-223, 332`); Review stays `ready-to-review`, so it is a plain disabled native button and the click is silently dropped. Scan state lives in two places (`scanned` in check.tsx, `reports` in the wizard).
- Fix: shared Wizard gets a `reading` prop allowed in ready-to-review: one wait line + Progress, primary locked with `reasonIsWait`. RepositoryWizard passes `reading="Reading the workflow files of X"` from one source (the reports count). Same prop covers the ~5 s "Reading the repositories" at planning (`RepositoryWizard.tsx:654` + :795, said twice, no bar).

**T-21 / T-29: "about 25 s" runs 60-70 s, bar frozen at 67%.** Words + UX; UX-89, UX-29, UX-30, CORE-5.
- Cause: hard-coded string `poolWizard.ts:122-123` (copied from `docs/design-system/next-version/content.md:2662`, web-console spec :193); nothing measures it. Server: `repos/plan.go:462-464` -> `repos/registrations.go:13-20` -> `runners/pool.go:130-206 SyncPoolRegistrations` under global `poolMu` (:134; also taken by the reconcile loop), walking **every** pool runner and all repositories (`migrateToPool`, `enforceSlotLocks`), and per missing registration `runners/service.go:681-750 addRegistration` (token, list, agent add; on Linux `backend/linux/linux.go:206-320` downloads the runner archive every time, `backend/persistent/persistent.go:146-167`, then register + start), one after another. No sub-progress (`s.progress` only at step boundaries). 67% = 4 of 6 equal-weight steps (`planSummary.ts:232-235 pctOf`).
- Fix: server: `SyncPoolRegistrations` takes an optional repository scope and a progress callback; the apply step syncs only the target repository and reports "Registering <runner> for <repo>, 2 of 3". Client: `sync_runners` weighted by its registration count in `pctOf`; show the step detail; replace "about 25 s" with n-of-N + elapsed (no fixed estimate). Runner archive cache: follow-up (owner decision 4).

**T-28: Done "Loading what the repository needs" >10 s.** Bug; UX-30, UX-38, CORE-5.
- Cause: `WhatNow.tsx:52-78` GETs `/needs` per repository, then mounts `RepositoryCheck` (:115-132) whose `check.tsx:278-287` GETs the same `/needs` again (Load line `check.tsx:443`); sequential after "Reading what the jobs need" (`RepositoryWizard.tsx:736-738`). Each `/needs` runs `repos/layers.go:170-191 fillLayers` -> `poollayers/service.go:406-420 readState` = an agent step on every Linux machine, uncached, while machines are busy registering.
- Fix: `NeedsCheck` takes an `initial` prop seeded from WhatNow's single read (no second GET). Server layer-state cache: follow-up after #781 merges (it owns `poollayers/service.go`).

**T-25: "Needs you" 3 times on Done for one fix.** UX; UX-38, UX-86 (next-version, a fact once), CORE-3, CORE-4.
- Cause: Result `RepositoryWizard.tsx:735` (`doneSentence`), WhatNow `WhatNow.tsx:127-131`, Needs part `check.tsx:485-491`, plus status word :715.
- Fix: keep the Result sentence only; delete the WhatNow Message; `NeedsCheck` `quiet` prop hides its open-fix Message when embedded in Done.

**Runners tile counts (T-3).** Bug; UX-86, UX-19.
- Cause: `screens/repositories/PoolGroups.tsx:50-55,85-94` (ready = idle+busy, busy = ready-idle) is self-consistent; the "6 busy" did not reproduce on main (likely older build). The real bug: `poolViewBase` (pool.go:487-517) shows a pool runner as its best registration, so a runner with failed registrations counts ready and "busy" = any one registration busy; failed runners are left out of the tile.
- Fix: server state from `registrationNeed` roll-up (T-19 fix); tile "2 of 4 ready · 2 idle · 0 busy · 2 failed" as a SummaryLine linking to Runners.

**Repositories tile (T-5).** Bug + UX-6, UX-7, CORE-4, CORE-5.
- Cause: `PoolGroups.tsx:58-59,108-121`: denominator `listed.length` (7), not repositories using the pool (3); `canRunJobs` (`needs.tsx:35`) counts only `ready`; change text "3 not ready" names no reason; no `to`.
- Fix: `${canRun} of ${using.length} can run jobs`; change text names the main reason ("1 needs a runner", "2 not scanned yet"); `to` = first repository needing you (`repoPath(...)#needs`).

**/setup/repos 404 (T-1).** Port gap, not a missing redirect.
- Cause: `screens/setup/routes.tsx:13-18` has `setup/pool`, `setup/pool/:owner/:name`, `setup/size`; App.tsx:210 -> NotFound. UX-74 says old addresses go with no redirects (`oldPaths.test.ts` enforces it). Owner decision 04 Dec: prototype addresses (`/setup/repos`, `/setup/repos/<owner>/<repo>`, `/setup/repos/add`, `/setup/sizes`) per `scripts/design/parity/presets.ts` and `port-common.md:21`.
- Fix: rename the routes (no redirect). ~72 files name `/setup/pool` or `/setup/size`: touches every task's files, so it is **not** in this round (owner decision 1).

**Repeated "Needs you" blocks**: T-25 above. **Runner delete (T-16)**, **words T-12/T-13**: below.

### Other issues

| ID | Root cause | Class | Fix | Task |
|---|---|---|---|---|
| T-2 Pool setup "Loading repositories" 2-3 s, empty page | `screens/repositories/Repositories.tsx:477-493` wraps the whole body incl. health tiles in `<Load what="repositories">` (`common.tsx:41`); `allRepositories` pages through GitHub (`plans.ts:10-29`) | UX-6, UX-29, components "tile keeps label, value says Loading", CORE-7 | draw `PoolHealth` outside the Load; Repositories tile `loading`; panes loading until the list is in | CRSP641 |
| T-4 Label -> Runner map "none" | `Repositories.tsx:547` reads legacy `r.policy.labels` (empty by default, `repos/types.go:110`); `carriedBy` (:540-543) case-sensitive, no implied os/arch | bug | build labels from the repository's `variables` (`CRSP_RUNS_ON_*` JSON), drop `self-hosted`, compare case-insensitively incl. runner os/arch | CRSP641 |
| T-6 43 job names, "+40" wall | `check.tsx:393` `CappedList` (`packages/ui/src/components/Table.tsx:148-165`): "+N" is plain text, all names in one visually-hidden span | UX-72(3), CORE-3, CORE-4 | `CappedList` real fold ("+41 more" button, `aria-expanded`, BulletList); check.tsx groups jobs by workflow ("ci.yml: 30 jobs"); component change to next-version components.md first | CRSP641 |
| T-7 Add runners Review hides labels | `screens/runners/AddRunners.tsx:82-100,249-254` fills labels from `CRSP_RUNS_ON_*`; Review body :518-536 never shows them | UX-30, CORE-4 | Review line "Labels: crsp-home, linux, self-hosted, x64"; step 1 help "From CRSP_RUNS_ON_LINUX of owner/repo" | follow-up after CRSP635 + #784 (both own AddRunners.tsx) |
| T-12 "Remove a failed runner with Remove" | `screens/runners/Runners.tsx:135-137` `failedWords` (content.md:838); row action "Remove" :380-390, bulk "Delete N runners" :603 | words: content Action vocabulary (Delete = gone for good), "same word for the same thing", CORE-1 | "{n} runners failed. The State column says why. Tick one and press Delete, then add runners again."; row action "Delete"; content.md:838, :604 + CHANGES | CRSP639 |
| T-13 "could not be set up again" hides reason | `runners/reregister.go:33` prefix + raw `err.Error()` + "(crsp v…)" (`failReregister` :363-368); pool row shows best registration's reason (pool.go:507-517) | words + bug; CORE-3, CORE-5 | "The registration for owner/repo failed: <plain reason>"; release tag to audit only; worst registration's reason shown (T-19 fix). Pool-volume wording stays CRSP635 | CRSP639 |
| T-16 Delete: no busy state, row stays ~20 s | delete sets Draining (pool.go:291-307) but `poolViewBase` starts from Idle and never reads the parent state (pool.go:487), so Draining never reaches the list and the `leaving` poll (`Runners.tsx:152-161`) never starts; `del` (:177-197) gives no row busy state; a failed registration removal silently returns to Idle (pool.go:305) | bug; UX-13, UX-19, UX-29 | `poolViewBase` shows Draining/Removing with "removing its registrations (2 of 3)"; row status "deleting"; a failed removal says so. Live event drop of the row: verify with a test on `runner.state` delete (`live/store.ts:63`) | CRSP639 |
| T-18 Cancel/Save with nothing edited | `RunnerPage.tsx:278-288` `EditBar`, disabled "Nothing has changed yet." | not a bug: UX-71 (bar always shown) | none now; option: save-at-once checkbox, no bar (owner decision 3) | none |

## 2. Tasks (disjoint files, one Sonnet agent each, medium effort)

Shared docs files every task touches only in its own section: `docs/design-system/next-version/content.md` + `CHANGES.md` (one new section/entry per task, never edit another task's lines; orchestrator resolves at the join), feature spec change notes via `docs_fold.py note`.

### CRSP638: needs matcher tells the truth (T-22, T-26, T-23, ci-fallback)

```delivery
task: CRSP638 matcher ignores failed pool registrations; old pool labels and hosted-in-expression jobs get Switch; literal capability labels get Add runner; plain kvm words
branch: CRSP638-needs-truth off origin/main AFTER #771 and #781 merge (both edit needs/match.go); draft PR into main
eta: setup 10 + code 45 (needs_pool.go, match.go, scan.go, routing/patch.go + service.go) + tests 30 + checks 20 = ~1 h 45 min from start
```

- Files: `apps/controller/cmd/crsp/needs_pool.go`, `apps/controller/internal/needs/match.go`, `needs/scan.go`, `apps/controller/internal/routing/patch.go`, `routing/service.go`; tests `cmd/crsp/needs_pool_test.go`, `needs/needs_test.go`, `routing/patch_test.go`, `routing/patch_switch_offer_test.go`, `repos/needs_ason_test.go` (correct #771's literal pool-main expectation, reason in PR body); `docs/features/<repositories feature>` change note; content.md section "Repository check words".
- Unit: `TestNeedsPoolFailedRegistrationIsNotReady` (win-1 failed registration for repo -> need not Ready, fix Add/repair), `TestNeedsPoolRollupWhenNoRegistrationForRepo`, `TestOldPoolLabelFromVariableOffersSwitch` (CI_RUNS_ON = [self-hosted, linux, pool-main] -> change_workflow), `TestSwitchPatchRoutesOldPoolLabelJob`, `TestLiteralKvmOffersAddRunnerWithLabel`, `TestNoOSWordsNameTheSystems`, `TestScanAndOrLiteralsGivesOneNeedEach`. `go test -race ./apps/controller/cmd/crsp/... ./apps/controller/internal/needs/... ./apps/controller/internal/routing/... ./apps/controller/internal/repos/...`.
- e2e (text in PR body, per agent-common): extend `e2e/tests/web-console/repo-check-fix.spec.ts` with "a failed pool runner never serves a need" and "an old pool label offers Switch to crsp runners". Existing specs unchanged.

### CRSP639: one truth for pool runner state (T-19, T-17 table, T-13, T-16, T-12, T-3 server, T-21 server)

```delivery
task: CRSP639 pool runner state from its registrations (page, table, Register again agree); delete shows progress; plain failure words; apply syncs one repository with live progress
branch: CRSP639-pool-runner-truth off origin/main AFTER CRSP635 merges (it edits runners/pool.go:95); draft PR into main
eta: setup 10 + code 75 (pool.go, reregister.go, factcache.go, view.go, registrations.go, plan.go sync step, Runners.tsx, RunnerPage.tsx) + tests 35 + checks 20 = ~2 h 20 min from start
```

- Files: `apps/controller/internal/runners/pool.go`, `runners/view.go`, `runners/reregister.go`, `runners/factcache.go`, `apps/controller/internal/repos/registrations.go`, `repos/plan.go` (sync step only: scope + progress detail); console `screens/runners/Runners.tsx`, `screens/runners/RunnerPage.tsx`; tests `runners/reregister_test.go`, `runners/pool_test.go`, `runners/view_test.go`, `runners/remove_test.go`, `repos/enable_test.go`, `screens/runners/Runners.test.tsx`; `docs/features/runners` change note; content.md section "Registration lost words" + :838/:604 words.
- Optional API `registrations[]` on the runner view: only if the page needs it; OpenAPI + regenerate, never hand-edit gen files. If added, CRSP641 does not touch `openapi.yaml`.
- Unit: `TestRegistrationNeedListedFailedIsSetUp`, `TestPoolViewWorstRegistrationWinsOverIdle` (reason names owner/repo), `TestReregisterFailedListedRegistrationSetsUpAgain` (no "nothing to register again" dead end), `TestNoBannerBeforePoolOn`, `TestPoolViewShowsDraining`, `TestFailedRegistrationRemovalIsReported`, `TestSyncPoolRegistrationsScopedToRepository`, `TestSyncReportsPerRegistrationProgress`; vitest "failed words say Delete", "deleting row shows busy and leaves on the live event", "runner page has no made-up GitHub banner". `go test -race ./apps/controller/internal/runners/... ./apps/controller/internal/repos/...`; `pnpm --filter controller-console test -- Runners`.
- e2e (PR body): extend `ux-runners-table.spec.ts` ("a failed registration shows on the row and the page with the same reason"; "Delete shows deleting until the row goes"). Existing specs unchanged.

### CRSP640: Switch PR asks for the workflows permission before the press (T-24)

```delivery
task: CRSP640 Switch to crsp runners checks workflows/contents/pull-requests write first, offers the grant, names the permission; Doctor warns
branch: CRSP640-switch-pr-grant off origin/CRSP605-integration (the grant flow is only there, not on main) AFTER #774 merges into it; draft PR into CRSP605-integration
eta: setup 10 + code 45 (optional_permissions.go, runsonpr.go, handlers_repos.go, handlers_auth.go, openapi + regen, githubapp.go, RunsOnPr.tsx) + tests 30 + checks 20 = ~1 h 45 min from start
```

- Files: `apps/controller/internal/github/optional_permissions.go`, `repos/runsonpr.go`, `api/handlers_repos.go`, `api/handlers_auth.go` (403 text only), `packages/contract/openapi.yaml` + regenerated `api/gen/api.gen.go`, `api/client/client.gen.go`, `packages/contract/ts/generated/schema.d.ts`, `internal/doctor/checks/githubapp.go`; console `screens/repositories/RunsOnPr.tsx`; tests `github/client_test.go` or new `optional_permissions_test.go`, `repos/runsonpr_test.go`, `doctor/checks/checks_test.go`, `screens/repositories/RunsOnPr.test.tsx`; content.md section "Switch to crsp runners".
- Unit: `TestRunsOnPRNeedsWorkflowsWrite` (409 needs_permission names workflows), `TestGrantReadyWithWorkflowsWrite`, `TestDoctorWarnsSwitchWithoutWorkflowsWrite`; vitest "Open the pull request is off with its reason and the grant guide when workflows write is missing", "after the grant it opens the pull request". Never print token or installation detail.
- e2e (PR body): extend `flows-repos.spec.ts` or new `switch-pr-grant.spec.ts` against the fake GitHub (install without workflows -> grant guide shown, button off).

### CRSP641: turn-on wizard and Pool setup say what really happened (T-27, T-20, T-21 client, T-25, T-28 client, T-2, T-4, T-5, T-3 tile, T-6)

```delivery
task: CRSP641 Done never claims the pool serves jobs it does not; Review locks Turn on while reading; honest Apply progress; one Needs-you; Done needs come with the result; Pool setup tiles and label map fixed; job list folds
branch: CRSP641-turn-on-truth off origin/main AFTER #771 and #781 merge (they edit RepositoryWizard.tsx, check.tsx, needs.tsx); draft PR into main
eta: setup 10 + code 90 (Wizard.tsx, Table.tsx, RepositoryWizard.tsx, poolWizard.ts, planSummary.ts, WhatNow.tsx, check.tsx, Repositories.tsx, PoolGroups.tsx) + tests 40 + checks 25 = ~2 h 45 min from start
```

- Files: `packages/ui/src/components/Wizard.tsx`, `packages/ui/src/components/Table.tsx`; console `screens/repositories/RepositoryWizard.tsx`, `poolWizard.ts`, `planSummary.ts`, `WhatNow.tsx`, `check.tsx`, `Repositories.tsx`, `PoolGroups.tsx`; tests `packages/ui/src/components/Wizard.test.tsx`, `TableExpand.test.tsx`, `RepositoryWizard.test.tsx`, `doneFix.test.tsx`, `planSummary.test.ts`, `needsStep.test.tsx`, `check.test.tsx`, `Repositories.radar.test.tsx`, `Repositories.test.tsx`, `needs.test.tsx`; docs: next-version `components.md` (Wizard reading state, CappedList fold) + content.md section "Turn on the pool" + CHANGES; `docs/features/web-console` change note; `scripts/design/wizard-behaviour.test.ts` must stay green.
- Depends on CRSP639 for the per-step progress detail (it reads the step detail if present; works without it: n-of-N + elapsed).
- Unit: Wizard "reading locks the primary with a wait reason and Progress"; RepositoryWizard "a slow scan keeps Turn on locked and the press is not lost"; poolWizard "hosted-only Done is needs-you: 0 of N jobs use the pool, offers Switch"; planSummary "Labels match only when a need is served by the pool", "sync_runners weighted, no fixed 25 s"; doneFix "one Needs-you on Done"; WhatNow/check "Done does not GET needs twice"; Repositories "health tiles draw before the repository list", "label map reads CRSP_RUNS_ON_*"; PoolGroups "can run jobs of the repositories using the pool, reason and link", "failed runners shown in Runners tile"; TableExpand "CappedList folds with aria-expanded".
- e2e (PR body): extend `flows-repos.spec.ts` ("Turn on a repository whose jobs all name GitHub's runners: Done says 0 of 3 use the pool and offers Switch"; "Turn on stays locked while Review reads"), `repositories-panes.spec.ts` (tiles before list). Do not weaken "Done with what was really done" or `exports-stop.spec.ts`; the wizard states (first run, running, paused, stopped, failed, done, done after reload) are re-rendered per the AGENTS.md checklist.

### Not in this round (follow-ups)
- T-1 route rename to prototype addresses (~72 files; own task after this round merges).
- T-7 Add runners Review labels (after CRSP635 + #784, both own `AddRunners.tsx`).
- T-28 server layer-state cache (after #781, owns `poollayers/service.go`).
- T-21 runner archive cache per version on each machine (`backend/persistent`, `backend/linux`).
- T-18 (owner decision 3).

### Order
#771, #781 merge -> CRSP638 and CRSP641 start in parallel. CRSP635 merges -> CRSP639. #774 merges into CRSP605-integration -> CRSP640. File sets are disjoint except the per-task sections of content.md/CHANGES.md.

## 3. Owner decisions

1. T-1: rename console routes to the prototype addresses (`/setup/repos`, `/setup/repos/<owner>/<repo>`, `/setup/repos/add`, `/setup/sizes`) as its own task after this round (proposed), or a stopgap redirect `/setup/repos/*` -> `/setup/pool/*` now (breaks UX-74 "no redirects")?
2. CRSP640 base: the brief says off origin/main, but the grant flow (`optional_permissions.go`, `requireOptional`, grant 409) exists only on CRSP605-integration. Plan uses CRSP605-integration after #774. OK, or wait until CRSP605-integration reaches main?
3. T-18: keep the always-shown Cancel/Save bar (UX-71, today) or make "Keep downloaded dependencies" save at once and drop the bar?
4. T-21: cache the runner archive per version on each machine (cuts most of the 60-70 s, new disk use per machine) as a follow-up task?
5. CRSP638 corrects one assert in #771's `needs_ason_test.go` (literal `[self-hosted, pool-main]` -> change_workflow is wrong: the Switch PR cannot change a literal). Fine to correct after #771 merges, or should #771 change it before merge?
