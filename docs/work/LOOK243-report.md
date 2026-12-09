# LOOK243 CI test audit (report)

Status: DONE. Branch `LOOK243-ci-test-audit` from origin/main 08c4da43. Research only: no product code, test or workflow changed, no PR.

Appendices with full evidence: `LOOK243-find-go.md`, `LOOK243-find-e2e.md`, `LOOK243-find-other.md` (their item ids GO-n, OPT-E1.., OPT-A.. map to the OPT ids here).

Summary: 33 coverage-neutral items, about **49.6 runner-min saved per full CI run** out of a ~125 runner-min baseline (about 40%). Of that, about 13 runner-min is measured and the rest is estimated. The wall clock of a release run drops from ~21 min to about 12-13 min; most of that comes from OPT-1 (the `needs:` wait) plus OPT-2 and OPT-3. Four more items need an owner decision, because each changes what is checked or how. They are listed separately and not counted.

## Method
- Timings: GitHub REST API (`gh api`). Job and step durations come from the 150+ green CI runs since 2026-11-28 (n is given per row). Job logs were read for 3 full green runs: 48142900269 (every lane ran), 48161697521 (CRSP744-integration) and 47775966256.
- Artifacts (`ci-e2e-times-*`, `ci-run-times`, `ci-go-test-times-*`) could not be downloaded, because the cloud proxy refuses the blob.core.windows.net redirect. Per-test data comes from the job logs instead: the 20-slowest lists of go-test-summary, and the Playwright line reporter timestamps, which give per-file and per-test gaps.
- Local measurements were taken on 4 cores (the same as an ubuntu-latest runner) with go1.27.4 -race, vitest, Playwright and pytest. They ran in throw-away copies under the scratchpad, and the repo was left clean. Each figure below says **M** (measured), **D** (derived from CI log timestamps) or **E** (estimated, with the arithmetic).
- Go figures come from run 48142900269, which was about 12% slower than the 70-run median. They are scaled ×0.88 below.
- The brief says 6 e2e shards; ci.yml has 4 (`matrix.shard: [1,2,3,4]`). The brief says DL-125 leaves 3,650 tracked paths mapped to no target. `area_select.py --unmapped` finds 0 unmapped files in `ci-areas.json` (5,535 tracked: 2,382 go, 1,719 docs, 1,009 web, 147 run_everything, the rest smaller areas). The `affected_targets.py` map that DL-125 refers to is not in this repo, so the lifecycle lanes run on every release PR whose inputs changed (76 of 76 sampled).

## (a) Baseline

### Per job (green runs since 2026-11-28, minutes)

| Job | n | median | max | Main steps (median) |
|---|---|---|---|---|
| base image amd64 (build only) | 87 | 14.8 | 29.1 | llvm layer 7.9 (min 2.0), browsers layer 2.3, windows-packaging 1.3, layer checks 1.0 |
| lifecycle / windows arm64 | 76 | 10.0 | 15.3 | MSI build 3.4, lifecycle steps 5.0 |
| e2e shard 1 | 64 | 9.9 | 16.0 | gating 8.1 + Bulletin guards 4.3 |
| e2e shard 2 / 3 / 4 | 64-74 | 8.7-8.9 | 13.7-19.1 | gating 8.1 |
| Go tests (race) 1 / 2 / 3 / 4 | 65-75 | 7.1 / 6.7 / 7.8 / 8.4 | 11.6 | go test 6.2 / 5.8 / 7.0 / 7.5 |
| Go tests (windows-latest) | 58 | 7.7 | 10.2 | go test 7.1 |
| lifecycle / windows x64 | 76 | 7.4 | 10.5 | MSI build 3.8, lifecycle steps 2.2 |
| base image arm64 (build only) | 88 | 7.1 | 8.8 | llvm layer 5.9 (min 1.9) |
| lint | 95 | 6.4 | 8.5 | golangci-lint 2.4 (55.6 s of it builds the linter), Go lint GOOS=windows 1.8, web lint 0.5, CI pytest 0.5 |
| Go tests (macos-latest) | 65 | 5.8 | 13.2 | go test 5.2 |
| codegen and types | 100 | 4.7 | 6.6 | codegen drift 2.0 (94 s compiling `go tool` binaries), type check 1.3 |
| web tests and lifecycle conformance | 64 | 3.6 | 5.5 | vitest + guards 2.1, conformance 0.6 |
| build / 6 Go targets + web console | 105 | 1.4-2.3 each, ~10 total | 5.1 | |
| small jobs (decide, carry, records, verify, aggregates) | | < 0.4 each | | |

- Full run (every lane): 99-161 runner-min, median ~125.
- Release-run wall clock: ~21 min (48161697521: 20.9, 48030082014: 22.0, 47742358417: 20.8).

