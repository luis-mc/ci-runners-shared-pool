# LOOK243 e2e findings (Playwright suite as CI runs it)

Scope: `e2e/tests/**` and the `e2e-shards` job of `.github/workflows/ci.yml`. Excluded: bodies of `a11y.spec.ts`, `ux-action-bar.spec.ts` (LOOK239) and `ux-routes.spec.ts` (CRSP750). Research only; nothing in the repo was changed (local build and runs were done from the scratch dir; the repo build outputs were removed afterwards).

Vocabulary. "worker-s" = seconds of one Playwright worker. "runner-min" = billed minutes of an e2e shard job; a shard runs 4 workers, so a saving of W worker-s is W/4/60 runner-min when the workers are busy. "wall" = change of the slowest shard / of the whole run. M = measured, E = estimated (arithmetic shown).

## (a) Baseline

### a1. e2e jobs per run (job API data; step durations from the same API)

| Run (head) | shard 1 job (gating + bulletin) | shard 2 | shard 3 | shard 4 | runner-min total | note |
|---|---|---|---|---|---|---|
| 47742358417 (12-07) | 820 s (507 + 270) | 507 (473) | 534 (503) | 497 (460) | 39.3 | old plan, a11y 160 tests |
| 48030082014 (12-08 09:35) | 480 s (159 + 261) | 288 (256) | 180 (149) | 204 (164) | 19.2 | a11y/action-bar placed so shards are even |
| 48161697521 (12-08 21:17, release PR) | 712 s (129 + 547) | 180 (147) | 650 (179 + apt 444) | 691 (651) | 37.2 | shard 3: apt step 444 s (see OPT-2) |

Medians over 45-52 green runs (job API): shard 1 10.5 min, shard 2 8.9, shard 3 8.7, shard 4 8.9 (max 19.1); gating step median 8.1-8.2 min on every shard (max 15.9). So the gating step is about 8 min typical, and 11 min when a11y lands on a shard alone.

Shard 4 critical path in 48161697521 (log `e2e_shard_4`): ONE invocation `Running 1059 tests using 4 workers` = 10.8 min. In it `a11y.spec.ts` (320 tests, serial in one worker) runs 644 s from the first to the last test; every other file finishes by 480 s. Same on shard 1 bulletin: `Running 549 tests using 3 workers` = 8.4 min; 3 files so 3 workers (Playwright caps workers at the number of files when files run serially); a11y 501 s, action-bar 221 s, text-size 13 s. These two poles are LOOK239's; everything below is what remains.

### a2. Timeline of release run 48161697521 (minutes from the first job)

lint 0.6 to 8.8; codegen and types 0.6 to 5.7; build jobs finish at 3.0; lifecycle windows arm64 0.5 to 11.2; **e2e shards start at 8.9** (when lint ends) and end at 11.9 / 19.7 / 20.4 / 20.7; run ends 20.9. If e2e had started at build end (3.0) the run would end at about 14.9 (OPT-4).

### a3. Fixed setup per shard (from the logs; job span minus test steps)

Shard 1 77 s, shard 2 45 s, shard 3 88 s, shard 4 35 s (mean 61 s). Parts: checkout 7 s, pnpm setup 2 s, setup-node 6 s, pnpm cache restore 3 s, `pnpm install` 1 s, download crsp binary 3.5 s, Playwright browser cache restore 7-8 s (293 MB), deb cache restore 3 s (33 MB), **system packages 12 to 41 s (all 4 logs; 444 s in run 48161697521)**, upload times 2 s.

### a4. Invocations and sharding

