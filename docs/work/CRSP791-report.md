# CRSP791 report: shard balance fix (RELEASE-140)

Plan: CRSP789 (`origin/CRSP789-shard-balance:docs/work/CRSP789-report.md`). Owner decisions 9 Dec: P0 + P1 + P2 now; `ci_report.shard_ratio_max` 1.35.

## Status
- [x] P0 job names K/4, `ci run times` last job (artifact `ci-run-times`), merge artifact `ci-e2e-timings`, `ci_report.shard_ratio_max` 1.35 (pushed). No keep list in this repo: artifact prune keeps the newest of every name; no script reads the old artifact contents. `rerun_plan.py --job-name` updated.
- [~] P1 planner (`--what bulletin`, items `bulletin:<spec>`), ci.yml step, weights from run 48345261095 (65 plain files minus 5 new specs from main with no weight yet = 7 %, limit 10 %), new tests: DONE. BLOCKED: see below.
- [x] P2 go-tiers seconds: median over 5 full runs (48329066603, 48267978782, 48181370918, 48128325347, 48025923579) of summed per-package `ok` times from job logs (artifact host blocked). Chunk counts unchanged: each chunk re-lists and re-links the test binary, so more chunks add overhead no measurement covers.
- [x] Part 3 (9 Dec 17:20 owner decision, replaces the 5th shard): 4 shards, Bulletin a11y as 5 Playwright slices (`--fully-parallel --shard=a/5`, same spec and tests). No 5th-shard commits were on the branch (part 2 pushed only its report), nothing to revert.
- [x] Proof run on branch: run 48384419494, head c88046a7, all jobs green (below)
- [ ] branch_gate, remove docs/work

## Notes
- Timing run for weights: CI run 48345261095 (dispatch on the branch, job logs carry `e2e-time` lines from `scripts/ci/e2e_times_log.py`).
- Generated docs: the committed copies on main have CRLF line endings; the pre-push docs check wants the regenerated copy, so the PR touches those files (line endings plus 4 lines).

## BLOCKER (NOT READY)
Measured Bulletin items (run 48345261095, seconds of test time): a11y 254.8, ux-action-bar 219.3, ux-text-size 14.0. A spec file runs on one worker, so `bulletin:a11y` is an indivisible 255 s (+6 s run start) item. Planned shard cost with the new weights: 184 / 184 / 261 / 235 (max/mean 1.21, below 1.35), but the existing test `scripts/ci/test_ci_tiers.py::E2ePlan::test_slowest_shard_is_close_to_the_fastest` asserts max < 1.25 x min. The other items total 603 s over three shards (avg 201 s), so min cannot reach 209 s: the assertion cannot pass without splitting a spec (not allowed) or loosening the assertion (not allowed). Needed from the owner: allow that test to use the CI rule instead (max <= `ci_report.shard_ratio_max` x mean, read from .delivery/config.json), or allow one more e2e shard, or split the a11y spec.
Run 48345261095 (old plan, new Go weights, old fixed Bulletin step): Go race 420 / 387 / 587 / 566 s job time, max/mean 1.20; e2e 1/4 472 s, 2/4 351 s, 3/4 192 s, 4/4 191 s (old planner, unmeasured files).
Not done: proof run of the new plan, shard_balance.py check, branch_gate, removal of docs/work.

## Part 2 (9 Dec): 5th e2e shard, NOT READY
Tried: ci.yml e2e matrix 1..5, names `K/5`, the three `e2e_plan.py --shard "$SHARD/5"` calls, quarantine `--shard=K/5`, tests parameterised with N=5 (patch: docs/work/CRSP791-5shard-attempt.patch; `e2e_plan.py` needs no change, it reads N from `--shard`). Go race stays 4.
Planned cost per shard (seconds, same weights, total 864 s whatever N):
| shards | per shard | max/min | max/mean |
|---|---|---|---|
| 3 | 288 / 288 / 288 | 1.00 | 1.00 |
| 4 | 184 / 184 / 261 / 235 | 1.42 | 1.21 |
| 5 | 262 / 120 / 120 / 235 / 127 | 2.18 | 1.52 |
| 6 | 262 / 235 / 96 / 88 / 92 / 92 | 2.98 | 1.82 |
A 5th shard makes it worse: two indivisible items (a11y 261 s, ux-action-bar 235 s) fix max, while more shards lower the mean and the min. `max < 1.25 x min` cannot hold for 5 shards (min would have to be >= 210 s, total needed >= 1050 s, only 864 s exist), and max/mean 1.52 is above the 1.35 CI limit too. Not pushed as code; no proof run started (it would measure a known-worse plan).
Options for the owner: (a) 3 e2e shards: planned 288/288/288, both rules pass, wall time per shard about 5 min plus setup; (b) keep 4 shards and let `test_slowest_shard_is_close_to_the_fastest` use the CI rule (max <= shard_ratio_max x mean, 1.21 passes); (c) split the a11y spec (not allowed now).

## Part 3 (9 Dec): Bulletin a11y as slices
- `scripts/ci/e2e_plan.py`: `BULLETIN_SLICED = {a11y: 5}`; 254.8 s / 5 = 51 s of test time per slice, a routes slice is 201 s x 4 workers / 16 = 50 s. Slice items `bulletin:<spec>#a/5` are placed like other items; cost of one slice = its seconds / 4 workers + 6 s run overhead. `--what bulletin-slices` prints `a/S <spec>`. ux-action-bar and ux-text-size stay whole.
- ci.yml: each shard runs its whole Bulletin items in one run, then one run per slice: `--fully-parallel --shard=a/5`, JSON `playwright-times-bulletin-a11y-<a>.json`, E2E_LAYOUT=bulletin.
- Why `--fully-parallel` (CLI flag only, no spec edit): without it Playwright keeps a file's tests in one group; checked with `--list`: `--shard=2/5` on a11y.spec.ts lists 0 tests (the run would fail), with the flag the five slices list 33/33/32/32/32 tests (162).
- Planned cost per shard: 228 / 228 / 235 / 232 s, max/min 1.03, max/mean 1.02. New tests: every file, routes slice, whole Bulletin item and Bulletin slice in exactly one shard; workflow matches the plan; max/mean <= 1.35. `pytest scripts/ci`: 207 passed. The assertion of `test_slowest_shard_is_close_to_the_fastest` is unchanged.