### Per suite

| Suite | Size | CI cost per full run | Notes |
|---|---|---|---|
| Go linux -race | 4 shards: 1,178 / 1,205 / 1,218 / 1,636 tests, 174 packages | ~30 runner-min, slowest shard 7.5 min (10.3 in run 48142900269) | Package seconds are only 20-50% of the step; the rest is compile, link, the 1 s race exit sleep and chunk overhead. 0 `t.Parallel()`, 11 `time.Sleep`. Max/mean shard 1.37 |
| Go windows / macos (OS-only packages) | 2,624 / 2,616 tests, 60 packages | 7.7 + 5.8 min | Dominated by cold compile and chunk overhead (12 chunk runs, ~6 s each) |
| vitest | 297 files, 2,907 tests | 2.1 min step | About 1.37 s of isolation startup per file, which is more than all the test code (M) |
| pytest | 198 tests | 10.4 s of tests in a 28 s step | Mostly install; nothing slow |
| Playwright e2e | ~2,290 tests incl. Bulletin pass; 4 shards x 4 workers | 19-39 runner-min | a11y.spec.ts (646 s serial in one worker) and the Bulletin trio (549 tests, 8.4 min on 3 workers) are the poles; both belong to LOOK239. Per-shard setup averages 61 s |
| Base image | amd64 + arm64 | ~22 runner-min | The llvm layer rebuilds on almost every run (below) |
| Windows MSI lifecycle | x64 + arm64 | ~17.4 runner-min | 3 MSIs built one after another, 37-40 s each, plus a cold `go build` |

### Critical path of a release run (48161697521)
- build is done at 3.0 min, but all 4 e2e shards start at 8.9 min and the base image starts at 8.0.
- Cause: `e2e-shards` and `image` list `lint` and `types` in `needs:`. `needs` waits for those jobs to finish whatever the `if:` says, so a release run (which ignores the lint/types result) still waits for lint, which ends at 8.8.
- The comment at ci.yml:905 says the opposite.
- The tail of the run is then e2e shard 1 (ends at 20.8) or base image amd64 (ends at 22.9 in 48142900269).

### Slowest 30 tests and slowest 10 files, per suite (with why)

**Go (-race, CI log of 48142900269).**

Slowest tests:
- guards TestGuardNoConflictMarkers, 17.3 s: it reads 826k lines and runs 3 regexps on each line.
- packaging/hooks TestForkGuardFailsForkedPullRequestJob, 16.8 s: it runs `go build` of crsp inside the test.
- About 20 store, backup, cmd/crsp, api, listenaddr and hooks tests of 3.5-8.7 s each: every one opens a fresh SQLite DB and runs about 52 migrations. Some then also go Down and Up again.
- machines TestControllerJoinsItsOwnAgent..., 6.9 s and 6.3 s: a live controller and agent in-process.
- agent TestAcceptingReportAndCPUCap..., 5.1 s: real 20 ms policy ticks.
- backend/sys TestRunReturnsOnCancel..., 4.0 s: a 3 s context deadline waited out by design.
- consolepath TestNoStrayConsolePath, 4.2 s: full-mode go/parser over every file.

Across the whole suite, 460 store opens at 2.0 s each are 930 s of the 1,224 s total test time (M).

Slowest packages (sum of chunks): store 288 s, scheduler 135, api 82, cmd/crsp 66, settings 53, hooks 50, backup 41, audit 31, insights/collect 31, registry/records 29. All have the same cause: one migrated DB per test.

**vitest.**

Slowest files:
- wizards.test.tsx, 9 s.
- GetReady.test.tsx, 7 s. It includes a dead `findBy(...).catch()` that waits the full 5 s timeout.
- MachinePolicy.test.tsx, 6.5 s. It waits 2.7 s of real time for a poll.

Everything else is under 4 s. The suite cost is per-file isolation startup, not test bodies.

**pytest.** The slowest tests are about 1.6 s each: repository scans and git subprocesses. 15 subprocess tests total about 8 s. Nothing actionable on its own.

**Playwright (LOOK239 files excluded).** Slowest files:

| File | Serial s | Tests | Why |
|---|---|---|---|
| design-layout | 120 | 91 | goto + `networkidle` + 3-width walk per test; the file runs serially in one worker |
| ux-keyboard | 99 | 74 | route walks |
| offline-internet | 67 | 74 | |
| registry | 61 | 25 | the 3-width layout walk is repeated 3 times per screen |
| runners-images-doctor | 43 | 28 | |
| analytics-layout | 40 | 39 | |
| ux-card-title | 35 | 6 | 36 page loads where 12 would do |
| repositories-panes | 35 | 15 | |
| analytics-legacy | 27 | | |
| choice-align | 27 | | |