Shard plan in logs: shard 1 = 4 small files (14 tests, 8 s) + 6 ux-routes slices + bulletin; shard 2 = 9 files (65 tests, 44 s) + 6 slices; shard 3 = 13 files (216 tests, 1.5 min) + 4 slices; shard 4 = 41 files (1059 tests, 10.8 min), 0 slices.
ux-routes slices (M, logs): 16 invocations, 17.2 to 22.1 s each (mean 19.2 s, sum 307 s); gap between one slice's "passed" and the next "Running" is 0.9 s (server start). Ideal for the same work at 4 workers with no per-slice overhead: 1131 worker-s (CRSP750 note) / 4 = 283 s. Overhead of 16 invocations = 307 - 283 = 24 s over the whole run, about 1.5 s per slice (webServer 0.9 s + Chromium launch + tail of 24 tests on 4 workers). Spread over 4 shards that is 6 s per shard: not worth merging (see "Not recommended").
Planner model vs reality (`scripts/ci/e2e_plan.py`, `e2e-weights.json` from run 45775090128): a11y weighs 223 s, real 646 s (M); action-bar 146 vs 232; design-layout 68 vs 120; ux-keyboard 74 vs 99; 29 of the 66 non-routes spec files have no weight and get the median 9.8 s (analytics-legacy, choice-align, terminal-palettes, pool-change-progress, ux-text-size... are 20-27 s each); `SLICE_OVERHEAD` 6 s vs 1.5 s measured; `routes_wall_seconds` 360 vs 307 measured; `files_wall = max(longest file, sum/4)` assumes the longest file is the only thing a worker cannot split.

### a5. Heavy files (CI log, per-file serial seconds = gaps between a file's consecutive test starts; excluded files marked)

| file | tests | serial s (M) | s/test | weights.json |
|---|---|---|---|---|
| a11y.spec.ts (excluded) | 320 | 646 (Terminal), 502 (Bulletin) | 2.0 / 1.6 | 223 |
| ux-action-bar.spec.ts (excluded) | 219 | 232 / 221 | 1.1 | 146 |
| design-layout.spec.ts | 91 | 120 | 1.31 | 68 |
| ux-keyboard.spec.ts | 74 | 99 | 1.34 | 74 |
| offline-internet.spec.ts | 74 | 67 (local 67.4) | 0.91 | 59 |
| registry.spec.ts | 25 | 61 (local 44.7) | 2.4 / 1.8 | 49 |
| runners-images-doctor.spec.ts | 28 | 43 | 1.54 | 53 |
| analytics-layout.spec.ts | 39 | 40 | 1.03 | 10 |
| ux-card-title.spec.ts | 6 | 35 | 5.9 | 25 |
| repositories-panes.spec.ts | 15 | 35 | 2.3 | 23 |
| analytics-legacy.spec.ts | 24 | 27 | 1.13 | none |
| choice-align.spec.ts | 24 | 27 | 1.13 | none |
| terminal-palettes.spec.ts | 19 | 27 | 1.4 | none |
| ux-text-size.spec.ts | 20 + 10 (bulletin) | 26 + 13 | 1.3 | none |
| ux-routes.spec.ts (slices only) | 362 | 16 slices, 307 s wall at 4 workers | 2.8 | 360 |

Whole suite, serial seconds from the logs: non-routes files about 1870 s (a11y + action-bar 878 of it, both layouts counted once), ux-routes about 1131 s, bulletin trio 736 s. Total gating work about 3,800 worker-s: 238 s per shard if perfectly balanced over 16 workers; without a11y/action-bar about 2,230 worker-s = 140 s per shard.

Local runs (4 cores, same as CI), built binary from this checkout (M): offline-internet 74 tests 69.6 s wall; registry 25 tests 46.0 s; ux-routes slice 1/16 20.4 s, slice 2/16 20.2 s (CI: 17.7 and 21.4 s). Local timings match CI within 10%.

## (b) Slowest tests and files

### b1. Slowest 30 tests (CI gaps; excluded files removed; all under 6 s; the suite is thousands of 1-3 s tests, not a few slow ones)

