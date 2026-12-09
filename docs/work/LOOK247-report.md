# LOOK247 report (G3 part 1: OPT-4, OPT-12, OPT-19)

Status: in progress. Branch LOOK247-go-test-binary-once from origin/main. Source: docs/work/LOOK243-report.md on origin/LOOK243-ci-test-audit.

Files owned (G3): scripts/ci/go-test.sh, go-tiers.mjs, go-tiers.json, go-test-summary.mjs, test_ci_tiers.py. Not OPT-11, OPT-32 (wait for G2).

## Plan
- OPT-4: build each chunked package's test binary once (`go test "$@" -c`), list and run chunks from it through `go tool test2json`.
- OPT-12: with GO_TEST_OS_ONLY=1 the slow packages run whole in the 60 s tier, no chunks.
- OPT-19: `-ldflags='-s -w'` on the go test calls.
- Coverage proof: same Go test names before and after, per OS (go test -json name lists).

## Results (local, 4 cores, go1.27.4, shard 3/4 with -race -count=1; Windows/macOS mode = GO_TEST_OS_ONLY=1, no -race)

Coverage (go test -json name lists, same flags before and after):
- Linux shard 3/4: 1184 test names before, 1184 after, none only on one side; results equal (1180 pass, 4 skip).
- OS mode (all OS-specific packages): 2693 names before, 2693 after, identical (2686 pass, 7 skip).
- A first run of the old script lost one name (store chunk hit the 60 s limit under load); the rerun is the one compared.

Timing (M):
- OS mode: 111 s -> 41 s (12 chunk runs become 5 whole-package runs): -70 s on this machine.
- Linux shard 3/4, warm local cache: 412 s -> 410 s. No gain locally: the audit's saving is the cold non-race build of the first chunk of each shard (72-110 s in CI, D), and a warm local cache already holds it. Not measurable here; the item stays E. CI shows it as the chunk phase of each race shard (first chunk 72-110 s overhead -> about 8 s build per chunked package); read it in the Go test step times of the CI run on this PR and compare with RELEASE runs of main (race 3: 620 s step).
- OPT-19 (-s -w): E, link about 20% faster per binary (audit M); shows in the same step times.

Tests: scripts/ci/test_ci_tiers.py 12 passed (3 new: OS mode runs slow packages whole, Linux still chunks, script structure).

Notes: -skip (quarantine), -count, -shuffle, -parallel, -short, -v, -failfast go to the binary as -test.*; every other flag is a build flag. test2json gets the full import path, so package names match `go test -json`.