Slowest tests are 3-6 s each. The causes:
- `networkidle` costs a fixed 500 ms per load.
- Real 1-3 s poll waits: pool-change-progress, jobs-doctor, flows-machines.
- Cold browser start for the first test of each worker.

There is no `waitForTimeout`, no serial describe and no `beforeAll`, and no `timeout:` is hit on the happy path.

## (b) Ranked list (runner-min saved per full CI run)

Every item keeps the same checks. The ID is the order to read, the group is the agent that owns the files (see the group table below). "Wall" is the effect on a release run's end-to-end time.

| ID | Suite | What | Runner-min | Wall | Basis | Group |
|---|---|---|---|---|---|---|
| OPT-1 | CI structure | Release runs: e2e shards and base image stop waiting for lint/types | 0 | **-5.9** | M (timeline) | G1a |
| OPT-2 | Base image | Store the llvm layer by key and skip rebuild + `load` | 10.8 | -1 to -7 (tail after OPT-1) | D/E | G1a |
| OPT-3 | Go | One migrated DB template per process (`OpenForTests`) | 7.7 | -2.4 on slowest shard | M (A/B) | G2 |
| OPT-4 | Go | Chunked packages: build the test binary once | 5.1 | -1.8 | D | G3 |
| OPT-5 | Go/Node cache | Per-family cache keys with a time bucket | 4 (2-6) | -1 | E, low confidence: measure first | G4 |
| OPT-6 | Windows MSI | Build MSIs in parallel, set up WiX once | 3.9 (7.8 billed) | -1.2 | E from M per-build | G9 |
| OPT-7 | All workflows | setup-go uses the go.mod toolchain (1.27.4) directly | 3.5 | -0.3 | E, low confidence | G12 (last) |
| OPT-8 | e2e | Replace `networkidle` with an in-flight-request settle | 1.9 | -0.5 per shard | M samples + E count | G5 |
| OPT-9 | vitest | `isolate: false` for web and ui, shared cleanup | 1.5 | -1.5 (web-tests) | M (200 → 95 s) | G7 |
| OPT-10 | e2e | Fix the `.deb` cache that falls back to apt every time | 1.3 (2.5 incl. outliers) | -0.3 (-7 on a bad mirror) | M | G1b |
| OPT-11 | Go | Run chunks 3 at a time (after OPT-3 and OPT-4) | 1.3 | -0.6 | M (-p 1 vs -p 4) | G3 |
| OPT-12 | Go | Windows/macOS: run chunked packages whole (no -race there) | 1.2 | -0.6 | D | G3 |
| OPT-13 | lint | Cache the golangci-lint binary and reuse it for the Windows pass | 1.2 | -0.9 | M (55.6 s) | G1b |
| OPT-14 | Go | `go mod verify` once per workflow (lint), not in race shards and web-tests | 1.1 | -0.3 | E | G1b |
| OPT-15 | tray-smoke | Map tokens.css + packaging/autostart to the go area, then drop the duplicate window tests | 1.0 | -0.6 (Windows leg) | M | G10 |
| OPT-16 | e2e | Four shards to three (optional; after OPT-8, 17, 22) | 0.6 | +0.6 | E | wave 2 |
| OPT-17 | e2e | `fullyParallel: true` + planner cost model + fresh weights (after LOOK239) | 0.5 | -0.2 | M local | G6 |
| OPT-18 | lint | eslint in parallel, content-hash cache | 0.4 | -0.4 | E | G1b |
| OPT-19 | Go | Link test binaries with `-ldflags='-s -w'` | 0.35 | -0.1 | M per link | G3 |
| OPT-20 | Go | Repo-scan guard tests: `ImportsOnly` / `bytes.Contains` pre-check | 0.35 | 0 | E | G11 |
| OPT-21 | build | `build.yml` `targets` + `upload` inputs | 0.3 (+6.7 when installer-unix runs) | 0 | M | G8 (+ caller in G1b) |
| OPT-22 | e2e | Install only the headless shell | 0.27 | -0.1 | E | G1b |
| OPT-23 | pytest | Cached pip install, no extra `go mod download` | 0.25 | 0 | E | G1b |
| OPT-24 | e2e | Load once per mode, resize for widths; layout walk once per screen | 0.23 | -0.2 | M + E | G5 |
| OPT-25 | Go | Conflict-marker guard: first-byte filter before the regexps | 0.22 | -0.1 | M (8.0 → 1.5 s) | G11 |
| OPT-26 | workflows | Delete no-op windows-msi-check.yml and stub package-windows.yml | 0.2 | 0 | M | G10 |
| OPT-27 | website | Drop 3 commands that types/lint/web-tests already run | 0.15 | 0 | M | G10 |
| OPT-28 | vitest | Remove the dead 5 s `findBy().catch()`; fake timers for the poll | 0.1 | -0.05 | E | G7 |
| OPT-29 | Go | backend/sys: 3 s deadline down to 1 s | 0.1 | 0 | E | G11 |
| OPT-30 | e2e | Fake clock for the 1-3 s poll waits | 0.08 | -0.05 | E | G5 |
| OPT-31 | e2e | Drop the Help e2e test that has an exact unit twin | 0.01 | 0 | M | G5 |
| OPT-32 | Go | Rebalance shards and chunks from fresh numbers; self-updating weights | 0 | -1.5 to -2.8 | D | G3 (after OPT-3/4) |
| OPT-33 | web-tests | Lifecycle conformance build in the background of vitest | 0 | -0.4 | E | G1b |
| | | **Total** | **~49.6** | **~21 → ~12-13 min** | measured ≈ 13 | |

