# LOOK480 report: join RELEASE-178 (LOOK468, LOOK470, LOOK475, LOOK476)

Branch `LOOK470-integration`, pushed with hooks on. Head `b8dcdbff0c5f51dcae1a70d51702ccb3493ef4dc`, base origin/main 2f75e5757 (RELEASE-177, v0.1.110). No PR opened, nothing merged.

Merge order (all `--no-ff`): LOOK468-port, LOOK470-port, LOOK475-jobs-model, LOOK476-wsl-cap.

## Conflicts and how each was resolved

**LOOK468-port:** clean.

**LOOK470-port** (carries the pre-squash RELEASE-177 branch, whose tree is identical to main, plus an older copy of LOOK468):
- `crsp/common/paths.ts`, `MachineAdvanced`, `MachineIssues`, `MachinePage`, `MachinePage.test`, `MachineShare`, `machineBudget`, `machineTabWords`, `Machines.test`, `e2e/.../pool-machines.spec.ts`: LOOK468 did not touch them, so main's side equalled the old base. Took the branch version.
- `runnermodel/words.ts`, `RunnerProposal.test.tsx`: took the branch (LOOK470 rewrote them; the only newer LOOK468 change was `shareLabel` and the `?tab=runners` route, which the branch already has).
- `content.md`: kept main's LOOK468 "Runner proposal words" section, took the branch's rows (two sliders, Components tab, Advanced without CPUs/Memory) and its "Runner words, LOOK463" and "Components tab" sections; dropped the branch's older duplicate of the proposal section.
- `CHANGES.md`: kept both sides, ids unique. `docs/features/machines/spec.md`: took the branch's machine-page row (main side was the old text).
- Generated docs: `--ours`, rebuilt with the repo's pinned docs tool.

**LOOK475-jobs-model** (stacked on the pre-177 base, so it still has the old share slider, jobs line and old kind words):
- Judgment, D824 (two share sliders) vs LOOK475 (share saves the jobs at once, jobs line under the slider): both kept. Two sliders stay (D824). Each slider also saves `job_limits` worked out with `limitsFor` from the new CPUs and memory, and Undo puts the controller's old limits back (LOOK475). The jobs line under the slider is gone, because D824 says the jobs at once are said on the Runners tab only. The Overview panes In use now and Jobs stay.
- `MachineAdvanced`: kept the LOOK470 version (no CPUs and Memory rows, D824); dropped the LOOK475 `model` prop, which only those rows used. `systemsOf` put back in `machineBudget.ts` (the merge had dropped it).
- `MachinePage` header comment merged. `authz.go`: kept the proposal operations and added `getMachineJobsModel`. `words.ts`: kept the LOOK470 words; the LOOK475 slider-line words are removed. `CHANGES.md`: both, with the C-LOOK475-1 text trimmed to the panes. `content.md`: removed the "Settings, jobs line under the slider" row and updated the Jobs pane words to the RELEASE-177 words.
- `packages/contract/openapi.yaml`: the textual merge duplicated the `/machines/{id}/desktop` path; removed the second copy. `task codegen` was then run (Go and TS types regenerated, not hand-edited).

**LOOK476-wsl-cap:**
- `MachineShare`: LOOK470/475 sliders plus the WSL line below them (also shown when the machine has not reported its CPUs and memory). The 2 s re-read timer keeps the latest `onChanged` in a ref; the page hands a new one every render and the timer was being reset.
- `words.ts`: kept the LOOK470 words and added the LOOK476 WSL words (pending, restarted, applied, restarting, failed). `content.md` WSL row: took the longer LOOK476 row. `CHANGES.md`: both (C354).
- `agent.pb.go`: `--ours`, then `go tool buf generate`.
- Generated docs: rebuilt with the repo's pinned docs tool. The first rebuild used another copy of the docs tool and the pre-push hook refused it as stale, so I rebuilt with `.dev-standards-tools` and ran the gate again.

## Tests touched by the join (D693)
- `MachinePage.test.tsx` (D824 sliders), `Machines.test.tsx` (slider save): the slider PATCH now also carries `job_limits` (`{ linux: 2 }`). Old -> new: `{ budget_cpu_pct: 50 }` -> `{ budget_cpu_pct: 50, job_limits: { linux: 2 } }`; the same for the memory slider. Decision: LOOK475 (D718, D721) with D824.
- `MachineJobsPanes.test.tsx`: three tests of the jobs line under the single slider deleted, removed by D824 (takes the jobs line from the model; same rule while the handle moves; loading and could-not-load of the line). Replaced by "does not say the jobs at once under the sliders, and links to the Runners tab". The save and Undo test now uses the CPUs slider (`budget_cpu_pct: 75`, `job_limits: { linux: 2 }`). The "no size reported" test now expects no slider and no PATCH. Pane word tests follow the RELEASE-177 kind words (D748, D757): "Linux jobs: a container for each job", "Windows jobs: cleaned between jobs", "Largest job up to".
- `MachineShareWsl.test.tsx`: finds the slider "CPUs for jobs" (was "Share of this PC for CI", D824); its machine now reports 8 CPUs and 16 GB.
- test-cost lint warns (not blocks) on tests removed by LOOK470 (GetReady x2, MachinePage "six tabs" and "saves the share on release", Machines "saves the share at once"): all removed by D824/D825; the PR body should list them as "deleted, removed by D824/D825" or "old -> new".

## Checks
- `pnpm typecheck` clean (one join fix: `api.ts` lost its `SizeName`/`System` import). `eslint` clean. `go build ./...`, `go test ./apps/...` ok, golangci-lint 0 issues. Vitest 197 files, 2090 tests pass. `docs_check --strict` 0 errors, 0 warnings.
- Gate on the joined head: `timeout 5400 python3 scripts/delivery/branch_gate.py --base-ref origin/main --no-publish --timeout-minutes 80` **PASS** (every step; go test 5724 passed; e2e full suite PASS). Run twice: first on cd86278b3, then on b8dcdbff0 after the pinned docs rebuild.
- Push `git push -u origin LOOK470-integration`, hooks on, no `--no-verify`, no force. `.gitleaksignore` untouched.

Status: READY (joined head b8dcdbff0c5f51dcae1a70d51702ccb3493ef4dc, gate PASS)
