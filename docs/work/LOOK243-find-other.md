# LOOK243 find-other: vitest, pytest, lint, types and the other workflows

Sources: logs of one green run in `$S/logs/` (head 16c244d, PR 933, 2026-12-08; the web-tests log is from 2026-12-07), run 48161697521 job timeline (`$S/t/jobs-48161697521.json`), `gh api` job/step timings of the last 3-4 successful runs of each workflow, and local measurements (4 cores, Node 24, vitest 5.1.2, pytest 9.1.1). No tracked file was changed.
"measured" = from a log, the API or a local run. "estimated" = arithmetic from measured parts, stated.

## (a) Baseline

### Critical path of a full run (run 48161697521, release PR, 21 min wall)

```
0.0  decide / carry                                   (0.6)
0.5  lifecycle windows x64 -> 8.4 ; arm64 -> 11.2     (not on the critical path)
0.6  lint ........................................... -> 8.8   (8.2 min)  <- gate
0.6  codegen and types ............................ -> 5.7   (5.1 min)
0.6  build web -> 6 binaries ....................... -> 3.0   (2.4 min)
8.9  e2e shards 1-4 start, end 11.9 / 19.7 / 20.4 / 20.7
```

`e2e-shards` and `image` list `lint` and `types` in `needs`. A `needs` entry makes a job wait for the end of that job even when its `if` accepts any result. The comment at ci.yml:895 says a release pull request "never waits for lint and types". The timeline shows otherwise: the shards start at 8.9 min, right after lint ends at 8.8. So lint is the gate for the whole e2e phase on every run. Build is ready at 3.0 min. Lint plus types hold the e2e shards back by about 5.8 min.

### Jobs in scope (median of recent green runs, minutes)

| Workflow / job | Median | What it spends time on (steps, seconds) |
|---|---|---|
| ci `lint` | 6.4 (7.3 in the logged run) | checkout 6, gitleaks 9, actionlint 2, go-cache restore 11, setup-go 8, pnpm+node ~5, pytest step 28, install 9, gofmt+prettier 17, golangci-lint action 163 (install from source 56 + run 104), Windows lint 128, eslint 47, quarantine check 0.4 |
| ci `codegen and types` | 4.7 (4.1) | checkout 4, go-cache 15, setup-go 7, install 19, tidy 2, codegen drift 101, go vet + pnpm typecheck 80, govulncheck + pnpm audit 27+ |
| ci `web-tests` | 3.6 | cache 8, install 25, lifecycle conformance 29, vitest 182 (297 files, 2,907 tests; "tests 40%, environment 39%, import 11%, transform 5%, setup 4%") |
| ci `build` (7 jobs) | web 0.6, linux-amd64 1.0, others 1.8 | per binary: cache restore 11-40, setup-go 8-18, build 17-80, upload 3-7. Sum about 10.8 runner-min (2 on macOS) |
| lifecycle.yml windows x64 / arm64 | 7.9 / 10.8 | setup-go 26-92 / 68, fetch-packages 233 / 245 (go build crsp.exe about 100 + 3 MSI builds about 37 each), lc test tool 21 / 16, lifecycle steps 130-164 / 291 |
| installer.yml msi amd64 / arm64 | 8.6 / 4.3 | setup-go 30, build crsp.exe 102, MSI 0.1.0 77, upgrade+downgrade+failing MSIs 88, smoke 100, agent MSI 28, tray upgrade 58 |
| installer.yml + installer-unix.yml `build / *` | 7 jobs, about 10.8 runner-min each | same `build.yml` as ci.yml |
| installer-unix packages / smokes | 0.2-1.1 each | deb 0.6, smoke deb 0.8, smoke rpm 0.3, agent deb 0.2, macOS pkg 1.1 |
| tray-smoke ubuntu / windows / macos | 1.2 / 3.0 / 2.4 | windows: setup-go 32, build 84, "Window unit tests (TRAY7)" 38; macOS: build 60, tests 12; linux: tests 8 |
| package.yml | 1.1 | build 18, smoke 16, setup about 25 |
| website.yml | 1.3 | typecheck+lint 8, vitest site 1, playwright install 17, browser tests 26 |
| dev-standards.yml | 0.8 | setup-go 24, design tests 4 |
| windows-msi-check.yml | about 0.2 | does nothing: `scripts/delivery/windows-build-tools.json` does not exist (only the `.example.json`), the `gate` step turns every other step off |
| release.yml (each push to main) | about 70 runner-min | build x7, msi 2.9 + 2.5, 12 packaging jobs of 0.2-0.5 each, publish 0.9 |
| soak.yml (nightly) | 1.9 | one job |
| package-windows.yml | fails (7 of 7 red) | `workflow_dispatch` stub: "echo PRODUCT - build the MSI" |
| parity.yml | 2.4 (max 23) | manual |