Per push to main, not per PR run (release.yml): OPT-34 merges the 12 short packaging jobs into 2 (one macOS, one ubuntu). About 3.3 runner-min per merge (E), of which about 1 is macOS. Group G13.

### Item details

**OPT-1 Release runs do not wait for lint/types.**

Files: `.github/workflows/ci.yml` (jobs `e2e-shards`, `image`, `e2e`, `e2e-times`, `carry-ok`, `pass-records`), a new `.github/workflows/e2e-shards.yml` (and `image-build.yml` if `image` gets the same split), and `scripts/ci/test_ci_workflow_records.py`.

Change:
1. Move the e2e shard steps (matrix inside) into a reusable workflow (`on: workflow_call`).
2. Call it twice from ci.yml:
   - `e2e-shards` keeps today's `needs: [decide, carry, build, lint, types]` and adds `release != 'true'` to its `if:`.
   - `e2e-shards-release` gets `needs: [decide, carry, build]` and `if: release == 'true' && <rest as today>`.
3. Do the same for `image`.
4. Every consumer of `needs.e2e-shards.result` reads either result: the `e2e` aggregate, `e2e-times`, the `carry-ok` ignore list and the record tests.
5. Fix the comment at ci.yml:905.

Saving: wall -5.9 min on every release run (M). In 48161697521 the e2e shards would start at 3.0 instead of 8.9. Runner-min 0. When lint fails on a release run the e2e shards still run, which is already the documented intent.

Coverage risk: none (same jobs, same steps).

Alternative considered: split lint and types into 7 parallel parts behind aggregate jobs. That gives about -5.3 wall but costs +2.5 runner-min, so it is not chosen.

**OPT-2 llvm layer stored by key.**

Files: `.github/workflows/ci.yml` (image job, steps "docker build llvm layer" and "llvm layer tools run as the job user"), `.github/workflows/base-image.yml`, `scripts/ci/image_key.py` and its test `scripts/ci/test_image_key.py`.

Evidence (D):
- The llvm layer step takes a median of 7.9 min on amd64 and 5.9 min on arm64. The minimum over 132 runs is 2.0 and 1.9.
- The log of 48142900269 shows every step of the layer rebuilt: a 150 s download and extract, then "exporting layers 261 s" and "sending tarball 59 s" for `load: true`.
- Its `cache-to` is written only on `refs/heads/main`. Main pushes are skipped by `same_tree_gate.py`, so the `llvm-<arch>` gha scope is almost never refreshed and is evicted.

Change:
1. Extend the ghcr "stored tools stage" mechanism (CRSP323) to the llvm layer:
   - `image_key.py key --layer llvm` hashes the tools key plus `images/layers/llvm/**`.
   - `base-image.yml` builds and pushes `base-<arch>-llvm:<key>`. Add `images/layers/llvm/**` to its paths; it already runs weekly on a schedule.
   - ci.yml looks the key up. On a hit it skips the build and the `load`, and pulls the stored image for the job-user check, so the check still runs on the same image.
   - On a miss it builds exactly as today.
2. Optional, if the pull is slow: run the job-user check as the last `RUN` under the job user inside the Dockerfile, which keeps the same assertion with no `load`.

Saving: 7.9 + 5.9 − about 3 (pulls and checks) ≈ 10.8 runner-min (E). After OPT-1 the image amd64 job (~15 min) becomes the run's tail, so OPT-2 is what lets OPT-1's wall saving show.

Coverage risk: none. The image digest is the same and the same check runs on it; a miss builds as today.

**OPT-3 Template DB.**

Files: `apps/controller/internal/store/store.go` (`OpenForTests`) and `querycount.go` (`OpenCounted`).