| # | s | test | why |
|---|---|---|---|
| 1-3,5,6 | 5.8-6.0 | ux-card-title.spec.ts:16 `card title clears its section title: Insights in <5 themes>` (6 themes, 5 listed in top 6) | 6 `openRoute` calls per test (2 modes x 3 widths), each goto + `networkidle` (0.5 s dwell) = 36 page loads in the file; ux-routes shows width needs only `setViewportSize`, not a reload |
| 4,7,8 | 5.4-5.8 | pool-change-progress.spec.ts:110 `pool off: the bars fill step by step at <w> px` | the console polls the plan every `TIMING.planPollMs` = 1000 ms (apps/controller-console/src/timing.ts); the test waits real time for 3 poll rounds + a reload, and runs `judge()` (3-width layout walk) 3 times |
| 9 | 5.1 | console-review.spec.ts:68 `360 px Compare ... loads by itself` | first test of a worker (cold Chromium start 3-4 s counted in it) |
| 10-14 | 4.1-4.9 | analytics-suggestions:79, ux-term-help:38, repository-job-database:10, tray-link:6, settings-save-bar:3 | each is the first test of a worker in the 14-test shard-1 invocation: cold browser launch |
| 15 | 4.0 | jobs-doctor.spec.ts:114 Doctor run then busy | Doctor polls every 3000 ms (`POLL_MS`, Doctor.tsx:43), the test waits real time |
| 16,20-23,26-29 | 3.0-3.6 | registry.spec.ts:34 `<screen> at <w> px: h1, layout, axe` (9 of the top 30) | goto + networkidle 0.5 s + 3-width layout walk 0.65 s (run again for each of 3 widths of the same screen) + axe |
| 17 | 3.5 | ux-pool-size.spec.ts:60 | settle + 3-width layout walk |
| 18,24,25 | 3.1-3.4 | repositories-panes.spec.ts:55 `detail: panes ... at <w> px` | goto + networkidle + axe |
| 19 | 3.3 | flows-machines.spec.ts:14 Add a machine | join poll 2000 ms (`joinPollMs`) real time |
| 30 | 2.9 | pool-name.spec.ts:87 | wizard states, real polls |

No `waitForTimeout` exists in `e2e/`. Timers in fixtures are 0 ms (fake EventSource in perf.spec.ts:38, proto-data.ts:678, review-fixtures.ts:738). The 20 s / 10 s `timeout:` values (choice-align:145,165; exports-stop; pool-change-progress; jobs-doctor) are ceilings of polls and expects that return when true, never hit on the happy path (all 1,063 + 549 + 815 tests passed locally and in CI with none near a limit). `test.slow`, `describe.serial`, `mode: 'serial'`, `workers:` overrides: none. `describe.configure({mode:'parallel'})`: native-scrollbars, console-review, ux-routes only. `beforeAll/afterAll`: none. Tests never write to the controller (all use `page.route` mocks via `signedIn().on(...).install(page)`), so tests are independent.

### b2. Slowest 10 files (excluding the two)

1 design-layout 120 s (91 tests; 60 `layout:` tests each goto + `networkidle` + 3-width layout walk; whole file in one worker = a 120 s pole on its shard); 2 ux-keyboard 99 s (74 route walks: openRoute + networkidle + 2 evaluates and a key press per control; one worker); 3 offline-internet 67 s (74 loads x 0.9 s, 0.5 s of it `networkidle`; one worker; 10 other tests); 4 registry 61 s; 5 runners-images-doctor 43 s; 6 analytics-layout 40 s (13 gotos); 7 ux-card-title 35 s; 8 repositories-panes 35 s; 9-10 analytics-legacy / choice-align / terminal-palettes 27 s each. Per-file seconds are bounded by the serial single-worker execution Playwright applies to a file without `fullyParallel`.

## (c) Candidate items (ranked by runner-min saved per full run; wall shown separately)

Groups hold disjoint files: A = `e2e/tests/**` (settle + load-once edits), B = Playwright config + planner, C = workflow, D = clock edits in four specs, E = one spec + one unit test. A, D, E touch different spec files (A must not edit pool-change-progress, jobs-doctor, flows-machines, exports-stop, help.spec.ts, Help.test.tsx).