Pytest in `lint`: 198 tests, 138 subtests, 10.4 s in CI (19.7 s locally under load). The whole step takes 28 s: `go mod download` + `pip install` + pytest.

## (b) Slowest lists and why

### Vitest, slowest 10 files (local, 4 workers, contended; per-file test time only, excludes worker start)

| s | File | Why |
|---|---|---|
| 9.0 | controller-console/src/screens/wizards.test.tsx | 16 tests; each wizard renders 10 states (1.1-1.45 s a test) |
| 7.0 | screens/dependencies/GetReady.test.tsx | one test waits the whole 5 s `asyncUtilTimeout` (see OPT-F) |
| 6.5 | screens/machines/MachinePolicy.test.tsx | real 2 s polling wait in "follows the chosen cap" (2.7 s) |
| 6.0 | screens/machines/Machines.test.tsx | 36 renders of the machine page |
| 4.4 | screens/help/Help.test.tsx | "opens every topic at its own address" renders each topic (2.2 s) |
| 4.1 | screens/settings/UpdatesLifecycle.test.tsx | 26 renders |
| 4.1 | screens/analytics/Overview.test.tsx | heavy page |
| 4.0 | screens/machines/MachineActionsLimits.test.tsx | 6 tests; "removes inline" 2.2 s of user-event steps |
| 4.0 | screens/repositories/JobSizes.test.tsx | 11 renders |
| 3.9 | screens/doctor/DoctorFix.test.tsx, repositories/needs.test.tsx | 23-24 renders each |

The slowest 10 files are 19% of all test time; the slowest 30 are 41%. The median file takes 0.18 s of tests, and 199 of 332 files take under 0.5 s. So test time is a long tail of small files. Slowest single tests (s): GetReady "job still going is resumed" 5.0; MachinePolicy "follows the chosen cap" 2.7; MachineActionsLimits "removes inline" 2.2; Help "opens every topic" 2.2; bundle-size.test.ts 2.05 (runs an in-process vite build of the console); MachineRestart 1.9; doneFix 1.8; insightPanes 1.8; AddRunners.deadline 1.7; followUps 1.6. The other 20 of the top 30 are 1.1-1.5 s each, all full-page renders with `userEvent`.

Where the time goes (CI log): tests 40%, environment 39%, import 11%. Vitest itself prints for the local run: "314 workers spawned, about 1.37 s startup each (spawn + environment, per file); at least about 142 s faster with isolate: false". 314 files x 1.37 s is about 430 CPU-seconds, more than all test code (280 s). Per-file startup is the largest single cost. Other projects are small: guard 4 files 1.3 s, design 13 files 0.7 s, site (apps/web) 3 files 0.1 s, packages/contract 1 file.

Config today: `vitest.config.ts` projects guard (node), design (node), `apps/controller-console` (jsdom), `apps/web` (node), `packages/ui` (jsdom). Default pool (forks), `isolate` true. Test timeouts 10 s. `setupFiles` only configures the testing-library timeout.

### Pytest, slowest 10 (local)

| s | Test | Why |
|---|---|---|
| 1.61 | test_ci_tiers.py::GoShards::test_every_shard_has_work | runs `go list` and the tier planner |
| 1.09 | ::test_shards_cover_every_package_and_chunk_once | same planner, second run |
| 1.08 | test_go_os_packages.py::Tree::..._kept (setup) | scans every package of the repository |
| 1.06 | test_release_scripts.py::AgentInstallers::test_agent_deb_builds_on_linux | builds a .deb |
| 0.99 | test_ci_tiers.py::E2ePlan::test_every_file_and_slice_runs_exactly_once | reads the e2e tree |
| 0.92, 0.83, 0.82, 0.64, 0.52, 0.50, 0.49 | test_pass_record_results.py (about 15 tests, about 8 s in all) | each spawns git and python subprocesses on a temporary repository |
| 0.72, 0.69, 0.65 | test_go_os_packages.py | full repository scans |

