#!/bin/sh
# The launch check of a layer added to the running pool (CRSP522):
#   check-layer.sh browsers VERSION
# For each runner it looks for the Chromium headless shell its jobs downloaded
# under the runner's PLAYWRIGHT_BROWSERS_PATH (/deps/RUNNER/playwright) and runs
# `ldd` on it with the layer's env: a library that is "not found" fails the
# check. A runner that downloaded no browser yet cannot be checked: it is
# skipped and says so. One line per runner, NAME|ok|, NAME|fail|LIBRARIES or
# NAME|skip|REASON; the same lines are kept in the layer's `check` file. The
# exit code is 1 when a runner failed.
layer=$1 version=$2
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
LDD=${CRSP_LDD:-ldd}
[ "$layer" = browsers ] || { echo "layer $layer has no launch check" >&2; exit 2; }
case "$version" in "" | *[!0-9.]* | .* | *. | *..*) echo "version $version cannot be used" >&2; exit 2 ;; esac
base=$DEPS/layers/$layer/$version
[ -f "$base/.done" ] || { echo "the layer is not added" >&2; exit 2; }

# chromium_of prints the newest Chromium binary under one browsers folder.
chromium_of() {
  for f in "$1"/chromium_headless_shell-*/chrome-headless-shell-linux*/chrome-headless-shell \
    "$1"/chromium_headless_shell-*/chrome-linux/headless_shell \
    "$1"/chromium-*/chrome-linux*/chrome; do
    [ -x "$f" ] && echo "$f"
  done | sort -r | head -n 1
}

failed=0
out=$(
  for e in "$STATE"/runners.d/*.env; do
    [ -e "$e" ] || continue
    n=$(basename "$e" .env)
    bin=$(chromium_of "$DEPS/$n/playwright")
    if [ -z "$bin" ]; then
      echo "$n|skip|no browser downloaded yet"
      continue
    fi
    missing=$( (. "$base/env" && "$LDD" "$bin") 2>&1 | grep 'not found' | awk '{print $1}' | sort -u | tr '\n' ' ' | sed 's/ $//')
    if [ -n "$missing" ]; then
      echo "$n|fail|$missing"
    else
      echo "$n|ok|"
    fi
  done
)
printf '%s\n' "$out" | grep -q '|fail|' && failed=1
printf '%s\n' "$out" >"$base/check.new" && mv -f "$base/check.new" "$base/check"
[ -n "$out" ] && printf '%s\n' "$out"
exit "$failed"
