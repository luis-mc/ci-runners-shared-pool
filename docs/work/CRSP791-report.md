# CRSP791 report: shard balance fix (RELEASE-140)

Plan: CRSP789 (`origin/CRSP789-shard-balance:docs/work/CRSP789-report.md`). Owner decisions 9 Dec: P0 + P1 + P2 now; `ci_report.shard_ratio_max` 1.35.

## Status
- [x] P0 job names K/4, `ci run times` last job (artifact `ci-run-times`), merge artifact `ci-e2e-timings`, `ci_report.shard_ratio_max` 1.35 (pushed). No keep list in this repo: artifact prune keeps the newest of every name; no script reads the old artifact contents. `rerun_plan.py --job-name` updated.
- [ ] P1 e2e planner Bulletin items, weights, tests
- [x] P2 go-tiers seconds: median over 5 full runs (48329066603, 48267978782, 48181370918, 48128325347, 48025923579) of summed per-package `ok` times from job logs (artifact host blocked). Chunk counts unchanged: each chunk re-lists and re-links the test binary, so more chunks add overhead no measurement covers.
- [ ] Proof run on branch
- [ ] branch_gate, remove docs/work

## Notes
- Timing run for weights: CI run 48345261095 (dispatch on the branch, job logs carry `e2e-time` lines from `scripts/ci/e2e_times_log.py`).
- Generated docs: the committed copies on main have CRLF line endings; the pre-push docs check wants the regenerated copy, so the PR touches those files (line endings plus 4 lines).