The whole suite is 10 s on one core. There is nothing slow enough to matter on its own. The step is 28 s because of installs (see OPT-B).
`scripts/delivery/test_guardrails.py` is a guard script (it reads the repo), not a test file: no pytest suite is missed. `pytest.ini` `testpaths = scripts/ci` is the only collection root; nothing else is collected anywhere.

## (c) Candidate items

Savings are per full CI run. "runner-min" is billed minutes (macOS counts 10x, Windows 2x, so noted separately); "wall" is the effect on the end-to-end time. Group = files that must be edited by the same agent.

### OPT-A  Split `lint` and `codegen and types` into parallel jobs (the e2e gate)  -  group G-ci-yml
- Files: `.github/workflows/ci.yml` (jobs `lint`, `types`, `verify`, `needs` lists of `e2e-shards`, `image`, `tests-result`/`verify`, `scripts/delivery/ci-areas.json` job names if needed).
- Change: keep the two check names `lint` and `codegen and types` as thin aggregate jobs (`needs:` the parts, `if: always()`, fail when a part failed, same pattern as `tests-result`), so `needs: [lint, types]` elsewhere and required checks are unchanged. Parts:
  - `lint-go` (golangci-lint, linux): checkout, go-cache, setup-go, golangci-lint action. About 3.0 min.
  - `lint-go-windows` (the `GOOS=windows` pass, keeps the `go_win_lint != 'false'` condition). About 3.2 min.
  - `lint-web` (pnpm install, gofmt + prettier, `pnpm -r lint`, `lint:root`). About 1.8 min.
  - `lint-scripts` (gitleaks full history, actionlint, gitleaksignore guard, pytest, quarantine check). About 1.6 min.
  - `types-codegen` (tidy, codegen drift). About 2.2 min incl. setup.
  - `types-go` (`go vet ./...`, `go tool govulncheck ./...`). About 2.2 min.
  - `types-web` (`pnpm run typecheck`, `pnpm audit --prod`). About 1.5 min.
- Wall: the e2e gate is max(build, lint, types). Today 8.8 (lint) with types 5.7 and build 3.0. After: about 3.5 min. Saves about 5.3 min on every non-draft run (lint alone: 8.8 to 5.7 = 3.1; types alone adds the other 2.2). Estimated from step times above; the largest part (3.0-3.2 min) is golangci-lint = setup 0.6 + install 0.9 (0.0 with OPT-C) + run 1.7.
- Runner-min: +2.5 (about 5 extra job setups of 0.5 min), minus about 0.7 when OPT-C also lands. Cost, not saving; listed so the owner sees the trade.
- Coverage risk: none. Every step moves unchanged; the aggregate job fails when any part fails or is cancelled. Check: `scripts/ci/test_ci_workflow_records.py` and the area map (`ci-areas.json` lists `lint`, `types` as job names; keep the names). Also fix the comment at ci.yml:895 (it claims release runs do not wait).
- Confidence: high on the wall effect (measured gate), medium on the part durations (estimated).

### OPT-B  pytest and lint script steps  -  group G-ci-yml (same job file)
- Files: `.github/workflows/ci.yml` step "CI scripts unit tests".
- Change: inside the `lint-scripts` job (OPT-A) drop the `go mod download` before pytest (the restored go cache covers `go list` in test_ci_tiers; the `Install (frozen)` step already runs it) only if `lint-scripts` keeps the go-cache restore; install pytest with `actions/setup-python` `cache: pip` or a wheelhouse cache; add `-q`. Optional: `pytest -n 4` (pytest-xdist pinned in `scripts/ci/requirements-test.txt`) turns 10 s into about 4 s. The 10 s per-test limit in `pytest.ini` stays.
- Saves: about 12-18 s runner (28 s step to about 12 s), about 15 s wall of `lint-scripts` (not critical after OPT-A). Estimated.
- Risk: none (same 198 tests, same timeout).
- Confidence: medium.

