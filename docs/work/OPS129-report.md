# OPS129 report (release CI speed-ups, D257/D258/D260)

Branch OPS129-ci-speedups, draft PR #1057. Items 1 to 4, one commit each, plus docs commits.

## 1. Go cache (dev-standards.yml)
- `actions/setup-go` in `dev-standards.yml` now has `cache: false`. It was the only setup-go without it.
- Checked every other setup-go/setup-node in `.github/workflows`: all other setup-go already have `cache: false`; no setup-node uses `cache:` except `nightly-full.yml` (scheduled on the default branch, its pnpm cache is read by the next night, not per PR), so nothing else changed. The composite `go-cache` action already saves on main only.
- No cache deleted.

## 2. Build split (ci.yml, build.yml)
- `needs:` on a called workflow waits for the whole workflow, so the six builds cannot be waited for one by one. `build.yml` got inputs `targets` (all|linux|other) and `web-artifact`. `build` = web console + linux-amd64 + linux-arm64; new `build-other` = windows x2 + darwin x2 (own web build, artifact `web-embed-other`).
- Deviation from the brief: linux-arm64 is in `build` too, because `image-build.yml` downloads `crsp-linux-${arch}` for its arm64 matrix row. The e2e shards download only `crsp-linux-amd64`.
- `build-other` has the same `if` as `build`; carry-ok folds its result into `build` (a failure fails `build`; a skip follows it), so required checks and the carry plan keep their names. release.yml and installer-unix.yml call build.yml with the default (all six).
- Release callers `image-release` and `e2e-shards-release` need `build` (now Linux only). Non-release callers unchanged.

## 3. e2e weights
- Source: job logs (`e2e-time`/`e2e-run` lines, artifact host is blocked) of the latest green release run, 49824132180 (LOOK378-integration, 16 Dec, run 14:48 to 15:14 UTC), all 4 shards.
- `scripts/ci/e2e_weights_refresh.py` (new, with `test_e2e_weights_refresh.py`) rewrites the weights from `--dir` (the artifact) or `--log` files. `routes_wall_seconds` 232 -> 499 (mean slice wall 37.2 s minus 6 s, x16). 80 file weights replaced; none kept from the old file.
- CI: the `e2e-times` job runs it and puts `e2e-weights.next.json` in the artifact `ci-e2e-timings`, with the apply command in the run summary. Nothing is committed by CI. Report only; the step cannot fail the run.
- Note: the planner's modelled costs are equal across shards with both old and new weights (274 and 363 s per shard), so the imbalance the study saw comes from the cost model vs real time, not only stale numbers. Not changed here (4 shards kept, e2e_plan.py untouched). Next release run's artifact will show whether shard 1 is still slowest.

## 4. Image lane carry
- The pass-record mechanism already existed (`lane-records`, `ci-shards.json`). Its image key listed `apps`, `packages` and `build.yml`, so it never matched on a release. Removed those three from the inputs. Kept `images`, `scripts/ci`, `tools.json`, `ci.yml`, `image-build.yml`, `base-image.yml`.
- The base image's last stage does `COPY crsp` and `crsp version`, so the app step is real. It is now the job `image-app` (downloads crsp-linux-amd64, runs `crsp version` in ubuntu:24.04, the Dockerfile FROM), run whenever the lane is carried; carry-ok requires it green then.
- `lane-records` writes each carried lane with its inputs hash, record branch and sha to the run summary.
- Test `test_image_lane_key.py`: key unchanged by apps/packages changes, changed by images/ or image-build.yml changes; workflow wiring checks.
- Caveat: a record needs a default-branch run that ran the image lane green (or copy-to-main). The first release after this merges still builds the image.

## Checks
- `python3 -m pytest scripts/ci scripts/delivery`: all pass except `scripts/delivery/test_cost_lint.py::test_files` (a helper named test_*, fixture error, also fails on origin/main).
- YAML of all workflows parses; actionlint not installed (no network install attempted).
- docs: observability R6.16 and agent-delivery-details updated, change note OPS129, generated docs rebuilt, `docs_check.py` 0 errors.
- Dispatched CI and dev-standards on the branch to test the workflow syntax (non-release path).

## Expected savings (estimates, not measured)
- Item 2: about 3 min earlier start of shards and image on a release.
- Item 4: the image job is about 15 min of the 16 min run on a cold or warm cache only when it is the long pole; saving applies only on a record hit.
- Item 1: no run time; frees about 2 GB of the 10 GB cache so base-image layer caches stay.
- Item 3: shard 1 at 9.5 to 9.8 min vs 5 to 7.5 for the others; the gain depends on the next measured run.

## Left for the owner / orchestrator
- Delete the stale per-PR Go caches.
- Apply `e2e-weights.next.json` from the first release run after merge if the shards are still uneven.