Change:
1. Behind a `sync.Once`, build one migrated DB per process with `openPath` and `Close()`, and read its bytes.
2. `OpenForTests` writes those bytes into the empty data dir, then calls `openPath`; its migrate becomes a no-op Up.
3. If the template build fails, fall back to the current path.
4. Leave `store.Open` (fsync) and the `Test*Migration*` Down/Up tests unchanged.

Measured A/B on 11 packages, with the same 996 tests passing: 708 s → 288 s.

Saving: 8.7 runner-min in run 48142900269, ≈7.7 at the median. The slowest shard drops by 2.4 min.

Coverage risk: none. The schema is the same; a broken migration fails the template and therefore every test; migrations from empty are still run by `TestIntegrationMigrationsDownAndUp` and by the template build. notify and debugaccess already do this privately.

**OPT-4 Chunk binary once.**

File: `scripts/ci/go-test.sh` (chunk loop, about lines 96-108).

Problem: `go test -timeout 10s -list '.' "$pkg"` runs without `"$@"`, so it builds a non-race copy of the whole dependency tree. The first chunk of every shard costs 72-110 s against 3-21 s for the others (D).

Change, step 1: pass `"$@"` to `-list`. This alone saves about 4 runner-min.

Change, step 2:
1. Build `go test "$@" -c -o $tmp/<pkg>.test` once per package.
2. Get the test list from `<bin> -test.list '.'`.
3. Run each chunk through `go tool test2json -p <pkg> -t <bin> -test.v=test2json -test.timeout 60s -test.run <re>`, from the package dir.
4. Pipe the output into the existing summary.

Saving: 538 s → 192 s per run = 5.8 runner-min, ≈5.1 at the median.

Coverage risk: none (same `-run` sets, same -race, same 60 s limit per chunk).

**OPT-5 Cache freshness.**

Files: `.github/actions/go-cache/action.yml` and `.github/actions/pnpm-cache/action.yml`.

Problem: the key is `go-<os>-<arch>-<hash go.sum>`, saved on main only. The first writer wins and the entry is never refreshed until go.sum changes. Since the last go.sum change, 87 of 159 test binaries depend on changed code. Symptoms:
- Cross builds take 57-80 s against 17 s for linux-amd64.
- Codegen spends 94 s compiling `go tool` binaries.

Change: input `family` (build, lint, types, test) and key `go-<family>-<os>-<arch>-<hash>-<yyyy-ww>`, with prefix `restore-keys`. Main saves once per week per family. Watch the 10 GB cache budget (about 0.7 GB per entry).

Measure first: add a `go test -race -run '^$'` timing step on a PR, once with a fresh cache and once without.

Saving: counted at 4 (E, range 2-6).

Coverage risk: none (cache only).

**OPT-6 MSI in parallel.**

Files: `installer/controller/build.ps1` (add `-SkipSetup`), `scripts/lifecycle/fetch-packages.ps1`, `.github/workflows/installer.yml` and `lifecycle.yml` (call sites).

Change:
1. Run genart, `dotnet tool restore` and the 3 `wix extension add` calls once per job.
2. Build the 3-4 MSIs with `ForEach-Object -Parallel`, each into its own `-Out`.
3. Download the previous release MSI in the same block.

Saving: about 70 s per lifecycle lane and 85 s for installer msi amd64, so 3.9 Windows runner-min (E).

Coverage risk: none (same MSIs, same steps).

**OPT-7 setup-go pin.**

Files: every workflow with `actions/setup-go` (about 20 jobs).

Problem: `go-version-file: go.mod` installs 1.27.0, and the first `go` command then downloads go1.27.4.

Change:
- Set `go-version: 1.27.4`.
- Add a pytest in `scripts/ci/` that fails when the workflow value differs from the `toolchain` line of go.mod.

Saving: 3.5 (E, low confidence: it depends on the hosted tool cache).

This touches every workflow file, so it runs last (G12).

**OPT-8 networkidle replacement.**

Files: a new `e2e/tests/web-console/settled.ts`, `ux-guards.ts` (`settle` and `openRoute`), `fixtures.ts` (`openFolds`, and the mock `install()` so the tracker attaches for every spec), and the call sites in design-layout:399,607, registry:39, analytics-legacy:50, repositories-panes:62, runners-images-doctor:114, pool-jobs:53, perf:88, runners-table-layout:24, notifications:200 and ux-queue-rows:23.

Change: count `request` / `requestfinished` / `requestfailed` per page. Settle when the count is 0 on two checks in a row, two animation frames apart, and fall back to `networkidle` after 5 s.