### OPT-C  Cache the golangci-lint binary and reuse it for the Windows pass  -  group G-ci-yml
- Files: `.github/workflows/ci.yml` (lint steps).
- Change: `install-mode: goinstall` builds golangci-lint v2.15.0 from source every run: 55.6 s ("Installed golangci-lint ... in 55644ms", with module downloads). The prebuilt binary cannot be used (it must be built with the repository's Go 1.27.4 to lint it), so cache the result: `actions/cache` on `~/go/bin/golangci-lint` keyed `golangci-lint-v2.15.0-go1.27.4-${{ runner.os }}-${{ runner.arch }}` (restore on every ref, save on main like `go-cache`), and run the action with `install-mode: none`/skip when hit (or call `golangci-lint run` directly; the action's own cache of 3 MB stays). The Windows step then calls the same binary instead of a second `go install` (the 128 s step includes a second install; the module downloads are warm by then, so about 10-20 s of it is link time).
- Saves: about 55 s + 15 s = 1.2 min runner; the same on the wall of the two lint-go jobs (about 0.9 and 0.4 min).
- Risk: none; same linter version, same config. Bump the key with the version/go pin.
- Confidence: high for the 55 s (measured), medium for the 15 s (estimated).

### OPT-D  Vitest without per-file isolation  -  group G-vitest
- Files: `apps/controller-console/vitest.config.ts`, `packages/ui/vitest.config.ts`, `apps/controller-console/src/testing/setup.ts` (add shared setup file for `packages/ui` too), plus three test files that leak state: `apps/controller-console/src/themeInit.test.ts`, `packages/ui/src/pickers/TimeOfDayPicker.test.tsx`, `apps/controller-console/src/screens/machines/Machines.test.tsx`, and `packages/ui/src/components/FilterBarFold.test.tsx` (fails only in some orders).
- Change: set `test.isolate: false` for the `web` and `ui` projects (jsdom; about 90% of the suite). Add to the shared setup: `afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); document.head.innerHTML=''; document.body.innerHTML=''; document.documentElement.removeAttribute(...) })` or the config options `restoreMocks`, `unstubGlobals`, `unstubEnvs`. Put the leaking files into a second project (`include` them, `isolate: true`) until they are fixed. Prototype overrides that must be restored are in: FilterBar.test.tsx, CommandEcho.test.tsx, PoolTree.test.tsx, HScroll.test.tsx, radar/frame.test.tsx, radar/RadarOverview.test.tsx, pickers/PickerSheet.test.tsx, TimeOfDayPicker.test.tsx (they call `stubGlobal`/`defineProperty` on window or HTMLElement).
- Measured (local, 4 cores, web+ui = 314 files, 3,201 tests): isolated 200 s; `--no-isolate` 94 s (19 failures in 3 files); `--no-isolate` with those 3 excluded 97 s (5 failures in a fourth file, FilterBarFold: the leak depends on which worker runs which file). `--pool=threads` is slower (335 s). The 3 files alone, isolated, take 11 s but overlap with the main run in a second project.
- Saves in CI (estimated from the local ratio): 182 s to about 90 s, so about 1.5 min on `web-tests` (runner and wall). The job drops from 3.6 to about 2.1 min.
- Risk: same tests, same assertions. The risk is order-dependent flakiness: gate the change on 3 green runs of `vitest run --sequence.shuffle` and one CI run, and keep the leak-prone files isolated. No check is removed.
- Confidence: high on the saving (measured), medium on the effort (needs the leak fixes).