### OPT-E1. Replace `networkidle` by a no-dwell settle (group A)
- Files: new `e2e/tests/web-console/settled.ts`; `e2e/tests/web-console/ux-guards.ts` (`settle` line 336-343, `openRoute` before `page.goto` line ~299); `fixtures.ts:967` (`openFolds`) and the `install()` of the mock (attach the request tracker there, so specs need no edit); call sites `design-layout.spec.ts:399,607`, `registry.spec.ts:39`, `analytics-legacy.spec.ts:50`, `repositories-panes.spec.ts:62`, `runners-images-doctor.spec.ts:114`, `pool-jobs.spec.ts:53`, `perf.spec.ts:88`, `runners-table-layout.spec.ts:24`, `notifications.spec.ts:200`, `ux-queue-rows.spec.ts:23`.
- Change: `trackRequests(page)` counts `request` +1, `requestfinished` and `requestfailed` -1 (WeakMap per page). `settled(page)`: loop up to 5 s: wait two animation frames (`frames()` exists in ux-guards.ts), return when the in-flight count is 0 on two checks in a row, else wait 25 ms; if the 5 s end is reached fall back to `page.waitForLoadState('networkidle')`. `settle()` in ux-guards.ts calls it (keep its `loading` branch). `a11y.spec.ts:140,211` use the same helper only when LOOK239 lands (excluded here). Leave `offline-internet.spec.ts:43` on `networkidle` (that test asserts no request leaves the origin; the 500 ms window is its evidence): parallelise it instead (OPT-B1).
- Why it is a saving: `networkidle` always waits 500 ms of quiet; every page load pays it. M (local): ux-routes slice 1: sum of test times 69.0 to 50.0 s, slice 2: 71.0 to 56.3 s (avg 2.76 to 2.0 and 2.84 to 2.25 s per test, 2 loads per test) = 0.35 s per load; offline-internet 67.4 to 30.0 s (0.5 s per load); registry 44.7 to 39.3 s (0.22 s per test). All tests passed in these runs.
- Count: ux-routes 724 loads x 0.35 = 253 worker-s (M extrapolated from 2 of 16 slices); other specs about 439 executions (design-layout 69, registry 25, analytics-legacy 18, repositories-panes 15, runners-images-doctor 28, openFolds about 30, settle users ux-keyboard 76, ux-card-title 36, ux-jobs-rows 19, ux-look 13, ux-look66 12, ux-text-size 30, terminal-palettes 19, console-review 42, others about 50) x 0.45 = 198 worker-s (E).
- Saved: (253 + 198) / 4 / 60 = **1.9 runner-min per run** (E, based on M samples); wall about 30 s per shard (of about 3 min after LOOK239). Not counted (LOOK239 files): action-bar 438 loads x 0.4 = 175 worker-s = 0.7 runner-min more, plus a11y.
- Coverage risk: no assertion is removed; the measures run on a page whose fetches have all answered, 0.3 s sooner. Risk is timing only: a page that fetches again after a response (chain) is caught by the two-check rule; late timers (30 s polls) are not caught by `networkidle` either. Verify: full suite green 3 times in a row on a runner, plus `ux-guards-selftest.spec.ts` (47 tests that prove each guard still fails on bad pages). Confidence: high on the saving, medium-high on flake-freedom.