Keep `offline-internet.spec.ts:43` on `networkidle`, because its 500 ms quiet window is the evidence that no request leaves the origin.

Measured: 0.35 s saved per load in ux-routes slices (69 → 50 s), and offline-internet 67 → 30 s.

Saving: 1.9 runner-min (M samples, E count).

Coverage risk: no assertion is removed. Verify with 3 green full runs, and `ux-guards-selftest.spec.ts` must stay green.

**OPT-9 vitest isolation off.**

Files:
- `apps/controller-console/vitest.config.ts` and `packages/ui/vitest.config.ts`: `isolate: false`.
- The shared setup (`src/testing/setup.ts`, plus one for ui) gets an `afterEach` that cleans up and restores timers, globals, mocks and storage.
- The leakers go into a separate isolated project until fixed: themeInit.test.ts, TimeOfDayPicker.test.tsx, Machines.test.tsx and FilterBarFold.test.tsx.

Measured locally: 200 s → 95 s.

Saving in CI (E from that ratio): web-tests drops from 3.6 to about 2.1 min, 1.5 runner-min.

Gate: 3 green runs with `--sequence.shuffle`.

Coverage risk: none (same tests and assertions).

**OPT-10 .deb cache.**

File: ci.yml step "Install Playwright system packages (cached .deb files)".

Problem: in all 4 shard logs the step prints `E: Unable to fetch some archives` and falls back to `apt-get update` plus a 35 MB download: 12-41 s per shard, and 444 s once (M).

Change:
1. First, a dispatch debug step prints `apt-get install -s --no-download` to name the missing archive.
2. Then fix it by caching `/var/lib/apt/lists` together with the debs, or by two `dpkg -i` passes.
3. Turn the silent fallback into a `::warning::`.

**OPT-11, 12, 19, 32 (G3, `scripts/ci/go-test.sh`, `go-tiers.mjs`, `go-tiers.json`, `go-test-summary.mjs`, `test_ci_tiers.py`).**
- **OPT-11:** run the chunk jobs from the prebuilt binaries, 3 at a time (`xargs -P 3`); the longest chunk is about 30 s after OPT-3. Run CI three times before relying on it.
- **OPT-12:** when `GO_TEST_OS_ONLY=1`, `chunks` prints nothing and the slow packages join the 60 s tier. Chunking exists only because of -race timeouts.
- **OPT-19:** add `-ldflags='-s -w'` to the `go test` calls; link time drops about 20% (M). Race reports still carry function names.
- **OPT-32:** after OPT-3 and OPT-4, regenerate `seconds` from the go timing artifacts, add a per-invocation cost (about 8 s per chunk, 2.5 s per package) and split chunks greedily by per-test time instead of modulo. Today's seeds are stale: store is listed at 126 s and really takes 288.

**OPT-13, 14, 18, 22, 23, 33 (G1b, `ci.yml` steps, `package.json` lint scripts).**
- **OPT-13:** cache `~/go/bin/golangci-lint`, keyed by linter version + Go version + OS + arch, restored everywhere and saved on main. Use `install-mode: none` on a hit, and reuse the same binary for the GOOS=windows pass.
- **OPT-14:** drop `go mod verify` from go-race (ci.yml:435) and web-tests (500); keep it in lint (320) and types (377).
- **OPT-18:** run `pnpm -r --parallel lint` and `eslint --cache --cache-strategy content` with an actions/cache.
- **OPT-22:** `playwright install --only-shell chromium`, with a new cache key.
- **OPT-23:** setup-python with pip cache for pytest.
- **OPT-33:** build `crsp-lifecycle-test` in the background while vitest runs, and check both exit codes.

**OPT-15 (G10).** Order matters:
1. First add `packages/ui/src/tokens.css` and `packaging/autostart/**` to the `go` area in `scripts/delivery/ci-areas.json`.
2. Then delete the "Window unit tests (TRAY7)" step from `tray-smoke.yml`. The same packages run in go-race and test-os.

Without step 1, coverage would drop for PRs that touch only tokens.css.

**OPT-16.** Four shards to three: change `--shard "$SHARD/4"` and the matrix in ci.yml, plus `test_ci_tiers.py` lines 67-110.
- Saving: 0.6 runner-min, but wall +0.6 min.
- Do it only after OPT-1, 8, 17 and 22, as a wave-2 task when G1b and G3 have merged.

**OPT-17 (G6, after LOOK239 merges).**
- `playwright.config.ts`: add `fullyParallel: true`.
- `scripts/ci/e2e_plan.py`: `files_wall = sum/WORKERS`, `SLICE_OVERHEAD` 1.5.
- `scripts/ci/e2e-weights.json`: refresh it. a11y is weighted 223 s but really takes 646; 29 of 66 files have no weight.

