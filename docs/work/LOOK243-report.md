# LOOK243 CI test audit (report)

Status: IN PROGRESS (step 1 baseline done; step 2 suite reads running). Branch `LOOK243-ci-test-audit` from origin/main 08c4da43. Research only, no PR, no code or test change.

## Method
- Timings: GitHub REST API (`gh api`), 279 green + 200 failed CI runs listed; job/step durations from the 150+ green runs since 2026-11-28 (n per row below). Job logs of full green runs 48142900269, 48161697521 (CRSP744-integration), 47775966256 read for per-package / per-test detail.
- Artifacts (ci-e2e-times-*, ci-run-times, ci-go-test-times-*) could NOT be downloaded: the zip redirect host (blob.core.windows.net) is refused by the cloud proxy. Per-test data comes from job logs instead (go-test-summary 20-slowest lists, Playwright line reporter timestamps) and from the repo's recorded weights (scripts/ci/e2e-weights.json, scripts/ci/go-tiers.json).
- Note: the brief says 6 e2e shards; ci.yml has 4 (`matrix.shard: [1,2,3,4]`).

## (a) Baseline, per job (green runs since 2026-11-28, minutes)

| Job | n | median | max | Main step (median) |
|---|---|---|---|---|
| base image amd64 (build only) | 87 | 14.8 | 29.1 | llvm layer 7.9, browsers layer 2.3, windows-packaging 1.3, layer checks 1.0 |
| lifecycle / windows arm64 | 76 | 10.0 | 15.3 | MSI build 3.4, lifecycle steps 5.0 |
| e2e shard 1 | 64 | 9.9 | 16.0 | gating 8.1 + Bulletin guards 4.3 |
| e2e shard 2 | 64 | 8.9 | 13.7 | gating 8.1 |
| e2e shard 3 | 74 | 8.7 | 14.9 | gating 8.1 |
| e2e shard 4 | 67 | 8.7 | 19.1 | gating 8.1 |
| Go tests (race) 4 | 75 | 8.4 | 11.3 | go test 7.5 |
| Go tests (race) 3 | 65 | 7.8 | 11.6 | go test 7.0 |
| Go tests (windows-latest) | 58 | 7.7 | 10.2 | go test 7.1 |
| lifecycle / windows x64 | 76 | 7.4 | 10.5 | MSI build 3.8, lifecycle steps 2.2 |
| base image arm64 (build only) | 88 | 7.1 | 8.8 | llvm layer 5.9 |
| Go tests (race) 1 | 72 | 7.1 | 9.7 | go test 6.2 |
| Go tests (race) 2 | 68 | 6.7 | 10.2 | go test 5.8 |
| lint | 95 | 6.4 | 8.5 | golangci-lint 2.4, Go lint GOOS=windows 1.8, web lint 0.5, CI py tests 0.5 |
| Go tests (macos-latest) | 65 | 5.8 | 13.2 | go test 5.2 |
| codegen and types | 100 | 4.7 | 6.6 | codegen drift 2.0, type check 1.3 |
| web tests and lifecycle conformance | 64 | 3.6 | 5.5 | vitest+guards 2.1 |
| build / 6 Go targets | 105 | 1.4-2.3 each (~9.7 total) | 5.1 | build ~1.1 |
| build / web console | 106 | 0.5 | 0.8 | |
| small jobs (decide, carry, records, verify, ...) | | < 0.4 each | | |

Full run (everything ran), sum of job minutes: 99-161 runner-min (median ~125). Wall clock of a release run: ~21 min (48161697521: 20.9, 48030082014: 22.0, 47742358417: 20.8).

Suite sizes seen in logs: Go linux race 4 shards = 1178 + 1205 + 1218 + 1636 tests; Go windows 2624, macOS 2616 (OS-only packages); vitest 297 files / 2907 tests; e2e: shard 3 'files' run 1059 tests in 10.8 min, shard 1 549 tests on 3 workers in 8.4 min, ux-routes 16 slices x 24 tests at 18-22 s each.

### Critical path of a release run (48161697521)
build ends at 3.1 min, but every e2e shard starts at 8.9 min: `e2e-shards` (and `image`) list `lint` and `types` in `needs`, so they wait for lint (ends 8.9) even on a release run where their `if` ignores the lint/types result. Same in 48142900269 (e2e and image start at 8.0). The run's tail is then e2e shard 1 (ends 20.8) or base image amd64 (ends 22.9).

## Steps
- [x] 0 setup (gh REST works; artifacts blocked by proxy)
- [x] 1 baseline timings
- [ ] 2 suite reads (Go, vitest/pytest, e2e, workflows)
- [ ] 3 ranked list + owner groups
- [ ] 4 learnings
