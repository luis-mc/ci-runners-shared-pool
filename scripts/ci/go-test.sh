#!/usr/bin/env bash
# Runs `go test ./...` and fails when no test ran (STACKSPEC 11.3: a suite that
# finds zero tests must fail, not pass). Extra arguments go to `go test`.
#
# CRSP201: runs `go test -json`, not `-v` (about 122k log lines). The JSON goes
# to $GO_TEST_JSON (default test-results/go-test.json; CI uploads it as the
# artifact ci-go-test-times-<os>). The log gets one line per package, the output
# of failed tests, the package times and the 20 slowest tests. The exit code is
# go test's own; a run with no passing test exits 1.
#
# CRSP209 (G1): `go test -timeout` limits one package binary, not one test, so the
# packages run in three tiers (scripts/ci/go-tiers.json): unit 10 s (every package
# not listed), integration 60 s, and chunked (OPS82): the packages over 60 s run in
# chunks of their tests, each with the 60 s limit. All runs share one JSON file and one summary.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# CRSP377 (S9, DS264, DL-121): the Go flake quarantine, .delivery/quarantine.json ({"tests": [{"test": "TestX",
# "task": "CRSP999", "review": "YYYY-MM-DD"}]}, checked by scripts/delivery/quarantine_check.py). The blocking run
# leaves the listed tests out with `go test -skip`; GO_TEST_QUARANTINE=only runs just those tests (the
# non-blocking CI step, which reports and never fails the run). A quarantined test is never retried until it passes
# (DL-99 G3). Top-level test names only: a name that is not a plain Go identifier is ignored.
qnames=$(python3 scripts/delivery/quarantine_check.py names 2>/dev/null | grep -E '^[A-Za-z0-9_]+$' | paste -sd'|' - || true)
if [ "${GO_TEST_QUARANTINE:-}" = only ]; then
  if [ -z "$qnames" ]; then
    echo "quarantine: no quarantined Go test"
    exit 0
  fi
  echo "quarantine: running ${qnames//|/, } (non-blocking)"
  exec go test -count=1 -timeout 60s -ldflags='-s -w' "$@" -run "^($qnames)\$" ./...
fi
if [ -n "$qnames" ]; then
  echo "quarantine: leaving out ${qnames//|/, } (they run in the non-blocking step)"
  set -- "$@" -skip "^($qnames)\$"
fi
# LOOK247 (OPT-19): the test binaries are linked without the symbol table and DWARF (-s -w): the link is
# about 20% faster and nothing reads them. Stack traces and race reports use the function table, which stays.
ldflags=(-ldflags='-s -w')
json="${GO_TEST_JSON:-test-results/go-test.json}"
# CRSP313: GO_TEST_SHARD=K/N runs one share of the packages and chunks (the tests job runs N
# shards in parallel); unset, it runs everything (the local gate). CRSP750: GO_TEST_OS_ONLY=1 (Windows, macOS)
# runs only the packages with OS-specific code (scripts/ci/go-os-packages.mjs, read by go-tiers.mjs).
# CRSP318: GO_TEST_RERUN=FILE (written by scripts/ci/rerun_plan.py on a dispatch run after a red run) with
# mode "narrow" runs only the listed invocations (failed tests plus the packages of changed code), each with
# the integration limit of 60 s. Any other mode, or no file, runs everything below.
if [ -n "${GO_TEST_RERUN:-}" ] && [ -f "$GO_TEST_RERUN" ] &&
  [ "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["mode"])' "$GO_TEST_RERUN")" = narrow ]; then
  if [ "$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["invocations"]))' "$GO_TEST_RERUN")" = 0 ]; then
    echo "rerun: no failed test in this shard and no changed package: nothing to run"
    exit 0
  fi
  rc_file=$(mktemp)
  trap 'rm -f "$rc_file"' EXIT
  set +e
  {
    # one line per invocation: package, a tab, the -run regex (empty: the whole package)
    while IFS=$'\t' read -r pkg run; do
      [ -n "$pkg" ] || continue
      if [ -n "$run" ]; then
        go test -json -timeout 60s "${ldflags[@]}" "$@" -run "$run" "$pkg" || echo "$?" >> "$rc_file"
      else
        go test -json -timeout 60s "${ldflags[@]}" "$@" "$pkg" || echo "$?" >> "$rc_file"
      fi
    done < <(python3 -c 'import json,sys
for i in json.load(open(sys.argv[1]))["invocations"]:
    print(i[0] + "\t" + (i[2] if len(i) > 2 and i[1] == "-run" else ""))' "$GO_TEST_RERUN")
  } | node scripts/ci/go-test-summary.mjs "$json"
  sum_rc=${PIPESTATUS[1]}
  set -e
  go_rc=0
  while read -r r; do [ "$r" -eq 0 ] || go_rc=$r; done < "$rc_file"
  if [ "$go_rc" -ne 0 ]; then
    echo "Go tests failed with exit code $go_rc" >&2
    exit "$go_rc"
  fi
  exit "$sum_rc"
fi
tiers() { go list ./... | node scripts/ci/go-tiers.mjs "$1" ${GO_TEST_SHARD:+"$GO_TEST_SHARD"}; }
unit_pkgs=$(tiers unit)
integration_pkgs=$(tiers integration)
chunked_pkgs=$(tiers chunks)
rc_file=$(mktemp)
bin_dir=$(mktemp -d)
trap 'rm -f "$rc_file"; rm -rf "$bin_dir"' EXIT
# The go test flags split in two for the chunked packages: build flags go to `go test -c`, test flags
# go to the binary as -test.<name> (an unknown flag is a build flag).
build_args=()
test_args=()
args=("$@")
i=0
while [ "$i" -lt "${#args[@]}" ]; do
  a=${args[$i]}
  case "$a" in
    -skip | -count | -shuffle | -parallel)
      test_args+=("-test.${a#-}=${args[$((i + 1))]}")
      i=$((i + 1))
      ;;
    -skip=* | -count=* | -shuffle=* | -parallel=* | -short | -v | -failfast) test_args+=("-test.${a#-}") ;;
    *) build_args+=("$a") ;;
  esac
  i=$((i + 1))