### OPT-E  `build.yml`: build and upload only what the caller uses  -  group G-build
- Files: `.github/workflows/build.yml`, `.github/workflows/installer-unix.yml`, `.github/workflows/ci.yml` (build call). Not release.yml (uses all).
- Change 1: new input `targets` (JSON array of `os-arch`, default all six). The binary job gets `if: contains(fromJSON(inputs.targets), format('{0}-{1}', matrix.goos, matrix.goarch))`. `installer-unix.yml` passes `["linux-amd64","darwin-arm64"]`: it downloads only `installer-bin-linux-amd64` and `installer-bin-darwin-arm64`, yet builds all six (4 unused jobs: linux-arm64 1.8, windows-amd64 1.6, windows-arm64 1.8, darwin-amd64 1.5 min).
- Change 2: new input `upload` (default true) or `upload-targets`. ci.yml's build uploads six binaries; ci.yml downloads only `crsp-linux-amd64` and `crsp-linux-arm64` (e2e, image). darwin-* and windows-* (about 22 MB each, 86 MB) are uploaded and never read. They stay built as the compile check; only the upload goes.
- Saves: change 1 about 6.7 runner-min per PR that touches `installer/controller/{linux,macos}`, `installer/agent`, `apps/controller/cmd/crsp/**`, `scripts/delivery/tools.json` (of which 1.5 is macOS = 15 billed min-equivalent); change 2 about 19 s (5.8 + 7.1 + 3.8 + 2.7, measured from the upload step) per ci run plus 86 MB less artifact storage. No wall effect.
- Risk: none for change 1 (the four binaries are never read) and change 2 (build step stays, so the cross-compile check stays). Verify with `grep -rn "installer-bin-" .github`.
- Confidence: high.

### OPT-F  Vitest real waits  -  group G-vitest-tests
- Files: `apps/controller-console/src/screens/dependencies/GetReady.test.tsx`, `.../machines/MachinePolicy.test.tsx`, `.../machines/MachineActionsLimits.test.tsx`.
- Change: GetReady "a job still going is resumed when the page opens (DEP11)" calls `await screen.findByRole('button', {name:'Get Office PC ready', hidden:true}).catch(() => undefined)`. The button never shows (the job is running), so the call waits the whole 5 s `asyncUtilTimeout` and swallows the error. Delete that call; the `waitFor` right below already waits for `data-phase="running"`. MachinePolicy "follows the chosen cap" waits for the page to poll again (2.7 s real time): use `vi.useFakeTimers({toFake:['setTimeout','setInterval']})` plus `await vi.advanceTimersByTimeAsync(...)`, or give the poll interval a test override.
- Saves: 5 s + about 2 s of worker time = about 2 s of wall on 4 workers; about 7 s runner (about 0.1 min). Estimated.
- Risk: none; assertions kept, only the dead wait goes.
- Confidence: high for GetReady, medium for MachinePolicy.

### OPT-G  eslint in parallel and cached  -  group G-ci-yml
- Files: `.github/workflows/ci.yml` (Lint web step), `package.json` (`lint` scripts: `--cache --cache-location` `--cache-strategy content`), a cache step.
- Change: `pnpm -r --parallel lint` (today the workspace runs contract + ui, then console + web, in order: 3 + 14 + 23 s) and `eslint --cache --cache-strategy content` with `actions/cache` on the cache dir (restore always, save on main).
- Saves: step 47 s to about 20 s: about 25 s runner and wall on `lint-web`. Estimated from per-package times in the log (ui 14 s, console 23 s, web 6.6 s, contract 3 s, root about 6 s).
- Risk: none; the cache is content keyed, so a changed file is always re-linted.
- Confidence: medium.

