# CRSP789 report: shard balance study (`shard_balance.py check`, max/mean 1.25)

Status: done (study and plan). No workflow or test file changed on this branch. Times in UTC (Europe/Lisbon = UTC in December).

- Check source: dev-standards `945905e4` (luismc-delivery 1.92.0, RELEASE-246): `shard_balance.py`, `ci_run_times.py`,
  `shard_guard.py`, `shard_table.py`, tests `test_dl513_ci_report.py`, `test_shard_guard.py`.
- Base: origin/main `7d7d40f0`.
- Data: GitHub API job start/end times of the last 795 `ci.yml` runs (4 Dec 14:15 to 9 Dec 15:26 UTC); 77 of them ran the
  shard jobs. Per-run figures: `docs/work/CRSP789-shard-times.csv`. Artifact zips could not be downloaded (the artifact
  storage host is blocked from the cloud sandbox); job logs could, and they gave the per-shard spec lists and package times.

## 0. How the 1.92.0 check works (what counts as a shard)

- `ci_run_times.py` (last CI job) reads the run's jobs and writes `ci-run-times.json`. A job is a shard only when its
  name ends in `K/N` (regex `^(group).*?[\s(\[]*K/N[\s)\]]*$`, e.g. `e2e (2/4)`). Jobs with the same group text form one
  sharded job. Time = job `started_at` to `completed_at` (setup included). Skipped jobs are left out; failed and
  cancelled ones count.
- `shard_balance.py check --report ci-run-times.json` reads key `shards`, prints max/mean per group, exits 1 when any
  ratio > `ci_report.shard_ratio_max` (default 1.25; not set in this repo's `.delivery/config.json`). Strict on every
  run (D449), no history, no scope exception. No `shards` key or none sharded: exit 0. Missing file: exit 2.

## 1. Top findings

1. **As wired today the check sees nothing here.** Shard jobs are named `e2e shard 1` and `Go tests (race) 1`: no `K/N`,
   so `shard_ratios()` finds 0 groups in all 77 runs (verified with the 1.92.0 code). Also `ci.yml` never runs
   `ci_run_times.py`, and this repo's artifact named `ci-run-times` holds the merged Playwright JSON reports (job
   `e2e test times`), not the report the check reads. Once the plugin update renames or wires these, the real ratios
   below apply.
2. **With the names fixed, 55 of 77 runs (71 %) fail** (`shard_balance.py check` 1.92.0, run on reports rebuilt from
   the API data with the shard jobs renamed `… (K/4)`). e2e fails 47/73 runs, and **every** run since 8 Dec (22/22,
   median 1.61). Go race fails 21/51 (median 1.24).
3. **e2e shard 1 runs 5.3 min the planner does not know about** (the Bulletin layout guards step: a11y, action bar,
   text size again, shard 1 only), and **e2e shard 4 gets 38 spec files and 0 ux-routes slices** because
   `scripts/ci/e2e-weights.json` knows 37 of 70 spec files (33 unmeasured files weigh the 10 s median) and its
   `routes_wall_seconds` and seconds date from before CRSP750. Shards 2 and 3 finish in ~3.5 min, 1 and 4 in ~9 to 11.
4. **Go race is close but noisy.** Slowest shard is 3 or 4 (45 of 51 runs). Weights in `scripts/ci/go-tiers.json` are
   local 4-core figures (e.g. `registry/records` 22.5 s listed, 39 s in CI; one `scheduler` chunk 23 s listed, ~41 s in
   CI) and race compile time is not modelled. Even perfectly balanced, runner noise alone puts **~15 % of go-race runs
   over 1.25** (measured below).

## 2. Inventory of sharded jobs