done
set +e
{
  if [ -n "$unit_pkgs" ]; then
    # shellcheck disable=SC2086
    go test -json -timeout 10s "${ldflags[@]}" "$@" $unit_pkgs || echo "$?" >> "$rc_file"
  fi
  if [ -n "$integration_pkgs" ]; then
    # shellcheck disable=SC2086
    go test -json -timeout 60s "${ldflags[@]}" "$@" $integration_pkgs || echo "$?" >> "$rc_file"
  fi
  # OPS82 (G1): the timeout flag limits one package binary, so a package over 60 s runs in chunks:
  # each chunk runs a share of its tests, with the integration limit of 60 s.
  # The chunk count per package is in go-tiers.json. `chunks` prints one line per chunk: package, chunk count,
  # chunk index (nothing with GO_TEST_OS_ONLY=1: LOOK247 OPT-12, Windows and macOS run these packages whole
  # in the integration tier, without -race, so no chunk is needed there).
  # LOOK247 (OPT-4): each chunked package is built once (`go test -c`, the same flags, so the same -race build);
  # the test list comes from that binary and each chunk runs it under `go tool test2json`, which writes the same
  # JSON events as `go test -json`. Same -run sets, same 60 s limit per chunk, same working directory.
  prev=""
  bin=""
  while read -r pkg count k; do
    [ -n "$pkg" ] || continue
    if [ "$pkg" != "$prev" ]; then
      prev=$pkg
      bin="$bin_dir/$(printf '%s' "$pkg" | tr -c 'A-Za-z0-9' '_').test"
      rm -f "$bin"
      if ! go test -c "${ldflags[@]}" "${build_args[@]}" -o "$bin" "$pkg"; then
        echo "$?" >> "$rc_file"
        printf '{"Action":"build-fail","ImportPath":"%s"}\n' "$(go list -f '{{.ImportPath}}' "$pkg")"
        bin=""
        continue
      fi
      # packaging/hooks builds crsp inside a test (`go build`, no -race). The old `-list` pass, which compiled without
      # -race, left that build cached; now it is warmed here, outside the 60 s test limit, as before.
      case "$pkg" in ./packaging/hooks) go build -o /dev/null ./apps/controller/cmd/crsp || true ;; esac
      pkg_dir=$(go list -f '{{.Dir}}' "$pkg")
      pkg_path=$(go list -f '{{.ImportPath}}' "$pkg")
    fi
    [ -n "$bin" ] && [ -x "$bin" ] || continue
    names=$(cd "$pkg_dir" && "$bin" -test.list '.' | grep -E '^(Test|Example|Fuzz)' || true)
    integration_run=$(printf '%s
' "$names" | awk -v n="$count" -v k="$k" 'NF && (NR - 1) % n == k { a = a (a ? "|" : "") $0 } END { if (a) print "^(" a ")$" }')
    [ -n "$integration_run" ] || continue
    (cd "$pkg_dir" && go tool test2json -p "$pkg_path" -t "$bin" -test.v=test2json -test.paniconexit0 -test.timeout=60s \
      "${test_args[@]}" -test.run="$integration_run") || echo "$?" >> "$rc_file"
  done <<< "$chunked_pkgs"
} | node scripts/ci/go-test-summary.mjs "$json"
sum_rc=${PIPESTATUS[1]}
set -e
go_rc=0
while read -r r; do
  [ "$r" -eq 0 ] || go_rc=$r
done < "$rc_file"
if [ "$go_rc" -ne 0 ]; then
  echo "Go tests failed with exit code $go_rc" >&2
  exit "$go_rc"
fi
exit "$sum_rc" # 0 passed, 3 zero-test guard, 4 or other: the summary itself broke
