# LOOK247 report (G3 part 1: OPT-4, OPT-12, OPT-19)

Status: in progress. Branch LOOK247-go-test-binary-once from origin/main. Source: docs/work/LOOK243-report.md on origin/LOOK243-ci-test-audit.

Files owned (G3): scripts/ci/go-test.sh, go-tiers.mjs, go-tiers.json, go-test-summary.mjs, test_ci_tiers.py. Not OPT-11, OPT-32 (wait for G2).

## Plan
- OPT-4: build each chunked package's test binary once (`go test "$@" -c`), list and run chunks from it through `go tool test2json`.
- OPT-12: with GO_TEST_OS_ONLY=1 the slow packages run whole in the 60 s tier, no chunks.
- OPT-19: `-ldflags='-s -w'` on the go test calls.
- Coverage proof: same Go test names before and after, per OS (go test -json name lists).

## Results
(to fill)