| Workflow job | Split | Work list built by | Weights | Extra work on one shard |
| --- | --- | --- | --- | --- |
| `ci.yml` `e2e-shards`, name `e2e shard ${{ matrix.shard }}`, matrix 1..4 | spec files + 16 slices of `ux-routes.spec.ts` | `find e2e/tests -name '*.spec.ts' ! -name ux-routes.spec.ts` piped to `scripts/ci/e2e_plan.py --shard K/4 --what files|slices` (greedy longest first, then move/swap search; cost = max(longest file, sum/4 workers) + slices × (routes_wall/16 + 6 s)) | `scripts/ci/e2e-weights.json` (37 files, `routes_wall_seconds` 360, from run 45775090128; last edit CRSP750 8 Dec) | shard 1: `Playwright (Bulletin layout guards)` (3 specs, `E2E_LAYOUT=bulletin`), not in the plan; quarantine run `--shard K/4` (list empty today) |
| `ci.yml` `go-race`, name `Go tests (race) ${{ matrix.shard }}`, matrix 1..4 | Go packages + chunks of slow packages | `scripts/ci/go-test.sh -race` with `GO_TEST_SHARD=K/4` → `scripts/ci/go-tiers.mjs` (items longest first to lightest shard; unlisted package 2 s; chunk = package seconds / chunks) | `scripts/ci/go-tiers.json` `seconds` (135 packages, local `go test -race` on 4 cores; last edit 6 Dec) | shard 1: quarantined Go tests (non-blocking; list empty today). Dispatch reruns after a red run: `scripts/ci/rerun_plan.py` narrows each shard to its failed tests + changed packages |

Not shards (one job per platform, different work each; the 1.92.0 regex does not match them either): `test-os`
(windows, macos), `image` (amd64, arm64), `build.yml`, `release.yml`, `lifecycle.yml`, `installer*.yml`,
`tray-smoke.yml`, `base-image.yml` matrices. No vitest shards (`web-tests` is one job). `scripts/delivery/ci-shards.json`
here is the pass-record lane table (CRSP376), not a 1.92.0 shard table; `shard_guard.py check` is not run in CI.

## 3. Measurements

Ratio = slowest shard job time / mean of the 4 (the exact 1.92.0 formula). "First" = first run on a release PR head
commit (full suite). Only one `main` push ran the shards in the window (7 Dec 10:46, ratio e2e 1.06); the other 20 main
pushes carried them from pass records. Scoped runs: in this repo a shard job either runs its full list or is skipped
(e2e has no per-change scoping; go-race is full on every PR), so task-PR runs measure the same split; dispatch reruns
of go-race run only failed tests + changed packages.

| Sharded job | Run set | Runs | Ratio min / median / max | > 1.25 | Slowest shard (count) | Shard medians (min) |
| --- | --- | ---: | --- | ---: | --- | --- |
| e2e shard | all | 73 | 1.04 / 1.30 / 1.94 | 47 | 1 (57), 4 (8), 2 (7), 3 (1) | 11.0 / 8.0 / 7.4 / 8.3 |
| e2e shard | release first, all | 52 | 1.04 / 1.32 / 1.94 | 34 | 1 (38) | |
| e2e shard | release first, since 8 Dec (after CRSP750) | 15 | 1.28 / 1.51 / 1.94 | 15 | 1, then 4 | 10.8 / 3.5 / 3.6 / 9.1 |
| e2e shard | scoped (task PR + dispatch) | 16 | 1.09 / 1.29 / 1.81 | 10 | 1 (15) | |
| Go tests (race) | all | 51 | 1.05 / 1.24 / 1.53 | 21 | 4 (27), 3 (18), 2 (4), 1 (2) | 7.1 / 6.7 / 8.9 / 8.9 |
| Go tests (race) | release first, all | 30 | 1.09 / 1.24 / 1.43 | 13 | 4 (15), 3 (11) | |
| Go tests (race) | release first, since 8 Dec | 8 | 1.09 / 1.19 / 1.33 | 3 | 3, 4 | 7.2 / 8.1 / 9.2 / 9.0 |
| Go tests (race) | scoped (task PR + dispatch) | 19 | 1.05 / 1.24 / 1.53 | 8 | 4 (12) | |

### What makes the slow shards slow

e2e, step medians of the 16 release runs since 8 Dec (min, shards 1 / 2 / 3 / 4):

| Step | 1 | 2 | 3 | 4 |
| --- | ---: | ---: | ---: | ---: |
| Job | 8.7 | 4.4 | 3.5 | 7.8 |
| Playwright (gating specs) | 2.7 | 2.9 | 2.8 | 7.3 |
| Playwright (Bulletin layout guards) | 5.3 | 0 | 0 | 0 |
| setup (checkout, pnpm, browser and .deb caches) | ~1.4 | ~1.5 | ~0.7 | ~0.5 |

