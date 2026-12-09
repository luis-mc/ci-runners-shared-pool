# LOOK243 Go suite findings (find-go)

Source of times: job logs of CI run 48142900269 (one full green run, 8 Dec 2026 19:31 to 19:42 UTC), plus local
measurements on a 4-core sandbox with go1.27.4 (same core count as ubuntu-latest). "measured" = I ran it;
"CI-derived" = computed from the CI log timestamps; "estimated" = arithmetic on those, shown.
Calibration: this run is slower than the 70-run median (race steps 5.9/7.4/10.3/6.5 min vs medians 6.2/5.8/7.0/7.5;
sum 30.1 vs 26.5 min). Multiply the minutes below by about 0.88 for a median run.

No product code or test was changed. Prototypes were made in a throw-away copy (`$S/copy`), never in the repo.

## (a) Baseline

| Job | Test step | Setup before step | Tests | Packages/chunk runs | Notes |
|---|---|---|---|---|---|
| race 1 | 5.9 min (354 s) | 52 s | 1205 | 43 pkgs + 5 chunks | phase 1 154 s, chunk phase 199 s |
| race 2 | 7.4 min (444 s) | 54 s | 1218 | 41 pkgs + 8 chunks | phase 1 142 s, chunk phase 301 s |
| race 3 | 10.3 min (620 s) | 57 s | 1178 | 38 pkgs + 10 chunks | phase 1 144 s, chunk phase 477 s |
| race 4 | 6.5 min (392 s) | 50 s | 1636 | 43 pkgs + 6 chunks | phase 1 110 s, chunk phase 282 s |
| windows | 4.5 min (269 s) | 36 s | 2616 | 56 pkgs + 12 chunks | first package ends 74 s after start (cold compile on D:) |
| macos | 3.6 min (218 s) | 55 s | 2624 | 55 pkgs + 12 chunks | first package ends 25 s after start |

- Shard imbalance (this run): max 620 s, mean 452 s, so max/mean = 1.37. A perfect balance saves 168 s of wall on the
  slowest shard. Over 70 runs the medians are 7.5 max vs 6.6 mean min, so about 0.9 min on a median run.
- Sum of reported package seconds per race shard is only 56 to 177 s in phase 1 and 103 to 292 s in the chunk phase, against
  steps of 354 to 620 s. The rest is compile, link, process start and the race runtime's 1 s exit sleep.