### OPT-H  Per-job-family Go cache keys with a daily refresh  -  group G-gocache
- Files: `.github/actions/go-cache/action.yml`, `.github/actions/pnpm-cache/action.yml` (same pattern).
- Observation: one key `go-<os>-<arch>-<hash go.sum,go.mod>` serves every Linux job. On main `actions/cache` saves only when the exact key is missing, so the first job to finish after a `go.sum` change writes the 708 MB entry for everyone, and it is never refreshed until `go.sum` changes. Evidence: the `build` jobs compile `linux-arm64` in 65 s, `windows-amd64` in 80 s and `windows-arm64` in 57 s, against 17 s for `linux-amd64`; `codegen and types` spends 101 s in codegen, of which about 94 s is compiling the three `go tool` binaries (oapi-codegen 32, sqlc 35, buf 27 s: first calls of each), and `go vet` takes 80 s; every Linux job restores all 708 MB (11-40 s) although a build job needs a fraction.
- Change: add an `id` input (job family: `build`, `lint`, `types`, `test`) and use key `go-<family>-<os>-<arch>-<hash>-<yyyy-mm-dd>` with `restore-keys: go-<family>-<os>-<arch>-<hash>-`, `go-<family>-<os>-<arch>-`, then the current key as a last fallback (so the first run is not cold). Main saves once a day per family (the date makes the key new). Optionally split `~/go/pkg/mod` (shared key) from `~/.cache/go-build` (per family) to shrink restores.
- Saves (estimated, needs one trial run to confirm): build jobs about 40 s each x 4 cross targets = 2.7 runner-min; types about 1.2 min (codegen 101 s to about 35 s, vet 80 s to about 50 s); smaller restores about 0.3 min per job x about 12 = 3 runner-min. About 6 runner-min and about 1 min wall on `types` and `build`.
- Risk: none for coverage (cache only). Cache storage: 4 families x 700 MB x retention; the 10 GB limit means pruning `artifact-prune.yml`-style or accepting LRU eviction. Measure the "Cache Size" line per family on the first run.
- Confidence: medium-low (the mechanism is certain from the action; the size of the gain is inferred).

### OPT-I  Windows MSI builds in parallel, WiX set up once  -  group G-windows
- Files: `installer/controller/build.ps1`, `scripts/lifecycle/fetch-packages.ps1`, `.github/workflows/installer.yml`, `.github/workflows/lifecycle.yml` (call sites), optionally `.github/workflows/release.yml` (msi jobs).
- Observation (log, lifecycle x64): fetch-packages starts 19:31:52; the first WiX restore line is at 19:34:26 (154 s: `go build crsp.exe` about 100 s cold on the D: drive, `go run genart`, tool restore); then three MSI builds of 37-40 s each (19:34:26 to 19:36:21), run one after the other. Each `build.ps1` call repeats `go run .../genart` (identical output for every version), `dotnet tool restore` and three `dotnet wix extension add`.
- Change: (1) add `-SkipSetup` to `build.ps1` and run the setup, the `genart` run and the three `extension add` calls once per job; (2) build `0.9.0`, `0.9.1 -Fail` and `0.0.9` (lifecycle) and `0.1.1`, `0.0.9`, `0.1.2` and `0.9.0` (installer.yml amd64) with `Start-ThreadJob` / `ForEach-Object -Parallel` (4 cores; each build has its own `-Out` and `work-<arch>` folder under it); (3) download the previous release MSI (6 s) in the same parallel block.
- Saves: lifecycle x64 and arm64: about 70 s each (111 s of builds to about 40 s); installer.yml msi amd64: about 85 s (4 builds, 118 s, to about 35 s); arm64: 0. About 3.9 Windows runner-min (7.8 billed) and about 1.2 min wall on the three jobs. Estimated from measured per-build times; parallel speedup assumed 3x on 4 cores.
- Risk: none for coverage (same MSIs, same smoke). Concurrency risk: `dotnet wix extension add` writes a shared cache; hoisting it avoids that.
- Confidence: medium.

### OPT-J  tray-smoke: drop the duplicate window tests after mapping the paths  -  group G-smoke
- Files: `.github/workflows/tray-smoke.yml`, `scripts/delivery/ci-areas.json`.
- Observation: the step "Window unit tests (TRAY7)" runs `go test ./apps/controller/internal/updatewindow ./apps/controller/internal/tray` on ubuntu (8 s), windows (38 s) and macOS (12 s). The same packages run in ci.yml `go-race` (all packages, linux) and `test-os` (both are in the OS-specific set: `go-os-packages.mjs` keeps `./apps/controller/internal/tray` and `./apps/controller/internal/updatewindow`). The step is the only run of those tests for a pull request that changes only `packages/ui/src/tokens.css` (`updatewindow/art_test.go` reads it) or `packaging/autostart/**`: `ci-areas.json` maps tokens.css to the `web` area (no `go-race`, no `test-os`).
- Change: add `packages/ui/src/tokens.css` and `packaging/autostart/**` to the `go` area paths (`go-race`, `test-os`) in `ci-areas.json`, then delete the step from tray-smoke. Order matters: map first, delete second.
- Saves: 58 s of runner time per tray-smoke run (Windows 38 s counts double): about 1.0 runner-min, 0.6 min wall on the Windows leg. Adds go-race/test-os runs for tokens.css-only PRs (net more CI for those, same coverage as before).
- Risk: none once mapped; without the mapping the coverage would drop (so it is a precondition, not an option).
- Confidence: medium.