Run 48329066603 (RELEASE-138, 9 Dec 14:51): shard 4 got 38 files and no slices (699 tests, 6.5 min Playwright);
shards 1 to 3 got 9 to 14 files plus 4 to 6 slices of ux-routes (~20 s each). The planner priced the shards at
184 / 188 / 188 / 223 s; real Playwright time was ~3.0 / ~3.1 / ~2.3 / 6.5 min plus the 5.3 min Bulletin step on 1.
Dominant specs: `a11y.spec.ts` (223 s, the largest weight; runs on shard 4 and again in the Bulletin step on shard 1),
`ux-action-bar.spec.ts` (146 s, also both places), `ux-keyboard.spec.ts` 74 s, `design-layout.spec.ts` 68 s. No
shard has nothing to run (the job refuses an empty list), but shard 4 has no ux-routes slice and 33 unmeasured files.

Go race, run 48329066603, `go test` step: shard 1 ~6.9 min, 2 ~6.9, 3 ~6.9, 4 ~8.7 min. Shard 4 holds two
`scheduler` chunks (40.7 s, 42.2 s), two `store` chunks (36 s, 41 s), `api` chunk 29 s, `registry/records` 39 s,
`machinehealth` 26 s, `images` 20 s, `packaging/hooks` 21 s; the listed seconds for these are 30 to 50 % lower. Gaps
of 60 to 150 s between results are race compile time, which no weight covers.

### Noise floor (can 1.25 be met on every run?)

Each shard's time divided by its own median over the runs, then max/mean per run (what the ratio would be if the
medians were perfectly equal):

| Job | Runs | Noise-only ratio median / p90 / max | Runs > 1.25 |
| --- | ---: | --- | ---: |
| Go tests (race), all | 51 | 1.15 / 1.26 / 1.43 | 8 (16 %) |
| Go tests (race), since 8 Dec | 14 | 1.12 / 1.22 / 1.28 | 2 (14 %) |
| e2e shard, all | 73 | 1.20 / 1.52 / 1.93 | 30 (41 %) |

The e2e figure mixes plan changes between commits and failed shards (a red shard ends at a different time), so it
over-states pure noise; Go is clean. Conclusion: **go-race cannot reach "≤ 1.25 on every run" by balancing alone**:
about 1 run in 7 would still fail. Per-shard sd is 1.0 to 1.5 min on a ~8.5 min mean.

## 4. Runs that would have failed (1.92.0 check, shard jobs renamed `… (K/4)`)

55 of 77. All release PR runs since 8 Dec fail on e2e. Full list with figures: `docs/work/CRSP789-shard-times.csv`
(column `check_1_92_0`). Recent release PR first runs:

| Run | When (UTC) | Release | e2e ratio | Go race ratio |
| --- | --- | --- | ---: | ---: |
| 48329066603 | 9 Dec 14:51 | RELEASE-138 (CRSP785) | 1.46 FAIL | 1.12 |
| 48267978782 | 9 Dec 09:10 | RELEASE-135 (LOOK235) | 1.42 FAIL | 1.14 |
| 48181370918 | 8 Dec 22:54 | RELEASE-134 (CRSP764) | 1.48 FAIL | 1.09 |
| 48128325347 | 8 Dec 18:17 | RELEASE-131 (CRSP744) | 1.94 FAIL | 1.31 FAIL |
| 48025923579 | 8 Dec 09:06 | CRSP766 | 1.51 FAIL | 1.24 |
| 47963642068 | 8 Dec 01:34 | CRSP724 | 1.42 FAIL | 1.09 |

## 5. Fix plan (ranked)

Constant in every option: no test removed, skipped, quarantined or loosened; same specs, same packages, same
Bulletin guards, same required checks (`tests`, `e2e (Playwright)`), every file and slice in exactly one shard.