- Per-job setup is about 52 s: checkout 2 to 7 s, cache restore 10 to 15 s (708 MB), setup-go 10 s (installs go1.27.0, then
  go.mod's `toolchain go1.27.4` comes from the module cache), `go mod download` + `go mod verify` 17 to 33 s.
- Chunk phase overhead (chunk phase wall minus the sum of the chunks' own seconds): shard 1 96 s (5 chunks), shard 2 133 s
  (8), shard 3 185 s (10), shard 4 124 s (6). Total 538 s = 9.0 runner-min per run, for about 29 chunk runs.
  The first chunk of every shard costs 72 to 110 s of overhead (crsp 78 s, 72 s; api 94 s; crsp 110 s); later chunks cost 3 to 21 s.
- Local, 4 cores, warm cache, `go test -race -run '^$' ./...` (174 packages, no test body runs): 125 s. With
  `GORACE=atexit_sleep_ms=0`: 96 s. Without -race: 18 s. Cold race build of everything: 290 s (cold non-race 99 s).
  Re-link of one test binary under -race (never cached): store 2.1 to 2.9 s, api 3.5 to 4.0, scheduler 3.6, agent 3.1,
  cmd/crsp 5.1 to 9.6, hooks 2.5, notify 2.1, settings 2.5.

## (b) Slowest tests and packages, with the reason

Slowest 30 tests of this run (race shards, longest first; every shard's 20-slowest list merged). Windows and macOS lists
are in (b2).

| s | shard | test | why it is slow |
|---|---|---|---|
| 17.3 | 1 | guards TestGuardNoConflictMarkers | reads 826k lines (33.7 MB, 3708 tracked files) and runs 3 regexps on every line under -race; `sc.Text()` allocates per line |
| 16.8 | 4 | packaging/hooks TestForkGuardFailsForkedPullRequestJob | `go build` of the whole crsp binary inside the test (hooks_test.go:165 `buildCrsp`); 17.7 s on macOS, 8.1 s on Windows |
| 8.7 | 3 | store TestIntegrationReposStateMigrationKeepsPoolOn | opens a DB (all migrations), then goose Down to N, seed, Up again |
| 8.6 | 1 | backup TestKeep14DaysAndNewestGood | each backup step opens and migrates its own DB (`backup_test.go:50`), many per test |
| 7.9 | 1 | store TestIntegrationMigrationsDownAndUp | the whole Down to 0 and Up on a real SQLite file (the test's purpose) |
| 7.0 | 2 | cmd/crsp TestListAndDetailQueryCountsDoNotGrowWithOpenWork | `OpenCounted` (migrations) + seeding thousands of rows |
| 6.9 | 2 | machines TestControllerJoinsItsOwnAgentWithoutACode | live controller plus agent link in-process (not analysed in depth) |
| 6.8 | 1 | store TestIntegrationSlotLeaseMigrationKeepsHeldSlots | open + Down/Up |
| 6.5 | 3 | store TestChainDetectsFirstBrokenRow | open + audit chain writes |
| 6.4 | 2 | store TestIntegrationJobsMigrationDownAndUp | open + Down/Up |
| 6.4 | 1 | backup TestArchiveHasDbConfigManifestNoSecret | several DB opens + archive |
| 6.4 | 1 | cmd/crsp TestListReadsAtScaleUseAFixedNumberOfStatements | `OpenCounted` + seed |
| 6.3 | 2 | machines TestBuiltInAgentWaitsOutOfThePoolThenJoinsAfterAddThisPC | same family as the 6.9 s one |
| 6.2 | 2 | store TestIntegrationRunnerRouteMigration | open + Down/Up |
| 6.1 | 2 | cmd/crsp TestTimelineThroughTheLiveViewReadsOneWindow | open + seed |
| 5.9 | 3 | store TestIntegrationDropLegacyVarsMigration | open + Down/Up |
| 5.2 | 1 | backup TestRestoreChecksManifestAndBacksUpFirst | DB opens |
| 5.1 | 1 | agent TestAcceptingReportAndCPUCapOverTheLink | real in-process controller, waits for 20 ms policy ticks over a link; same 5.1 s on Windows and macOS |
| 4.9 | 3 | api TestBackupsListRunDrillRestore | DB opens (backup + restore + drill) |
| 4.8 | 2 | listenaddr TestChooseRefusals | one DB open per refusal case |
| 4.8 | 1 | backup TestCorruptBackupDeleted | DB opens |
| 4.6 | 3 | hooks TestHooksWithoutTheRuleLeaveTheDatabaseAlone | DB open (1 per test, 52 tests, 78 s local) |
| 4.5 | 2 | store TestMigrationJobRunPeaks | open + Down/Up |
| 4.4 | 1 | backup TestBackupNowAndList | DB opens |
| 4.3 | 3 | cmd/crsp TestOpenBeforeSetupGivesThePlainConsole | `store.Open` with fsync, full wiring |
| 4.2 | 2 | consolepath TestNoStrayConsolePath | parses every non-test .go file of the repo (go/parser, full mode) |
| 4.0 | 1 | backend/sys TestRunReturnsOnCancelWhenChildKeepsPipes | `context.WithTimeout(3s)` that is waited out by design (`waitdelay_test.go:88`); 4.0 s on all 3 OSes |
| 3.8 | 1 | notify TestEndpointRateNeverDrops | 70 loops x DB writes, then ticks; DB-bound |
| 3.5 | 1 | audit TestNoUpdateOrDeletePath | DB open (`audit_test.go:16`) |
| 3.5 | 4 | api TestFirstRunRestoreFromBackup | DB opens |

Local whole-suite run under -race (this machine, `-p 4`, 5242 test events, 174 packages): 390 tests take 1 s or more and
sum 1143 s of the 1224 s total test time; nearly all of them are DB-open dominated. 460 calls of the store's open path
took 930 s in total (mean 2.0 s each; store 131 calls = 257 s, scheduler 70 = 169 s, api 37 = 83 s, settings 25 = 79 s,
hooks 23 = 75 s, cmd/crsp 25 = 58 s, registry/records 15 = 52 s, collect 11 = 32 s, machinehealth 9 = 31 s, audit 10 = 27 s,
backup 12 = 23 s). The two packages that already share a migrated template (notify 61 opens = 9.8 s, debugaccess 20 opens
= 2.7 s) cost 0.1 to 0.16 s per open.

Slowest 10 packages (CI, race, sum of chunks): store 288 s (8 chunks), scheduler 135 s (4), api 82 s (3), cmd/crsp 66 s (3),
settings 53 s (2), hooks 50 s (2), backup 41 s, audit 31 s, insights/collect 31 s, registry/records 29 s. All of them are
the same cause: one migrated SQLite database per test. (Chunk seeds in go-tiers.json are stale: store `seconds` is 126,
measured 288; scheduler 92 vs 135.)

### (b2) Windows and macOS
Slowest on Windows: packaging/hooks fork-guard test 8.1 s (go build), backend/windows TestRealPowerShellReadOnlyScriptsRun
6.1 s (real powershell.exe cold start; the package has 7 such tests, 16.3 s in total), agent TestAcceptingReport... 5.1 s,
backend/sys 4.0 s. macOS: packaging/hooks 17.6 s (go build), agent 5.1 s, backend/sys 4.0 s. After those everything is under
1.3 s: the OS lanes are dominated by compile and link and by chunk overhead (below), not by test bodies.

Sleeps and polls: the whole test tree has only 11 `time.Sleep` calls (images/persistent_test.go 2.5 s fixed wait at line 681
for a negative assertion on a 1 s supervisor tick; the rest are 1 to 100 ms poll loops). No networkidle-like waits. Zero
`t.Parallel()` calls in 943 test files / 4,599 test functions.

## (c) Candidate items

Notation: "runner-min" = sum of job minutes saved in one full run; "wall" = effect on the slowest race shard or OS job.
Run-specific numbers are from run 48142900269; times 0.88 for the median.

### GO-1  One migrated database per process: OpenForTests copies a template (largest item)
- Files: `apps/controller/internal/store/store.go` (`OpenForTests`, and the `OpenCounted` path in `querycount.go`, only used by tests).
  Optional follow-up: delete the two private copies of the same idea in `apps/controller/internal/debugaccess/helpers_test.go`
  (templateStore) and `apps/controller/internal/notify/notify_test.go` (freshDir); they keep working if left.
- Change: in `OpenForTests`, when `<dataDir>/controller.db` does not exist, write bytes of a migrated, closed database
  (built once per process behind a `sync.Once`: open a temp dir with the same pragmas, `Close()` so the WAL is checkpointed,
  `os.ReadFile` it, remove the temp dir) into the data dir, then call the existing `openPath`, whose `migrate()` becomes a
  no-op `Up`. If the template build fails, fall back to the current path. Do the same for `OpenCounted`. Leave `store.Open`
  (fsync, used by 8 cmd/crsp wiring tests that exercise the real path) unchanged.
- Measured (A/B on the same machine, `-race -p 1`, 11 slow packages, same 996 tests passing in both): package seconds
  708.6 -> 288.4, so -420 s. Per package: scheduler 126.7 -> 12.7, settings 43.7 -> 4.7, hooks 41.8 -> 5.4,
  records 26.9 -> 4.2, collect 19.1 -> 3.5, audit 18.9 -> 5.0, machinehealth 15.8 -> 3.3, api 74.0 -> 23.5,
  backup 28.3 -> 15.2, store 255.8 -> 161.7, cmd/crsp 57.6 -> 49.2.
- CI conversion: CI chunk seconds are 1.16x the local A/B sums (824 vs 709), so -420 x 1.16 = -490 s, plus the smaller
  packages not in the A/B (listenaddr, timers, metrics, logs, mirror, history, about 30 s): about -520 s = **-8.7 runner-min**
  (applying each package's measured fraction to its CI seconds per shard gives -96 s shard 1, -98 s shard 2, -163 s shard 3,
  -133 s shard 4 = -490 s). Wall on the slowest shard (3): 620 -> about 457 s = **-2.7 min**.
- Coverage risk: none. Same tests, same assertions, same migrated schema (the template is produced by the same `openPath`,
  so a broken migration fails the template build and every test). The migration itself is still run from empty by
  `TestIntegrationMigrationsDownAndUp` (Down to 0, Up) and by the template build; tests that check `Open` (fsync) keep calling it.
- Confidence: high (measured A/B). Group: **G-STORE**.
- Not covered by this item (remaining cost after it): the 10 `Test*Migration*` tests still run Down/Up (about 55 s in store).

### GO-2  Chunked packages: build the test binary once, not 2 x chunks times, and do not compile the list pass without -race
- Files: `scripts/ci/go-test.sh` (the `while read -r pkg count k` loop, lines about 96 to 108); `scripts/ci/go-test-summary.mjs`
  only if the JSON source changes (see below). No Go test file.
- Evidence: (1) the loop calls `go test -timeout 10s -list '.' "$pkg"` for each chunk line, without `"$@"`, so it compiles
  and links a non-race test binary of the package and all its deps, then `go test -race -run ...` compiles and links a race
  one. Both link steps are never cached (measured: a second `go test -race -c` of the same package re-links in 2.1 to 5.4 s).
  (2) The first chunk of each shard costs 72 to 110 s of overhead against 3 to 21 s for the following chunks: it is the cold
  non-race build of the dependency tree (CI-derived: shard 1 crsp chunk ends 94 s after the last phase-1 package with 16 s of test;
  shard 2 96 s with 24 s; shard 3 136 s with 26 s; shard 4 121 s with 27 s). (3) Every extra `go test` process pays the race
  runtime's 1 s exit sleep, twice per chunk (list and run).
- Change, step 1 (one line, safe alone): pass the same flags to the list: `go test "$@" -timeout 10s -list '.' "$pkg"`, so it
  reuses the race objects that phase 1 already built. Step 2 (full fix): per distinct chunked package build once
  `go test "$@" -c -o "$tmp/<pkg>.test" "$pkg"`, list with `"$tmp/<pkg>.test" -test.list '.'`, and run each chunk as
  `go tool test2json -p "$pkg" -t "$tmp/<pkg>.test" -test.v=test2json -test.timeout 60s -test.run "$integration_run"`
  (run from the package directory, because tests read relative paths: `cd "$(go list -f '{{.Dir}}' "$pkg")"`), still piped into
  `go-test-summary.mjs`, which already reads `Action pass/fail` with `Elapsed` for the package line that test2json prints.
  Keep `-timeout 60s` per chunk, so no limit is raised.
- Savings (CI-derived): measured overhead 538 s per run. After step 2 each distinct package builds once (about 8 s each:
  shard 1 has 4 chunked packages, shard 2 has 8, shard 3 has 8, shard 4 has 4 = 24 builds x 8 s = 192 s), so
  538 - 192 = 346 s = **-5.8 runner-min**; step 1 alone is about 4 x 70 s (the first-chunk non-race compile) = 280 s = -4.7 runner-min.
  Wall: shard 1 -64 s, shard 2 -69 s, shard 3 -121 s (**-2.0 min** on the slowest), shard 4 -92 s.
- Coverage risk: none: the same `-run` sets, the same -race build, the same 60 s limit per chunk.
- Confidence: medium-high (the first-chunk pattern is in all four logs; the 8 s per build is an estimate, local link+cached
  compile was 2 to 5 s, CI is slower). Group: **G-CIGO** (the go-test.sh file).

### GO-3  Rebalance the shards and the chunk counts from real numbers; make the weights self-updating
- Files: `scripts/ci/go-tiers.json` (`seconds`, `chunks`), `scripts/ci/go-tiers.mjs` (weights, chunk split), optionally a small
  script that rewrites `seconds` from the `ci-go-test-times-linux-*` artifacts.
- Evidence: seeds are from run 45775090128 (store 126 s, scheduler 92 s, api 44 s) against today's 288, 135 and 82 s; any
  package not in `seconds` weighs 2 s but costs 1 to 5 s of link plus the 1 s exit sleep; the chunk split is `(NR-1) % n` over
  the name list, so the store's 8 chunks measured 23.8, 26.4, 34.0, 34.3, 35.6, 40.7, 45.3, 47.9 s (2x spread).
  Max/mean shard time is 1.37 in this run. After GO-1 and GO-2 the four shards would be about 194, 277, 336, 167 s (sum of
  the savings above): max/mean 1.38 again, so rebalancing is worth about the same afterwards.
- Change: regenerate `seconds` after GO-1/GO-2 land; add a fixed per-invocation cost (about 8 s) to chunk items and
  about 2.5 s to every package; split chunks by greedy weight using per-test seconds from the artifact instead of modulo;
  recompute `chunks` so each chunk is about 25 s (after GO-1 scheduler, settings, hooks, notify, agent and api need 1 chunk,
  cmd/crsp 2, store about 6, which cuts about 14 invocations).
- Savings: wall only (the sum is unchanged): 620 -> about 452 s (mean) on this run = **-2.8 min wall**, about -1.5 min wall
  after GO-1+GO-2 (336 s -> 244 s). Runner-min 0 (about +0.5 from fewer chunk invocations once GO-2 step 1 only is done).
- Coverage risk: none (the same item set, differently distributed). The existing rule "a listed package that no longer exists
  is an error" stays. Confidence: high for the imbalance, medium for the post-change split. Group: **G-CIGO**.
  Do it after GO-1 and GO-2 are merged and one run has produced fresh artifacts.

### GO-4  Windows and macOS: run the chunked packages whole (they are not under -race)
- Files: `scripts/ci/go-test.sh` (branch on `GO_TEST_OS_ONLY=1`: treat the slow packages as `integration`), `scripts/ci/go-tiers.mjs`
  (`GO_TEST_OS_ONLY` mode prints the slow packages as integration items, not chunks).
- Evidence: the chunks exist because of -race timeouts. Without -race the chunked packages run in 1.3 to 8.2 s whole
  (Windows: crsp 1.9+2.1+1.3, agent 6.8+0.7+2.3, hooks 1.6+2.1, notify 0.6+1.5, packaging/hooks 8.2+0.6 = 29.7 s of tests in a
  97 s chunk phase; macOS 37 s of tests in 111 s). Overhead is 5.6 s per chunk on Windows, 6.1 s on macOS, 12 chunk runs each.
- Change: in OS-only mode `chunks` prints nothing and the slow packages join the 60 s tier (they all fit; the largest is
  packaging/hooks at 8.2 s on Windows, 17.7 s on macOS because of the `go build` in its test, still under 60 s).
- Savings (CI-derived): 12 chunk runs become 5 package runs, so (12 - 5) x ~5.9 s = **-0.7 min per OS, -1.4 runner-min
  total, -0.7 min wall** on both OS jobs. (The macOS minute is billed at a higher rate than a Linux minute.)
- Coverage risk: none: the same tests run, in one process each instead of 2 to 3; one process is the way a developer runs
  `go test ./pkg`. Confidence: high. Group: **G-CIGO**.

### GO-5  Build-cache freshness: the cache key never changes between go.sum edits, so the saved cache goes stale
- Files: `.github/actions/go-cache/action.yml` (key and the main-only save), possibly `.github/workflows/ci.yml` (a one-time step
  that prints compile time; see below).
- Evidence: key is `go-<os>-<arch>-<hash of go.sum and go.mod>`; `actions/cache` never overwrites an existing key, so the
  cache holds whatever the first main run after the last go.sum edit built. go.sum last changed on 7 Dec 03:47; this run is
  from 8 Dec 19:31: since that commit 183 Go files in 35 packages changed; 87 of the 159 test binaries depend on at least one of
  them (my `go list -test -deps` count), so a large part of the tree is recompiled under -race in each of the 4 shards and again
  on macOS. Local cost of that: a one-function change in the store (which most packages import) turned a 125 s warm race
  build into 173 s (+48 s); a fully cold race build is 290 s. The phase 1 of the shards (110 to 154 s) against the 31 s warm
  floor of a quarter of the tree (125 s / 4) says the gap is recompilation plus cold file cache.
- Change: add a refresh suffix so main saves a new entry when the code moved, e.g. key `go-<os>-<arch>-<hash>-<yyyy-ww>` (week)
  or the main commit date, with the existing prefix `restore-keys`; keep PR runs restore-only. Watch the 10 GB cache budget:
  each entry is about 0.7 GB per OS (708 MB), so 2 OS x 1 entry per day = 10 GB in a week; a weekly key adds
  about 1.4 GB per week. Also consider `go clean -cache`-free trimming by pruning entries older than 3 days before saving.
- Savings (estimated, low confidence): if recompilation is 50 to 100 s per race shard and 30 s on macOS: 4 x 75 + 30 = **-5.5 runner-min**
  at best; I count **-2 to -5 runner-min** with a weekly key (the average staleness falls from "days since the last go.sum change"
  to "days since Sunday"). Do not count it in a total until measured: add a step before the test step that runs
  `time go test -race -run '^$' $(pkgs of the shard)` and compare on a PR with and without a fresh cache.
- Coverage risk: none (cache only). Group: **G-CACHE**.

### GO-6  guards: cheap first-byte test before the three regexps
- File: `guards/conflict_markers_guard_test.go`, loop at lines 104 to 114.
- Change: read `raw := sc.Bytes()`; `if len(raw) == 0 || (raw[0] != '<' && raw[0] != '=' && raw[0] != '>') { continue }`; only then build the
  string, trim `\r` and run the three regexps. All three patterns are anchored at `^` and start with one of those bytes, so the result is
  identical for every line (a `\r` is only ever trimmed from the end).
- Measured: the test alone under -race: 8.0 s -> 1.5 s (the same tree, `git archive HEAD`). CI shows 17.3 s -> about 3 s,
  **-14 s = -0.25 runner-min** (shard 1; it runs in the parallel phase, so about -4 s of wall).
- Coverage risk: none (same files, same patterns, same hits). Confidence: high. Group: **G-GUARDS**.

### GO-7  Turn off the race runtime's 1 s exit sleep
- File: `scripts/ci/go-test.sh` (export before the `go test` calls) or the `Go tests (race)` step env in `.github/workflows/ci.yml`:
  `GORACE=atexit_sleep_ms=0` (keep any other value that is already in GORACE; there is none today).
- Evidence: every -race test binary sleeps 1 s on exit; 120 of the 190 package lines in the logs read exactly 1.0 s, and
  `go test -race` of a package with no tests reports `1.011s [no tests to run]`. Measured: a single package 1.048 s -> 0.047 s;
  warm run of all 174 packages 125 s -> 96 s (-29 s at -p 4).
- Savings: phase 1 about -7 s per shard (4 x 7 = 28 s) plus the chunk runs (about 29 run + 29 list processes = 58 s, less after GO-2
  step 2): **-1.0 runner-min** (CI-derived). Wall about -10 s on a shard.
- Coverage risk: effectively none but not literally zero: the sleep exists so a race reported by a goroutine still running when
  `main` exits is not lost. Every test-time race is still reported before the tests end. The owner should accept this, or limit
  the setting to the `-list` runs (pure saving, zero risk). Confidence: high on the time, so the decision is the owner's.
  Group: **G-CIGO** (same file as GO-2).

### GO-8  `go mod verify` once per workflow instead of in every job
- File: `.github/workflows/ci.yml` lines 434 to 435 (`go-race`); the same pair is in `lint` (319 to 320), `types` (376 to 377) and
  the web job (499 to 500).
- Evidence: step `go mod download` + `go mod verify` takes 26, 29, 33 and 17 s in the four race shards (with a restored module cache
  the download is a no-op, so the time is the verify hashing the cache). Keep the verify in one job (lint) and drop it from the
  race shards.
- Savings (estimated: verify is not timed alone): 4 shards x about 20 s = **-1.3 runner-min**, wall -20 s on the slowest shard.
- Coverage risk: none for tests; the supply-chain check still runs once per workflow on the same restored cache (the owner should
  confirm that one job is enough). Confidence: medium. Group: **G-WORKFLOW** (a different file from G-CIGO).

### GO-9  Link without symbol tables: `-ldflags='-s -w'`
- File: `scripts/ci/go-test.sh` (add to the `go test` calls) or the CI step flags.
- Measured: link time of a race test binary 2.9 -> 2.3 s (crsp), 1.7 -> 1.3 s (store), 2.9 -> 2.3 s (api): about -0.5 s (-20%).
  Panics and race reports still print function names (they use pclntab).
- Savings (estimated): 194 package links / 4 parallel + ~50 chunk links = about 50 s = **-0.8 runner-min** before GO-2,
  about -0.4 after it. Coverage risk: none (debugger info only). Confidence: medium. Group: **G-CIGO**.

### GO-10  Chunk phase: run independent chunked packages 2 or 3 at a time
- File: `scripts/ci/go-test.sh` (chunk loop; run chunk jobs from the prebuilt binaries of GO-2 with `xargs -P 3` or `wait -n`).
- Evidence (measured): the same 11 slow packages with the template DB: `-p 1` 303 s wall, `-p 4` 171 s wall (the 169 s store
  package was then the only long pole); the chunk phase uses about 1 of 4 cores today (user time about equals real time).
  Under load the 60 s per chunk must hold: after GO-1 the longest chunk is about 30 s.
- Savings (estimated): after GO-1 + GO-2 the chunk phase is about 80 to 120 s per shard; running 3 at a time gives about -40%:
  **-1.5 to -2 runner-min**, wall -0.7 min on the slowest shard. Coverage risk: none for what is checked; any test that was
  order- or timing-fragile would show up, so run it three times in CI before relying on it.
  Confidence: medium. Group: **G-CIGO**. Depends on GO-2 and GO-1.

### GO-11  Small waits that are hit on the happy path
- Files: `apps/controller/internal/backend/sys/waitdelay_test.go:88` (3 s context deadline waited out on all 3 OSes; lower to 1 s:
  the test only needs the child to have started; the assertion is `took <= 30 s`), `images/persistent_test.go:681` (2.5 s fixed
  sleep for a negative check on a 1 s supervisor tick; leave it unless the tick env accepts fractions of a second), `packaging/hooks/hooks_test.go:159` (`go build` of crsp 17.8 s Linux, 8.1 s
  Windows, 17.7 s macOS; build once per run in the `build` job and pass `CRSP_BIN`, falling back to `go build` when unset).
- Savings (estimated): backend/sys -2 s x 3 jobs, images -2 s, packaging/hooks -(8 to 17) s x 3 jobs if `CRSP_BIN` is wired
  = **-0.3 runner-min** (0.1 without the packaging/hooks part). Coverage risk: none for the first two; the third needs a CI
  artifact hand-off, so I would skip it. Group: **G-MISC** (disjoint files).

### GO-12  Repo-scanning guard tests parse every file in full mode
- Files: `apps/controller/internal/consolepath/consolepath_test.go` (TestNoStrayConsolePath 4.2 s), `registry/core/notelemetry_test.go`
  (3.3 s), `addresses/guard_test.go` (2.8 + 2.6 s), `audit/words_scan_test.go` (3.5 s), `logs` (`TestNoSecretInAnySink`/`TestNoNetworkImports`).
- Change: where only imports are looked at use `parser.ImportsOnly` or `parser.SkipObjectResolution`; where a regexp is used apply
  a `bytes.Contains` pre-check. Every test keeps scanning the same files.
- Savings (estimated, not measured per test): about 25 s over the run = **-0.4 runner-min**. Coverage risk: none if the same file set and
  the same predicates are kept; each needs reading before editing. Confidence: low-medium. Group: **G-MISC2** (files are disjoint
  from G-MISC).

## Measured but not recommended (coverage or risk is not zero)

- t.Parallel on the store tests: adding `t.Parallel()` to all 127 top-level store tests (after GO-1), `-race -p 1`: package
  161.7 -> 125.8 s (-36 s local, about -0.7 runner-min in CI), 136 tests pass. User time was 2x real, so the 4 cores are
  already the limit under -race. The gain does not justify touching 127 functions and the shared-state review. If wanted, restrict it to the
  10 `Test*Migration*` tests (about 55 s serial), which only use their own temp DB.
- Dropping -race on packages with no goroutines: warm race floor is 2.5 slot-seconds per package more than a plain build
  (125 s vs 18 s for 174 packages); for about 100 such packages that is about 60 s of wall over all shards (**1 runner-min**), but
  a race can also come from a dependency the test drives (store, http server), so "no goroutine in my package" is not enough, and a
  later goroutine would silently lose coverage. It needs a transitive-import guard test. Not worth the risk for 1 minute.
- `-vet=off` on the Linux shards: forced vet of all 174 packages costs 13.7 s on 4 cores; `go test` runs a subset, usually cached.
  Lint (golangci-lint with govet) covers the same analyzers on Linux. At most 0.2 runner-min. Skip.
- Trimming the Windows/macOS package list (go-os-packages.mjs): 60 of 174 packages run there. Only about 6 are selected by one weak
  signal (`exec.Command` alone: lifecycletest, mirror, routing; `filepath.Separator` alone: registry/core, registry/fsdriver,
  toolimage; `syscall` alone: auth, notify). They cost about 2 to 3 s of link each, so the saving is below 0.3 runner-min and it
  reduces OS coverage. Skip.
- Windows cold build (first package ends 74 s after the step starts): a Windows-only GOCACHE restore of just the non-race
  OS-package builds on D: could save about 40 to 60 s, but CRSP317 measured tar extract on C: as the slower choice. Needs a
  measurement on the runner before anyone builds it. Not counted.

## Ownership groups (disjoint files)

| Group | Items | Files |
|---|---|---|
| G-STORE | GO-1 | `apps/controller/internal/store/store.go`, `querycount.go` (and optionally the two private template helpers) |
| G-CIGO | GO-2, GO-3, GO-4, GO-7, GO-9, GO-10 | `scripts/ci/go-test.sh`, `scripts/ci/go-tiers.mjs`, `scripts/ci/go-tiers.json`, `scripts/ci/go-test-summary.mjs` |
| G-CACHE | GO-5 | `.github/actions/go-cache/action.yml` |
| G-WORKFLOW | GO-8 | `.github/workflows/ci.yml` (only the verify lines) |
| G-GUARDS | GO-6 | `guards/conflict_markers_guard_test.go` |
| G-MISC | GO-11 | `apps/controller/internal/backend/sys/waitdelay_test.go`, `images/persistent_test.go` |
| G-MISC2 | GO-12 | the five scan-test files listed in GO-12 |

Order: GO-1 and GO-2 are independent and can run in parallel; GO-3 and GO-10 need fresh numbers after both.

## Totals (this run; multiply by 0.88 for a median run)

| Item | Runner-min | Wall on slowest | Basis |
|---|---|---|---|
| GO-1 template DB | 8.7 | -2.7 min | measured A/B x CI scale |
| GO-2 chunk binary once (step 2) | 5.8 | -2.0 min | CI-derived |
| GO-3 rebalance | 0 | -1.5 to -2.8 min | CI-derived |
| GO-4 OS lanes whole packages | 1.4 | -0.7 min | CI-derived |
| GO-5 cache freshness | 2 to 5 (counted 2) | unknown | estimated, low confidence |
| GO-6 guards | 0.25 | -4 s | measured |
| GO-7 race exit sleep | 1.0 | -10 s | measured per binary |
| GO-8 verify once | 1.3 | -20 s | estimated |
| GO-9 `-s -w` | 0.4 | -5 s | measured per link |
| GO-10 parallel chunks | 1.5 | -0.7 min | measured -p 4 vs -p 1 |
| GO-11 small waits | 0.1 | 0 | estimated |
| GO-12 scans | 0.4 | 0 | estimated |
| Total (GO-5 at 2) | about 22.9 runner-min | race wall 10.3 -> about 4.5 min | items overlap on shard wall, see below |

Race jobs: 4 test steps of 5.9, 7.4, 10.3, 6.5 min (30.1 min) fall by about GO-1 8.7 + GO-2 5.8 + GO-7 1.0 + GO-8 1.3 + GO-9 0.4 + GO-10 1.5 + GO-6 0.25 +
GO-12 0.4 + GO-5 2 = 21.4 runner-min, a cut of about 70% of the step minutes on this slow run, about 60% on the median. If the owner
wants a conservative figure, count only the measured items: GO-1, GO-6, GO-7 (partly) = about 10 runner-min.

## (d) Learnings for the luismc-delivery plugin (general)

1. A "chunk a big package into several `go test -run` invocations" scheme must build the test binary once (`go test -c`, then
   `-test.list` and `-test.run` on the binary): Go never caches a link, and a list pass without the run's flags silently compiles
   the whole dependency tree a second time. Look for the first chunk costing 5 to 10x the later ones.
2. Measure setup apart from test time: add a "compile only" step (`go test -run '^$' <pkgs>`) in front of the test step, or print
   timestamps per package. In this repo the sum of package seconds was 20 to 50% of the step; the rest was invisible compile, link
   and per-process cost. A job log that only shows test seconds hides the biggest lever.
3. Per-test expensive fixtures (migrated database, built binary, parsed tree) belong in a once-per-process template that tests copy.
   Find them by counting calls of the open helper with a timing wrapper in a scratch copy: 460 calls at 2 s each were 76% of the
   suite's test time here, and two packages had already solved it privately while 11 others had not.
4. Shard weights that live in a hand-edited JSON rot (store was 126 s in the file, 288 s real). Regenerate weights from the last
   run's timing artifact in CI, include a fixed cost per process, and split a package's chunks by measured per-test time, not by
   index modulo. Alert when max/mean shard time exceeds 1.25.
5. A cache saved only on the main branch under a key that changes only with the lock file freezes at its first save; make the
   key carry a time bucket, or measure the compile time of a PR against a cold cache.
