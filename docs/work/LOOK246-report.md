# LOOK246 report: one migrated DB template per test process (LOOK243 group G2, OPT-3)

Status: DONE (pending final gate). Branch `LOOK246-go-store-template` from origin/main. Release: RELEASE-137.

## Scope
Files (group G2): `apps/controller/internal/store/store.go`, `apps/controller/internal/store/querycount.go`. Nothing else.

## Change
1. Behind a `sync.Once`, build one migrated DB per test process with `openPath`, `Close()` it (WAL checkpointed), read its bytes.
2. `OpenForTests` and `OpenCounted` write those bytes into the empty data dir (own file per test), then call `openPath`; its `migrate` is a no-op `Up`.
3. Template build fails: fall back to the current path (migrate from empty).
4. `store.Open` (fsync) and the `Test*Migration*` Down/Up tests are unchanged.

## Measurement (M item)
Method (same as the audit): `go test -race -p 1 -count=1 -json` on the 11 packages scheduler, settings, hooks, registry/records, insights/collect, audit, machinehealth, api, backup, store, cmd/crsp; sum of package elapsed seconds; count of tests that pass.

| Package | before (s) | after (s) |
|---|---|---|
| cmd/crsp | 66.5 | 51.9 |
| api | 85.8 | 27.0 |
| audit | 20.5 | 5.6 |
| backup | 31.1 | 16.4 |
| hooks | 46.5 | 6.7 |
| insights/collect | 21.3 | 4.0 |
| machinehealth | 17.5 | 3.8 |
| registry/records | 30.1 | 4.4 |
| scheduler | 143.3 | 15.0 |
| settings | 49.6 | 5.2 |
| store | 298.1 | 184.9 |
| **total** | **810.5** | **324.9** (-485.6 s, -60%) |

Audit's own figures for the same method: 708.6 -> 288.4 s (different machine day, same shape).

## Coverage unchanged
Per-test `go test -json` results of both runs: 998 tests pass, 0 fail, 7 skip (the same skips) in both. The sorted list of (package, test name) pairs is identical (`diff` empty). No test, assertion or file touched besides store.go and querycount.go. Each test still gets its own file copied from the template, so tests are independent. A broken migration fails the template build, which falls back to migrating from empty, so the failing migration still fails every test. `Test*Migration*` Down/Up tests and `store.Open` unchanged.

Other packages that use the helper also pass with -race: debugaccess, history, listenaddr, logs, metrics, notify, registry/mirror, timers, crsp-lifecycle-test. golangci-lint on store: 0 issues.

## Not done
The optional deletion of the private template copies in debugaccess and notify (not G2 files).
