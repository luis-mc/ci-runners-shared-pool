# CRSP742 brief: finish RELEASE-129 (CRSP738 + Help port), owner decisions D368-D371

Branch `CRSP742-r129-finish`, task CRSP742. Rides RELEASE-129 (CRSP724).

## Step zero (~10 min)
`git fetch origin CRSP590-work-notes CRSP738-r129-e2e CRSP740-help-port CRSP724-integration && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24 via ~/env.sh style, hooksPath, pnpm install, gitleaks into ~/bin, golangci-lint go1.27.4, ~/bin first on PATH). `git checkout -b CRSP742-r129-finish origin/CRSP738-r129-e2e`, `git merge origin/CRSP740-help-port` (Help port + CRSP741 D359/D360). Push the branch, open a draft PR to `CRSP724-integration` with `docs/work/CRSP742/report.md` as a start note; push after every step.

Read first: `docs/work/CRSP738/report.md` (on CRSP738 branch) and `docs/work/CRSP741/report.md` (on CRSP740 branch).

## Specs (do NOT commit *.spec.* files; the push gate refuses them without a local passing record)
Build ONE combined patch of spec changes at `docs/work/CRSP742/specs.patch`:
1. `git show origin/CRSP590-work-notes:docs/work/CRSP737/r129-local.patch > /tmp/r129.patch`; apply only its second commit (37 specs on new routes) with `git am` in a scratch worktree, as CRSP738 did (its commit 1 is already in).
2. `docs/work/CRSP741/specs.patch` (Help specs).
3. Your own spec edits for the decisions below.
Work in the working tree with the specs applied, run them, then save `git diff -- '*.spec.*' > docs/work/CRSP742/specs.patch`, commit only the patch file and code. The orchestrator applies the patch and runs the full gate on the PC.

## Owner decisions (07 Dec)
- D368 Run and job pages: keep today's pages; update every unit and e2e test to them (JobPage.test, RunPage.test, jobs-doctor, ux-run-page, old words "Failed at step 2 of 2", "Stop the run", Jobs pane on run page). Old addresses /jobs/done, /jobs/live, /jobs/insights are REMOVED, no redirects ("no one is using CRSP except me"): delete redirects.test cases for them; also finish moving the 36 files that link old addresses (unmounted ones: delete if unused) and turn `oldPaths.test.ts` back on (remove its it.skip).
- D369 Pool > Runners toolbar at 1300 px: fold extra filters. State, Machine, System stay; Isolation, Kind, Size go behind "More filters · n" in the ONE shared FilterBar part, so the toolbar is one row (UX-11). Same part for every list with more than 3 filters.
- D370 Keyboard: ArrowDown from a list's search goes straight to the first row, skipping drop-downs (Navigation.tsx); Tab still reaches every filter. keyboard.spec line 60 passes.
- D371 perf.spec line 97: watch the CRSP overview's running-jobs count (live-driven) instead of the old Queued count.
- Same direction for the rest CRSP738 left red (keep the new pages, tests follow them): Runners stat tiles (ux-runners-table), "add a repository" wizard (repositories-panes), MachineRunners table, ux-pool-size gap (fix the layout or the check so it measures visible neighbours; a check fix needs a test of the check), jobs-doctor History search: autofocus it as components.md line 757 says.
- `/setup/pool` (and any list with tick boxes): Select all N + Clear (UX-12), as CRSP738 did for Machines.
- bundle-size: D359 (400 KB) from CRSP741 covers it; confirm green after the merge.

## Rules
Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never skip/quarantine/rename specs, never add to a known list. No AI attribution. Shared parts only; new words in content.md; component/rule changes in next-version + CHANGES; change note on web-console. Never name third-party runner services.

## Checks before READY
`pnpm -r typecheck`, `pnpm -r lint`, controller-console unit (0 failed), packages/ui unit, Go unit for what you touch, docs_check. e2e: run the slices you touched with specs applied (ux-routes, keyboard, design-layout, jobs-doctor, ux-run-page, ux-runners-table, repositories-panes, ux-pool-size, perf, help) and list results; sandbox-only failures (playwright download, chromium version) say so. Final message first line READY or NOT READY, then head sha, PR number, specs.patch size and the e2e slice results.
