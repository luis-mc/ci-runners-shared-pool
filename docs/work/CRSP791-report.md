# CRSP791 report: shard balance fix (RELEASE-140)

Plan: CRSP789 (`origin/CRSP789-shard-balance:docs/work/CRSP789-report.md`). Owner decisions 9 Dec: P0 + P1 + P2 now; `ci_report.shard_ratio_max` 1.35.

## Status
- [x] P0 job names K/4, `ci run times` last job (artifact `ci-run-times`), merge artifact `ci-e2e-timings`, `ci_report.shard_ratio_max` 1.35 (pushed). No keep list in this repo: artifact prune keeps the newest of every name; no script reads the old artifact contents. `rerun_plan.py --job-name` updated.
- [~] P1 planner (`--what bulletin`, items `bulletin:<spec>`), ci.yml step, weights from run 48345261095 (65 plain files minus 5 new specs from main with no weight yet = 7 %, limit 10 %), new tests: DONE. BLOCKED: see below.
- [x] P2 go-tiers seconds: median over 5 full runs (48329066603, 48267978782, 48181370918, 48128325347, 48025923579) of summed per-package `ok` times from job logs (artifact host blocked). Chunk counts unchanged: each chunk re-lists and re-links the test binary, so more chunks add overhead no measurement covers.
- [ ] Proof run on branch
- [ ] branch_gate, remove docs/work

## Notes
- Timing run for weights: CI run 48345261095 (dispatch on the branch, job logs carry `e2e-time` lines from `scripts/ci/e2e_times_log.py`).
- Generated docs: the committed copies on main have CRLF line endings; the pre-push docs check wants the regenerated copy, so the PR touches those files (line endings plus 4 lines).

## BLOCKER (NOT READY)
Measured Bulletin items (run 48345261095, seconds of test time): a11y 254.8, ux-action-bar 219.3, ux-text-size 14.0. A spec file runs on one worker, so `bulletin:a11y` is an indivisible 255 s (+6 s run start) item. Planned shard cost with the new weights: 184 / 184 / 261 / 235 (max/mean 1.21, below 1.35), but the existing test `scripts/ci/test_ci_tiers.py::E2ePlan::test_slowest_shard_is_close_to_the_fastest` asserts max < 1.25 x min. The other items total 603 s over three shards (avg 201 s), so min cannot reach 209 s: the assertion cannot pass without splitting a spec (not allowed) or loosening the assertion (not allowed). Needed from the owner: allow that test to use the CI rule instead (max <= `ci_report.shard_ratio_max` x mean, read from .delivery/config.json), or allow one more e2e shard, or split the a11y spec.
Run 48345261095 (old plan, new Go weights, old fixed Bulletin step): Go race 420 / 387 / 587 / 566 s job time, max/mean 1.20; e2e 1/4 472 s, 2/4 351 s, 3/4 192 s, 4/4 191 s (old planner, unmeasured files).
Not done: proof run of the new plan, shard_balance.py check, branch_gate, removal of docs/work.