### OPT-K  Pin the Go toolchain once (setup-go)  -  group G-ci-yml
- Files: every workflow with `actions/setup-go` and `go-version-file: go.mod` (about 20 jobs), `go.mod` (`go 1.27.0`, `toolchain go1.27.4`).
- Observation: `go-version-file` reads the `go 1.27.0` line ("Setup go version spec 1.27.0"), downloads and extracts Go 1.27.0, and the first `go` command then downloads toolchain go1.27.4 ("go: downloading go1.27.4"). Two Go distributions per job. Windows setup-go steps take 26-92 s (x64 lifecycle), 68 s (arm64), 30 s (installer msi), 32 s (tray-smoke).
- Change: `go-version: 1.27.4` (same as the `toolchain` line) in every `setup-go` step, and add a pytest in `scripts/ci/` that fails when the workflow value differs from the go.mod toolchain line (so the two cannot drift). Or upgrade setup-go to the release that reads the toolchain directive.
- Saves (estimated): Windows 10-25 s x 8 jobs (about 2 runner-min, 4 billed); Linux 3-8 s x about 20 jobs (about 1.5 runner-min). Total about 3.5 runner-min; wall about 20 s on Windows lanes. Low confidence: depends on whether 1.27.4 is in the hosted tool cache.
- Risk: none (same compiler as the toolchain line selects today).
- Confidence: low.

### OPT-L  Lifecycle conformance in the background of vitest  -  group G-ci-yml
- Files: `.github/workflows/ci.yml` (`web-tests`).
- Change: start `crsp-lifecycle-test` build and the conformance run (29 s build, a few seconds of Python) while `vitest run` is going (`... & wait`, with both exit codes checked), or move the step into `go-race` shard 4 where the Go cache is warm. After OPT-D, the vitest part is about 90 s and the build a further 29 s.
- Saves: about 25 s wall of `web-tests`; 0 runner-min.
- Risk: none; same checks. CPU contention may add about 10 s to vitest.
- Confidence: low-medium. Do it only if OPT-D does not already bring the job under the lint/types gate time.

### OPT-M  Release packaging: fewer, longer jobs  -  group G-release
- Files: `.github/workflows/release.yml` (`installers-unix`, `agent-installers`, `agent-pkg`).
- Observation: 12 packaging jobs of 0.2-0.5 min; each pays job start, checkout (fetch-depth 0), download. The two darwin `installers-unix` and the two `agent-pkg` jobs run on macOS (billed 10x).
- Change: one macOS job building both darwin architectures for the controller pkg and the agent pkg; one ubuntu job looping the six agent installers and the two linux packages (`build.sh` calls are independent; artifact names stay).
- Saves (estimated): 8 job starts of about 25 s = 3.3 runner-min per push to main, of which about 1 is macOS (10 billed).
- Risk: none; same scripts and same artifact names.
- Confidence: low-medium. Not a PR cost; applies to each merge.

### Smaller items

- OPT-N  `windows-msi-check.yml` is a no-op (file `scripts/delivery/windows-build-tools.json` is absent: every real step is skipped); `package-windows.yml` is a manual stub that fails 7 of 7 runs. Delete both, or restore the tool file. Saves about 0.2 runner-min per installer PR; removes red runs. Group G-smoke. Risk none (no check runs today). Confidence high.
- OPT-O  `website.yml` repeats `pnpm --filter web typecheck/lint` (8 s) and `vitest run --project site` (1 s) that `types`, `lint` and `web-tests` already run. Remove the three commands from website.yml: about 9 s runner. Risk none (same command, same inputs: `apps/web/**` triggers both). Group G-smoke. Confidence medium.
- OPT-P  `package.yml` builds a second linux-amd64 `crsp` (no web console, `CGO_ENABLED=0`) for the smoke test and uploads `packaged-program` (never downloaded). A smoke test of the `build.yml` binary would replace 1.1 min per Go PR, but it changes what is smoked (web console embedded, version stamp). Owner decision, not coverage-neutral as written. Group G-smoke.
- Not worth changing (checked): `dev-standards.yml` runs `vitest run scripts/design` and `go test ./scripts/design/wordslint ./apps/controller/internal/lifecyclewords`, which `web-tests` and `go-race` also run. It sets `DESIGN_BASE=origin/<base>`, which the CI web-tests run does not, so the runs are not equal. Cost 4 s + 5 s. Leave it.
- Not worth changing: `bundle-size.test.ts` builds the console in-process (2 s locally) and `build/web` builds it again (20 s). Different outputs (budget check vs embed); keep.