### OPT-E2. Fix the cached `.deb` install that falls back every time (group C)
- File: `.github/workflows/ci.yml` step "Install Playwright system packages (cached .deb files)" (line ~954).
- Finding (M, all 4 logs): the step prints `E: Unable to fetch some archives, maybe run apt update or try with --fix-missing?` and falls into `|| pnpm exec playwright install-deps chromium`, which runs `apt-get update` (5.7 MB), then downloads 35 MB and installs. So the .deb cache (restored in 3 s) never saves anything: step costs 12, 20, 36, 41 s in the logs, 10-33 s in other runs, and 444 s in run 48161697521 (a mirror stall; the workflow comment says "up to 8 min when a mirror served 404s", the very case the cache was meant to remove).
- Change: reproduce on a runner with a `workflow_dispatch` debug step printing the full `apt-get install -s --no-download "$HOME"/pw-debs/*.deb` output before `E:` (it names the missing archive: apt resolves with the image's stale package lists, so it wants a version or an extra dependency that is not in `pw-debs`). Fix by one of: (1) save in the same cache the lists (`/var/lib/apt/lists`) and the debs taken after `apt-get update`, restore both, then install with `--no-download`; (2) install with `sudo dpkg -i --force-depends` in two passes (the old comment says one dpkg call cannot order libasound2-data and libasound2t64, so run the pair first); (3) skip system packages if `ldd` of the chromium headless shell shows nothing missing (the image may already have all). Add a `::error::` instead of silent fallback so a miss shows in the log.
- Saved: M typical 12-41 s x 4 shards, median 20 s: 80 runner-s = **1.3 runner-min per run**; with the 444 s outlier seen in 1 of 3 sampled runs: expected 2.5 runner-min (E: (80 + 444 / 3) runner-s / 60 = 3.8 if one run in three hits it; use 2.5 as a cautious mean), and the 7 min wall on the shard that hits it. Wall (normal run): about 20 s.
- Coverage risk: none (no test change). Confidence: high on the fault, medium on which fix works until the debug step runs.

### OPT-B1. `fullyParallel: true` + planner cost model + fresh weights (group B)
- Files: `playwright.config.ts` (add `fullyParallel: true` next to `workers`), `scripts/ci/e2e_plan.py` (`files_wall` = `sum(seconds) / WORKERS`; `SLICE_OVERHEAD` 6.0 to 1.5; docstring), `scripts/ci/e2e-weights.json` (refresh: per-file sum of test durations from the `ci-e2e-times-*` artifacts of the first green run after LOOK239, `routes_wall_seconds` about 305; fill the 29 missing files). `scripts/ci/test_ci_tiers.py` lines 78 and 109 run the plan: keep green. Do this after LOOK239 merges (weights of a11y/action-bar change).
- Why: files run serially in one worker, so one long file is a pole (a11y 646 s on shard 4, design-layout 120 s, ux-keyboard 99 s). All tests are mocks with no shared state (b1), so each test can be its own unit.
- M (local, 4 workers, CI=1): non-excluded files, 815 tests: default 5.7 min, `--fully-parallel` 4.9 min (-48 s, -14%), 814 passed 1 skipped both. Bulletin trio (549 tests, E2E_LAYOUT=bulletin): `--fully-parallel` 4.3 min, all 549 passed, against 8.4 min in CI default (3 workers).
- Saved, independent of LOOK239: CI shards run subsets (about 990 worker-s of non-excluded files over 4 shards); the largest-file imbalance is 10-20 s per shard: **0.5 runner-min** (E; range 0.3-0.8) and exact balance of the plan. If LOOK239 does not land first: shard 4 gating 651 to about 390 s (sum 1500 worker-s / 4 + 15), bulletin 503 to about 260 s (M local 258), runner-min -4.4 - 4.1 = **-8.5**, wall of slowest shard 712 to about 450 s (-4.4 min). Do not add both: the LOOK239 regroup removes the poles this fixes.
- Coverage risk: none (same tests, same assertions; tests are isolated). Check before merge: 3 full green CI runs; any test that fails only under `fullyParallel` is a hidden order dependence and must be fixed, not skipped. Confidence: high.

### OPT-C1. Release runs: do not wait for lint and types before e2e (group C; wall only)
- File: `.github/workflows/ci.yml` job `e2e-shards` (line 902), `needs: [decide, carry, build, lint, types]`.
- Finding (M, run 48161697521): comment lines 133-137 say a release PR's e2e "does not wait for lint and types", but `needs` with `always()` waits for those jobs to FINISH: lint ended at 8.8 min, e2e started at 8.9; build was ready at 3.0. Run end 20.9 min; lifecycle windows arm64 ends 11.2.
- Change: move the 4-shard steps into a reusable workflow `.github/workflows/e2e-shards.yml` (`on: workflow_call`, matrix inside); in `ci.yml` two callers: `e2e-shards` (`needs: [decide, carry, build, lint, types]`, `if` as today for non-release runs, `release != 'true'`) and `e2e-shards-release` (`needs: [decide, carry, build]`, `if: release == 'true' && ...`). Keep the job id `e2e-shards` consumers (`e2e`, `e2e-times`, `pass-records`, `carry-ok` ignore list line 1223, `scripts/ci/test_ci_workflow_records.py`) working with either result: use `needs.e2e-shards.result` OR `needs.e2e-shards-release.result`.
- Saved: runner-min 0 (+ cost when lint fails on a release PR, by design); **wall -5.9 min on every release run** (e2e end 20.7 to 14.8; with OPT-E1/E2/B1 and LOOK239 the e2e job is about 4-5 min, then the run ends with lifecycle at about 11.5: -9 min). Coverage risk: none. Confidence: medium (workflow plumbing, record scripts read job ids).

### OPT-E3. Load once per mode, resize for widths; layout walk once per screen (group A)
- Files: `ux-card-title.spec.ts`, `analytics-legacy.spec.ts`, `registry.spec.ts`, `runners-images-doctor.spec.ts` (and the same pattern in `repositories-panes.spec.ts`, `pool-jobs.spec.ts` if the agent finds it).
- Change: (1) ux-card-title: per theme open `overview` once per mode and loop `setViewportSize` over 360, 393, 1300 (exactly what `ux-routes.spec.ts` does per mode); 36 loads to 12. (2) analytics-legacy: one test per path, loop widths with `setViewportSize` + the scrollWidth check, keep the console/404/pageerror listeners for the whole test; 18 loads to 6. (3) registry.spec.ts:40 and runners-images-doctor.spec.ts:124 call `expectDomLayout` inside a loop over widths, but `expectDomLayout` (scripts/design/dom-layout.ts:547, `measureDomLayout` walks `LAYOUT_WIDTHS` = 360, 393, 1300 itself) already measures all three widths: the walk is done 3 times per screen with the same result. Keep the 3 per-width tests (h1, axe at that width) and run `expectDomLayout` only in the 1300 px test of each screen, the three widths still measured.
- Saved (M for the walk, E for loads): registry walk 0.65 s x 16 skipped = 10.4 worker-s (M: file 44.7 s to 23.6 s with walk and idle removed together; walk alone 15.7 s / 24); runners-images-doctor about 9 (E); card-title 24 loads x 0.9 s = 22 worker-s (E, from 6.0 s / 6 loads in CI); analytics-legacy 12 loads x 1.1 s = 13 (E). Total about 55 worker-s = **0.23 runner-min** (shard 3 wall -10 s: card-title 35 s and analytics-suggestions group end it).
- Coverage risk: very low. A page loaded at 360 px and then resized is not the page loaded at 1300 px; ux-routes already accepts that for every route and measure. The same assertions and widths run. Confidence: medium-high.

### OPT-F1. Playwright browser cache: install only the headless shell (group C)
- File: `ci.yml` "Install Playwright browser" step (`playwright install chromium`) and the cache path. Config has no `channel`/`headless: false`, so specs launch `chromium_headless_shell`; the full Chromium (about 60% of the 293 MB cache) is unused. Change to `pnpm exec playwright install --only-shell chromium` (and bump the cache key suffix so the main cache is rebuilt).
- Saved: E, restore 7-8 s at 50 MB/s to about 3-4 s: 4 s x 4 shards = 16 runner-s = **0.27 runner-min**. Risk: none for assertions; if a spec ever needs headed Chromium the run fails loudly. Confidence: medium (verify with `ls ~/.cache/ms-playwright` in a run).

### OPT-D1. Fake the clock for the polling waits (group D)
- Files: `pool-change-progress.spec.ts` (3 tests, 5.4-5.8 s each), `jobs-doctor.spec.ts:114` (4.0 s; POLL_MS 3000), `flows-machines.spec.ts:14` (3.3 s; joinPollMs 2000), `exports-stop.spec.ts` add-runners tests, `pool-name.spec.ts:87`.
- Change: `await page.clock.install()` before `goto`, then after each `current = FRAMES.x` (or answer change) `await page.clock.runFor(1000)` (3000 / 2000 for Doctor and join) instead of waiting real time; expectations stay as they are.
- Saved (E): pool-change-progress 3 x 3 s = 9 worker-s, jobs-doctor 2.8, flows-machines 1.5, exports-stop and pool-name about 5 = about 18 worker-s = **0.08 runner-min**. Risk: low-medium (fake timers change `Date`; the specs compare no dates; revert per test if a spec is flaky). Confidence: low-medium. Low value; do last.

### OPT-E4 (optional). Four shards to three, after the above (groups B and C, sequential)
- Arithmetic (E): after LOOK239 + OPT-E1/B1 the gating work is about 2,230 - 450 - 70 = 1,700 worker-s; setup per shard 61 s - OPT-E2 20 s - OPT-F1 4 s = 37 s. 4 shards: 1700 / 16 + 37 = 143 s wall, 4 x 143 = 9.5 runner-min. 3 shards: 1700 / 12 + 37 = 179 s, 3 x 179 = 8.9 runner-min. Saves **0.6 runner-min**, +36 s wall (invisible once OPT-C1 puts e2e off the critical path). Change `--shard "$SHARD/4"` and the matrix `[1,2,3,4]` in ci.yml, plus `test_ci_tiers.py` lines 78/109 which hard-code 4. Only worth it if runner-min matters more than 36 s.

### Overlap, not recommended
- Merging the 16 ux-routes slices: M overhead 24 s for the run (1.5 s/slice); going to 4 slices saves 12 x 1.5 = 18 s of wall in total, 0.07 runner-min and coarsens balance. Skip. (Playwright cannot take two `--shard` fractions in one invocation.)
- Duplicated coverage with unit tests (both locations cited): `e2e/tests/web-console/help.spec.ts:71` (`an address that is not a topic says so`, asserts h1 "No such topic") equals `apps/controller-console/src/screens/help/Help.test.tsx:112` (same route class, `HELP_WORDS.notFoundTitle` h1 plus text). Removing the e2e test saves 0.8 s. `help.spec.ts:59` (search filter) has a unit twin at `Help.test.tsx:97` but the e2e also asserts exactly 1 link remains (`toHaveCount(1)`) which the unit does not, so only move it after adding that assertion to the unit test. `help.spec.ts:86/101` (Slots term, Escape) vs `Help.test.tsx:187`: the e2e covers real navigation to `#slots` and real focus, keep. Total saving under 2 s = **0.01 runner-min** (group E: `help.spec.ts` + `Help.test.tsx`). Not worth a task alone.
- `ux-guards-selftest`, `design-layout-fields`, `dom-layout-section-gap-selftest` (about 55 tests, 10 s): they run the guards on synthetic pages, need a browser, no unit twin. Keep.
- The `e2e test times` aggregator job (4-8 s) and artifact uploads (0.1-0.6 MB): negligible.

### Ranked summary

| id | item | group | runner-min / run | wall | basis |
|---|---|---|---|---|---|
| OPT-E1 | no-dwell settle instead of networkidle | A | 1.9 | -30 s per shard | M samples + E count |
| OPT-E2 | fix deb cache fallback (apt) | C | 1.3 (2.5 with the outlier seen) | -20 s (-7 min on a bad run) | M |
| OPT-B1 | fullyParallel + planner + weights | B | 0.5 after LOOK239 (8.5 if before) | -4.4 min if before | M local, E CI |
| OPT-C1 | e2e starts without waiting for lint on release runs | C | 0 | -5.9 min per release run | M timeline |
| OPT-E4 | 4 shards to 3 (optional) | B+C | 0.6 | +36 s | E |
| OPT-F1 | install only the headless shell | C | 0.27 | -4 s | E |
| OPT-E3 | load once, layout walk once | A | 0.23 | -10 s on shard 3 | M + E |
| OPT-D1 | fake clock for poll waits | D | 0.08 | -3 s | E |
| OPT-E5 | drop Help e2e twin | E | 0.01 | 0 | M |

Total (counting B1 at the LOOK239-independent value, E4 included): 1.9 + 1.3 + 0.5 + 0.6 + 0.27 + 0.23 + 0.08 + 0.01 = **4.9 runner-min per full run**, and **-5.9 min wall** on release runs from OPT-C1 (about -9 min with all items and LOOK239). With the 444 s apt outlier averaged in, OPT-E2 is worth 2.5 and the total 6.1. The e2e suite is about 19-39 runner-min per run today; the two poles in LOOK239's files (a11y 646 s, action-bar 232 s, bulletin 502/221 s) are 88% of the avoidable time, which is why the items outside them are small.

## (d) Learnings for the plugin (any project)

1. A cache with a silent `|| fallback` is not a cache: log the miss loudly. Here a restored `.deb` cache hit and failed in 4 of 4 shards and nobody saw it for weeks because the fallback worked. Print `::warning::` on every fallback and have a check that counts them.
2. `waitForLoadState('networkidle')` costs a fixed 500 ms per load; a test suite with 1,000 page loads pays 8 minutes of worker time for it. Track in-flight requests and wait for zero on two consecutive animation frames; keep real `networkidle` only where the quiet window is the evidence.
3. Serial-by-file execution turns the longest file into the job's duration. If tests are isolated (no shared server state, no `beforeAll`), turn on fully parallel mode and balance by test seconds divided by workers, not `max(longest file, sum/workers)`. Check a planner's weights against the real run each time the suite grows: the weights here were 3x off for the biggest file and missing for 44% of files, so the "balanced" shards were 129 s to 651 s.
4. `needs:` waits for completion even with `always()`; a job that must not wait for a slow sibling (lint) cannot name it in `needs`. Split into two callers of one reusable workflow when a gate applies to some runs only, and put the start time of every job on the run timeline when you audit: the 6-minute idle gap before e2e was invisible in per-job durations.
