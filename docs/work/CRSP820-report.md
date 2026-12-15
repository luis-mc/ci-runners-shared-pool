# CRSP820 report: runner model spec (RES24 P1)

Branch `CRSP820-runner-model-spec` from `origin/main`. Docs only: `docs/features/*/spec.md`, their `changes/CRSP820.md`, `docs/design-system/next-version`, generated docs rebuilt with the pinned tools.
Input: RES24 plan sections 1-3, RES23 report (Q13, F3), owner decisions D87-D111, D646-D661, D678-D680. Every new or changed requirement says "Specified by CRSP820, not built yet." No migration (D100).

## Steps
- [x] Branch, tools, report
- [x] runners, scheduling, machines, github-integration, web-console, caches, doctor
- [x] design-system next-version (UX-123 to UX-125, component 151, content, CHANGES C-CRSP820-1 to -5, visuals applied)
- [x] change notes (7, `docs_fold.py note --task CRSP820 --change minor`), `docs_index.py build`, `docs_check.py --strict`: 0 errors, 0 warnings; `design-system-follow` and `design-system-freeze` tests pass
- [ ] merge origin/main, branch gate, push, draft PR

## IDs per spec
- **runners:** renumbered R5.218 (runner-fit, CRSP812) to **R5.219** (D107; the removal job keeps R5.218; web-console Add runners citation moved). Changed R5.1 (no Type, kept runners only, Linux line, D678/D679), R5.71 (3 sizes), R5.88 (kept runners; kept Linux serves every pool repository, D102), R5.92 (no ceiling), R5.93, R5.98, R5.125 (room check without percent, too_large), R5.131 (min_idle, D110), R5.151 (Fresh container / Kept runner), R5.219 (kept runners only). Removed R5.139. New R5.220 (kind per system), R5.221 (Keep caches between jobs), R5.222 (container at the job's size), R5.223 (recycle 100 jobs / 7 days per machine, 0 off, D105).
- **scheduling:** changed R5.1, R5.2 (CI budget, percent removed, D103), R5.9, R5.111 (fair share default), R5.49 (best fit, warm image, least recent, D104), R5.66 (min_idle 1 per system per machine for VM, D110), R5.67, R5.67a, R5.73, R5.89, R5.90, R5.95; R6.8 table and screen states. Removed R5.4, R5.22, R5.45, R5.76, R5.77, R5.78 (D103). New R5.112 (weight 1-10, D109), R5.113 (CPU 1.5x when measured), R5.114 (too_large), R5.115 (one wait reason per job, ten codes, D108).
- **machines:** changed R5.3a (LOOK376), R5.12, R5.22 (CI budget rows, recycle, warm; percent rows gone), R5.22a (no pool default budget), R5.50 (Memory filter), R5.58, R5.71; section 4 machine page row (tabs). New R5.96 (container question), R5.97 (line per system), R5.98 (machine page tabs, D680).
- **github-integration:** changed R5.42, R5.43, R5.47, R5.60 (`keep_linux_runner` replaces `runner_kinds`), R5.90, R5.120 (needs, first of the two R5.120). New R5.129 (pool-on Review proposals, one Apply), R5.130 (`hosted_sizes`).
- **web-console:** changed R5.17, R5.18, R5.22, R5.23, R5.27, R5.173, R5.195, R5.196; R5.194 cites github-integration R5.120 (was the missing R5.131); section 4: Setup tabs Pool first (LOOK374), Machines filter Memory, Add runners, sizes, Budgets, glossary. Removed R5.101, R5.102. New R5.201 (machine page five tabs, D680), R5.202 (Keep caches + weight), R5.203 (too large), R5.204 (Review proposals), R5.205 (wait reason shown, D108), R5.206 (Add runners, no Linux dead end, D678/D679).
- **caches:** changed R5.56, R6.8; note on R5.43 (D106 measurement after ship).
- **doctor:** changed R5.9, R5.39, R5.47 (`repo.container_capacity`), R5.60; catalogue rows. Removed R5.62 (`machine.load.budget`). New R5.72 (`job.too_large`).

## Design system (next-version)
- ux-rules: UX-123, UX-124, UX-125 (guard none yet; Proof lines in web-console and machines point at the follow guard).
- components: new 151 Proposal row (proposed; the Needs part had no component).
- content: new section Runner model words; Runner kind words and Budget and slot words marked retired in the code release.
- CHANGES: C-CRSP820-1 to C-CRSP820-5.

## Left for the code tasks (not docs)
- R5.218 to R5.219 citations in code: `areas_wiring.go`, `handlers_runner_fit.go`, `openapi.yaml`, `fitWords.ts`, `AddRunners.fit.test.tsx` (plan P2); R5.131 citation in `needs.tsx` (P10).
- Retired words (Load budget, Persistent/Ephemeral kind words, Runner kind values) are not added to the retired-words guard now: the console still draws them; the code release adds them.

## Open questions (each with the answer this branch uses)
1. **D102, which jobs reach a kept Linux runner.** Written: the kept Linux runners belong to their machines and are registered for every pool repository (R5.88); a repository with Keep caches off keeps `ephemeral` in its Linux labels, so its jobs still get a fresh container (D87); a public repository never reaches a kept runner (D96). Recommended: keep this. Alternative: let every private repository's Linux jobs use a free kept runner, which weakens D87.
2. **D103 removes more than the plan's 32 test changes (D101).** Removing the percent budget also removes scheduling R5.4, R5.22, R5.45, R5.76 to R5.78 and doctor R5.62, and the gate no longer holds a job when the load is not measured. Their tests (`TestRepoCanLowerNeverRaise`, `TestRepositoryBudgetLowersNeverRaises`, `TestUnmeasurableLoadHolds` and the hook fallbacks, `TestOverNamesTheNumbers`, `TestOverBudgetHoldsNewStartWhileAJobRuns`, `TestLoadBudgetWarnsWhileJobsRun`, `TestLoadWatchRaisesAndClearsWithoutFlapping`, `TestOverBudgetIsStrictAndIgnoresUnknown`) are marked "removed (CRSP820, D103)". Recommended: approve these removals as part of D103.
3. **Recommendation without the 85 % / 60 % shares (D103).** Written: recommended GB = total RAM − the PC's p95 own use − 1 GiB; CPUs = cores − the PC's p95 CPU use, rounded down; both at least the floor (2 CPUs, 4 GB). Recommended: keep.
4. **Wait-reason list (D108).** Ten codes in order: `repository_off`, `no_machine`, `public_not_kept`, `too_large`, `machine_offline`, `machine_paused`, `no_runner`, `budget_used`, `no_room`, `warming` (from RES23 Q13 plus the plan and D96/D110). Shown in the Jobs queue (Waiting column), the job page, the run page job rows and the repository page Overview. Recommended: keep.