### Not found

- No `sleep`-style waits in vitest tests beyond the three above: `grep` of `setTimeout(|sleep(|delay(` in test files finds `api/mounted.test.tsx` (fake timers) and `Shell.test.tsx` (one short timer). 14 files already use fake timers.
- No `networkidle` use in the files I read (e2e belongs to other agents).
- pytest has no sleeps; its 15 subprocess-heavy tests total about 8 s.
- Every artifact uploaded by `installer-unix.yml` (`installer-linux-amd64`, `installer-darwin-arm64`) is downloaded or reported; `installer.yml` `installer-windows-*`, `lifecycle-msi-logs-*`, `update-window-screenshots`, `packaged-program`, `website-test-results` are evidence uploads (failure reports) and are never downloaded. They are small except `packaged-program` (about 20 MB, 7-day retention, no consumer).

## Totals for the items above (non-overlapping, estimated)

| Item | Wall (min) | Runner-min | Basis |
|---|---|---|---|
| OPT-A | -5.3 | +2.5 (cost) | wall measured, parts estimated |
| OPT-C | included in A (-0.9) | -1.2 | measured + estimated |
| OPT-D | -1.5 (web-tests) | -1.5 | measured ratio |
| OPT-E | 0 | -7.0 (-17 billed with macOS) | measured |
| OPT-H | -1.0 | -6.0 | estimated |
| OPT-I | -1.2 | -3.9 Windows (-7.8 billed) | estimated |
| OPT-K | -0.3 | -3.5 | estimated |
| OPT-J | -0.6 (Windows leg) | -1.0 | measured |
| OPT-G, B, F, L, O, N | -0.5 | -1.0 | estimated |
| OPT-M | 0 | -3.3 per main push | estimated |

Sum of runner-min saved on a PR run (without OPT-A cost, OPT-M): about 24. With OPT-A cost netted: about 21. Wall-clock: about 6.5 min of 21 (almost all from OPT-A).

## (d) Learnings for any project (luismc-delivery)

1. A `needs` edge waits for the end of the dependency whatever the job's `if` says. If a comment says "this job never waits for X", check the timeline: job-start minus X-end. A slow gate job (lint, types) then sets the start of the longest phase (e2e). Split the gate into parallel jobs behind one aggregate check, and report "gate time = max(needs)" in the job table.
2. One shared cache key for every job type is "first writer wins": the entry holds the objects of whichever job saved first and is never refreshed until the lockfile changes. Key the cache per job family and add a date suffix with `restore-keys` fallbacks, and log the restored size per family. Cross-compiling jobs and tools built from source (`go tool`, `go install` of a linter) are the first to show it: a cold 60-100 s compile in a job that "has a cache".
3. Per-file test isolation costs a fixed start-up per file (vitest prints it: about 1.4 s x 314 files, more than all test code). Measure it before tuning individual tests; turn isolation off for DOM tests with a shared cleanup in the setup file, and keep a small isolated project for the leakers. Verify with shuffled order, because a leak can depend on which worker ran which file.
4. A reusable build workflow needs a `targets` input and an `upload` input; otherwise each caller builds and uploads every target. A guard test that lists `upload-artifact` names without a matching `download-artifact` finds the dead ones. An "await findBy(...).catch(() => {})" on something that never appears burns the whole async timeout in every run: grep for `.catch(` after `findBy`/`waitFor`.
5. Duplicate steps across workflows (same command, same inputs) are safe to delete only when the paths that trigger the cheap copy also trigger the full copy; map the paths first, delete second (tokens.css and tray-smoke here).