Measured locally: the 815 non-excluded tests take 5.7 → 4.9 min, all passing.

If LOOK239 does not land, this item is worth 8.5 runner-min instead.

**OPT-20, 25, 29 (G11, Go test files).**
- **OPT-25:** in `guards/conflict_markers_guard_test.go:104-114`, skip lines whose first byte is not `<`, `=` or `>`. All three patterns are anchored at `^` and start with one of those bytes, so the matches are identical (M).
- **OPT-20:** in `consolepath/consolepath_test.go`, `registry/core/notelemetry_test.go`, `addresses/guard_test.go` and `audit/words_scan_test.go`, use `parser.ImportsOnly` / `SkipObjectResolution` where only imports are read, and a `bytes.Contains` pre-check before a regexp. Same file set, same predicates.
- **OPT-29:** `backend/sys/waitdelay_test.go:88`, 3 s deadline down to 1 s. The assertion is `took <= 30 s` and needs only a started child.

**OPT-21 (G8: `build.yml`, `installer-unix.yml`).**
- Add a `targets` input (default: all six). installer-unix passes `["linux-amd64","darwin-arm64"]`, the only two it downloads.
- Add an `upload` input. G1b sets it in ci.yml so only `crsp-linux-*` are uploaded. darwin-* and windows-* (86 MB) are never downloaded; their builds still run as the compile check.

**OPT-24, 30, 31 (G5, `e2e/tests/**` outside the LOOK239 files and the ux-routes body, plus `apps/controller-console/src/screens/help/Help.test.tsx`).**
- **OPT-24:** load once per mode, then `setViewportSize` over 360, 393 and 1300 in ux-card-title, analytics-legacy and registry:40 / runners-images-doctor:124. `expectDomLayout` already walks all 3 widths, so call it once per screen.
- **OPT-30:** `page.clock.install()` and `runFor` in pool-change-progress, jobs-doctor:114, flows-machines:14, exports-stop and pool-name:87.
- **OPT-31:** `help.spec.ts:71` duplicates `Help.test.tsx:112`.

**OPT-26, 27 (G10).**
- **OPT-26:** windows-msi-check.yml skips every real step (its tool file is absent), and package-windows.yml failed 7 of 7 runs. Delete both, or restore the tool file.
- **OPT-27:** website.yml re-runs `pnpm --filter web typecheck/lint` and `vitest --project site`, which types, lint and web-tests already run on the same trigger (`apps/web/**`).

**OPT-28 (G7).**
- GetReady.test.tsx: delete the dead `findByRole(...).catch(() => undefined)`; the `waitFor` below it already waits.
- MachinePolicy.test.tsx: fake timers plus `advanceTimersByTimeAsync`.

### Owner groups (disjoint files; parallel unless marked)

| Group | Items | Files | Wave |
|---|---|---|---|
| G1a CI pipeline shape | OPT-1, OPT-2 | `.github/workflows/ci.yml`, new `e2e-shards.yml` (+ `image-build.yml`), `base-image.yml`, `scripts/ci/image_key.py`, `scripts/ci/test_image_key.py`, `scripts/ci/test_ci_workflow_records.py`, `images/layers/llvm/Dockerfile` (optional) | 1 |
| G1b CI steps | OPT-10, 13, 14, 18, 22, 23, 33, OPT-21 caller | `.github/workflows/ci.yml` (or `e2e-shards.yml` after G1a), `package.json` | 2 (after G1a merges: same file) |
| G2 Go store | OPT-3 | `apps/controller/internal/store/store.go`, `querycount.go` | 1 |
| G3 Go CI script | OPT-4, 12, 19 then 11, 32 | `scripts/ci/go-test.sh`, `go-tiers.mjs`, `go-tiers.json`, `go-test-summary.mjs`, `scripts/ci/test_ci_tiers.py` | 1 (OPT-11 and 32 after G2 and OPT-4 merge) |
| G4 caches | OPT-5 | `.github/actions/go-cache/action.yml`, `.github/actions/pnpm-cache/action.yml` | 1 |
| G5 e2e specs | OPT-8, 24, 30, 31 | `e2e/tests/web-console/*.ts` except a11y, ux-action-bar and ux-routes; `apps/controller-console/src/screens/help/Help.test.tsx` | 1 |
| G6 e2e planner | OPT-17 | `playwright.config.ts`, `scripts/ci/e2e_plan.py`, `scripts/ci/e2e-weights.json` | after LOOK239 |
| G7 vitest | OPT-9, 28 | both `vitest.config.ts`, the test setup files, themeInit / TimeOfDayPicker / Machines / FilterBarFold / GetReady / MachinePolicy / MachineActionsLimits tests | 1 |
| G8 build workflow | OPT-21 | `.github/workflows/build.yml`, `installer-unix.yml` | 1 |
| G9 Windows MSI | OPT-6 | `installer/controller/build.ps1`, `scripts/lifecycle/fetch-packages.ps1`, `.github/workflows/installer.yml`, `lifecycle.yml` | 1 |
| G10 small workflows | OPT-15, 26, 27 | `tray-smoke.yml`, `scripts/delivery/ci-areas.json`, `windows-msi-check.yml`, `package-windows.yml`, `website.yml` | 1 |
| G11 Go test files | OPT-20, 25, 29 | `guards/conflict_markers_guard_test.go`, the 4 scan tests in OPT-20, `backend/sys/waitdelay_test.go` | 1 |
| G13 release | OPT-34 | `.github/workflows/release.yml` | 1 |
| G12 setup-go | OPT-7 | every workflow with setup-go, plus a new pytest | last |
| wave 2 | OPT-16 | ci.yml matrix, `test_ci_tiers.py` | after G1b and G3 |

