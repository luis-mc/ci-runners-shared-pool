# LOOK254 report: G11 Go guard tests (OPT-20, OPT-25, OPT-29)

Status: implemented, checks running.

## Changes (test files only)
- OPT-25 `guards/conflict_markers_guard_test.go`: skip lines whose first byte is not `<`, `=`, `>` before the 3 anchored regexps.
- OPT-20 pre-checks: `consolepath_test.go` (bytes.Contains of the fragments `retired` needs), `registry/core/notelemetry_test.go` (full parse only when otel/otel or otel/log/global is imported; the ImportsOnly pass stays), `addresses/guard_test.go` ("://" and host/suffix pre-check; `walkGoStrings` takes a pre-check), `audit/words_scan_test.go` (action-word pre-check). All parse with SkipObjectResolution.
- OPT-29 `backend/sys/waitdelay_test.go`: 3 s ctx deadline to 1 s (assertion `took <= 30 s` unchanged).

## Numbers (local, -count=1, same command before and after)
| test | before | after |
|---|---|---|
| TestGuardNoConflictMarkers | 0.26-0.27 s (1.01 cold) | 0.13-0.14 s |
| TestNoStrayConsolePath | 0.52-0.53 s | 0.16-0.22 s |
| TestNoTelemetryInSource | 0.42-0.47 s | 0.04-0.05 s |
| TestNoLiteralVMImageHostsInGo | 0.31-0.35 s | 0.06-0.07 s |
| TestNoLiteralAddressesInGo | 0.27-0.28 s | 0.05-0.06 s |
| TestEveryEmittedActionHasASentence | 0.34-0.41 s | 0.15-0.16 s |
| TestRunReturnsOnCancelWhenChildKeepsPipes | 3 s (deadline) | 1 s |
The audit's M figure for OPT-25 is 8.0 s to 1.5 s on the CI-size tree; the local tree is smaller. OPT-20 and OPT-29 are E items; CI shows them as shorter guards/controller test durations.

## Coverage
Same tests, same assertions: 68 passing tests/subtests in the six packages after; before count in the PR body. Planted `<<<<<<<`, `=======`, `>>>>>>>` lines in a scanned file are still reported. A source that fails to parse and holds none of the pre-check words is no longer reported by these scans (the compile step reports it first).