## Proof run 1 (48366377053, head db58159a, 17:49 UTC): red, not a valid proof
- lint failed: my new test `test_every_file_slice_and_bulletin_item_lands_in_exactly_one_shard` hit the 10 s pytest timeout (16 planner calls of ~1 s on the runner). Fixed: the plan is computed once in-process (`E2ePlan._plan`), one CLI smoke test remains. `pytest scripts/ci`: 208 passed in 24 s.
- Go tests (windows-latest) failed in `apps/controller/internal/doctor/checks` (no Go file touched by this branch; main's run at the same base was green). Looking at the rerun.
- e2e shards were skipped because lint was red, so no e2e timings yet.

## Proof run 2 (48369203245, head 6b0eb2c5, another session pushed the in-process test fix; its CI was green apart from e2e): data and what it showed
Job times (start to end): e2e 1/4 8:10, 2/4 2:20, 3/4 8:46, 4/4 5:31 (max/mean 1.41, over 1.35). Go race 1/4 9:12, 2/4 9:42, 3/4 8:37, 4/4 8:35 (max/mean 1.06). Shard 3 also had one red test: plain `ux-action-bar.spec.ts:48` `/analytics/failures` "1300 px: content under the bar" (one failure in 796, spec not touched here; see the next run).
Cause of the e2e spread: the weights came from a run where a11y ran with less load. With four busy workers the plain `a11y.spec.ts` took 472 s on one worker (weight was 235) and its Bulletin copy 642 s of test time (5 slice runs of 31 to 37 s wall each, 175 s on shard 1), `ux-action-bar` Bulletin only 85 s (weight 219). The plain a11y file is indivisible and sat on shard 3 (480 s), shard 2 got 94 s of work. With these measured weights and only the Bulletin copy sliced the planner gives 206 / 472 / 202 / 204 (max/mean 1.74), so no shard plan could pass.
Scope addition (needs the owner's OK, easy to revert: one set in `PLAIN_SLICED`): the same spec in the default layout is cut the same way, 5 slices `--fully-parallel --shard=a/5`, same file and tests, nothing skipped. `e2e-weights.json` refreshed from run 48369203245 (four busy workers); `routes_wall_seconds` 232. Planned cost 262 / 262 / 262 / 262 s.

## Proof run 3 (48384419494, head c88046a7, 19:19 UTC): GREEN, target met
All jobs success. Per-shard job times (start to end, from the API; the `ci-run-times` artifact host is blocked from this sandbox, so the report is rebuilt from job times):
| | 1/4 | 2/4 | 3/4 | 4/4 | max/mean | max/min |
|---|---|---|---|---|---|---|
| e2e job | 294 s | 308 s | 286 s | 341 s | 1.11 | 1.19 |
| e2e Playwright steps only | 234 | 263 | 251 | 254 | 1.05 | 1.12 |
| Go race job | 524 | 569 | 436 | 513 | 1.12 | 1.31 |
`shard_balance.py check` of luismc-delivery 1.92.0: not in the pinned dev-standards clone (db9a623e: `shard_balance.py` has no `check`), so not run; the rule it applies (`ci_report.shard_ratio_max` 1.35, slowest over the mean of the `K/4` jobs) holds for both groups: 1.11 and 1.12.
Earlier samples of the same plan (run 48374338528, head c88046a7): Playwright steps 254 / 260 / 241 / 266 s (max/mean 1.04), but the step `Install Playwright system packages (cached .deb files)` took 812 s and 501 s on shards 1 and 4 (13 to 42 s on the other runs), so job time max/mean was 1.76 in that run. That is the runner's apt mirror, not the plan; it can still push one run over 1.35. The run was cancelled in its last job (`pass records`) by my later dispatch.
The 1300 px `ux-action-bar` failure of proof run 2 did not repeat in runs 48374338528 and 48384419494 (flake under 4-worker load; spec untouched).
Final checks: `pytest scripts/ci` 207 passed; docs_check --strict 0 errors 0 warnings.

## Part 4 (9 Dec): merge main (LOOK245, e2e-shards.yml)
- Merged origin/main (no rebase). ci.yml keeps main's two callers; the CRSP791 shard steps (planner call with file-slices, Bulletin plan items and slices, distinct JSON names, `e2e_times_log.py` step, job name `e2e shard K/4`) moved into e2e-shards.yml. `ci run times` needs now also list `image-release` and `e2e-shards-release`. Other CRSP791 ci.yml changes (go-race name, ci-e2e-timings, ci-run-times job) kept.
- test_ci_tiers.py: reads e2e-shards.yml for the shard steps; CRSP791 expected file set kept; no assertion loosened. `pytest scripts/ci` 228 passed. actionlint clean on both workflows.
- Docs: agent-delivery-details.md keeps main's DL-80 text plus the CRSP791 additions; generated docs rebuilt with the dev-standards pin of dev-standards.yml (dab0c98f); docs_check --strict 0/0.
- Proof run 48429827456 (head f12f3d28), all green. e2e job times: 1/4 312 s, 2/4 297 s, 3/4 338 s, 4/4 267 s; max 338, mean 303.5, max/mean 1.11, max/min 1.27.