**P0. Make the check able to read this repo (prerequisite; without it the check passes blind).**
- Files: `.github/workflows/ci.yml` (job names `e2e shard ${{ matrix.shard }}/4`, `Go tests (race) ${{ matrix.shard }}/4`;
  add a last job that runs `scripts/delivery/ci_run_times.py` and uploads `ci-run-times`); rename the Playwright merge
  artifact of `e2e test times` from `ci-run-times` to e.g. `ci-e2e-timings` (also satisfies DL517's `timings` marker);
  the `scripts/ci/rerun_plan.py --job-name` argument in the `go-race` job (the only place in `scripts/` that names
  these jobs), and any reader of the old `ci-run-times` artifact contents (artifact prune keeps it by name).
- Risk: medium-low. Check the required-check list before renaming (the aggregates `tests` and `e2e (Playwright)` keep
  their names). Run the shard jobs once on a branch to see the new names.

**P1. e2e: plan the Bulletin run and refresh weights from CI (expected median ratio ~1.10, from 1.51).**
- `scripts/ci/e2e_plan.py`: add the Bulletin run as plan items (one per spec, `E2E_LAYOUT=bulletin`) with measured cost,
  instead of a fixed step on shard 1; the planner places them like files. `ci.yml`: each shard runs the Bulletin items
  it got (same specs, same env, same JSON output names).
- `scripts/ci/e2e-weights.json`: refresh with `shard_balance.py update --format playwright` from the four
  `ci-e2e-times-K` reports of the last release runs (all 70 files, plus the Bulletin runs and a new
  `routes_wall_seconds` from the slice reports). Commit it.
- Keep it fresh: a step on `main` (or the release join) runs `update` and opens the refresh in the next train, or a
  test fails when more than ~10 % of spec files have no weight (33 of 70 today).
- Expected: Playwright work ~21 min per run → ~5.3 min per shard + ~1.2 min setup ≈ 6.5 min; largest item (a11y in
  Bulletin, ~4 min) fits, so planned max/mean ~1.05; with noise median ~1.10 to 1.15. Wall time of the e2e lane drops
  from ~10.8 to ~7 min.
- Risk: low to medium (plan logic change; `scripts/ci/test_gate_e2e_step.py` and an e2e_plan test must cover "every
  file, slice and Bulletin item once").

**P2. Go race: weights from CI, including compile time (expected median ~1.12, from 1.24; p90 ~1.25).**
- `scripts/ci/go-tiers.json` `seconds`: refresh from the `ci-go-test-times-linux-K` `go-test.json` artifacts (median
  of the last 5 full runs, wall per package from first `start` to last `pass`/`fail` event, so build time is in).
  `scripts/ci/go-tiers.mjs`: no algorithm change needed; optionally split `scheduler` and `store` into more chunks
  (items of ~40 s are 8 % of a shard). Add a refresh path as for e2e.
- Risk: low (data file; tier membership and timeouts unchanged).

**P3. Shard counts (only if P1/P2 are not enough).** e2e 4 → 3 shards: same ~21 min of work, ~8.3 min per shard, ratio
unchanged by itself but fewer runners and less setup; not a fix for balance. Go race stays at 4.

**P4. Rule scope (owner decision, see question below).**
- Go race cannot meet 1.25 on every run without harm: the measured noise floor fails ~15 % of runs (8 of 51) with
  perfectly balanced medians. Options: (a) measure the test step, not the job (setup and cache restore add variance);
  (b) gate on the median of the last 5 full runs per job and only warn per run; (c) `shard_ratio_max` 1.35 for this
  repo (7 of 51 go-race runs are over 1.35 on today's weights; noise-only, 3 of 51 are over 1.30 and none of the 14 since 8 Dec).
- Scoped PR runs: here a shard job runs its full list or is skipped, so task-PR runs measure the same split and can
  follow the same rule. Dispatch reruns (go-race narrowed to failed tests) and runs where a shard failed or was
  cancelled should be excluded: their times say nothing about balance.

## 6. Open question for the owner

- Which rule for go-race noise: strict 1.25 per run (expect ~15 % red runs even when balanced), a 5-run median gate, or
  1.35 for this repo? And should the check skip dispatch reruns and runs with a failed or cancelled shard?

## Method (reproducible)

1. `gh api repos/<repo>/actions/workflows/ci.yml/runs?per_page=100&page=1..8`; then `actions/runs/<id>/jobs?filter=latest`.
2. For each run with shard jobs: rename `e2e shard K` → `e2e shard (K/4)`, `Go tests (race) K` → `Go tests (race) (K/4)`,
   call 1.92.0 `ci_run_times.summarize()`, write the report, run 1.92.0 `shard_balance.py check --report <file>
   --config .delivery/config.json`. Unrenamed, `summarize()` returns `shards: {}` for every run.
3. Per-shard spec lists and package times from `actions/jobs/<id>/logs` of runs 48329066603 and 48204520612.