### Owner decisions (not counted: each changes what is checked or how)
- **GO-7 `GORACE=atexit_sleep_ms=0`:** about -0.9 runner-min (M: 1.05 → 0.05 s per binary). The sleep exists so that a race reported by a goroutine still running at exit is not lost. A zero-risk subset is to set it only on `-list` runs.
- **package.yml smoke of the `build.yml` binary** instead of a second build: -1.1 runner-min per Go PR, but it changes what is smoked (embedded console, version stamp).
- **Dropping -race on packages without goroutines:** about -1 runner-min. A race can come from a dependency, so it would need a transitive-import guard.
- **`t.Parallel` on the store tests:** about -0.7 runner-min and 127 functions to review. Restricting it to the 10 `Test*Migration*` tests is the safe part.

### Not worth it (measured)
- Merging the 16 ux-routes slices: 24 s of overhead in total.
- dev-standards.yml duplicate runs: they set `DESIGN_BASE`, so they are not equal to the CI runs.
- `-vet=off`: under 0.2 runner-min.
- Trimming the OS package list: under 0.3 runner-min, and it reduces OS coverage.
- The `e2e test times` job and small artifact uploads: negligible.

### Seen while measuring
Three Go tests failed in local runs under load:
- api `TestRepositoryListShowsStoredRowsWhileGitHubRefreshes`
- api `TestAcceptedPermissionsRefreshTheInstallationToken`
- images `TestCheckRunnerSetsDamagedStateAside`

They may be flaky or specific to the sandbox. They were not investigated, so this is worth a separate check.

## (c) Learnings for the luismc-delivery plugin (any project)

1. **Audit the run timeline, not job durations.** Put every job's start next to its `needs` ends. `needs:` waits for completion whatever the `if:` says, so a job that must not wait for a slow gate cannot name it. Use two callers of one reusable workflow when a gate applies to some runs only. A gate time of max(needs) belongs in every CI report.
2. **A cache with a silent `|| fallback` is not a cache.** Log a `::warning::` on every fallback and count them. Here the .deb cache missed in 4 of 4 shards for weeks.
3. **Caches saved only on main under a key that changes only with the lockfile freeze at their first save.** This is worse when main pushes are skipped by a same-tree gate, so `cache-to` never runs. Add a time bucket and a family to the key, or store built layers by content key in a registry. Watch for "min 2 min, median 8 min" on a "cached" step.
4. **Measure setup apart from test time.** Package or test seconds were only 20-50% of the Go step. Compile, link, per-process exit sleeps and per-file isolation startup (vitest, about 1.4 s per file) were the rest. Print a compile-only timing before tests.
5. **Expensive per-test fixtures belong in a once-per-process template.** Examples: a migrated DB, a built binary, a parsed tree. Count calls of the open helper with a timing wrapper; here 460 calls were 76% of the Go test time.
6. **When a package is chunked into several `-run` invocations, build the test binary once and run chunks from it.** A list pass without the run's flags silently compiles the whole tree again.
7. **Shard weights in a hand-edited JSON rot.** Here they were 2-3x off and missing for 44% of the files. Regenerate them from the last run's timing artifact, include a fixed per-invocation cost, and alert when max/mean shard time exceeds 1.25.
8. **`networkidle` costs a fixed 500 ms per page load.** Track in-flight requests instead, and keep `networkidle` only where the quiet window is the evidence.
9. **A reusable build workflow needs `targets` and `upload` inputs.** Add a guard that lists `upload-artifact` names with no matching `download-artifact`.
10. **Delete a duplicate step only after the cheaper copy's trigger paths are mapped to the full copy.** Map first, delete second.
