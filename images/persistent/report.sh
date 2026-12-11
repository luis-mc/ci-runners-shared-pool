#!/bin/sh
# One line per persistent runner of the pool container for the agent:
#   NAME|DEPENDENCY_BYTES|UNCLEAN_REASON
# Read only (runners R5.90, R5.91). The reason comes from crsp-clean.json.
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
# Helper guard (CRSP802): one copy at a time, and never longer than the bound.
# A second call while one runs answers "busy" (exit 75) at once, so docker
# exec calls never pile up in the container; a call that runs too long is killed.
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
if [ -z "$CRSP_HELPER_GUARDED" ] && command -v timeout >/dev/null 2>&1; then
  CRSP_HELPER_GUARDED=1 exec timeout -s KILL "${CRSP_HELPER_BOUND:-25}" sh "$0" "$@"
fi
mkdir -p "$RUN" 2>/dev/null
GUARD_DIR=$RUN/lock.$(basename "$0" .sh)
if ! mkdir "$GUARD_DIR" 2>/dev/null; then
  gp=$(cat "$GUARD_DIR/pid" 2>/dev/null)
  # a holder that ended but was not reaped yet (a zombie) holds nothing
  gst=$(sed 's/.*) //' "/proc/$gp/stat" 2>/dev/null | cut -c1)
  if [ -n "$gp" ] && kill -0 "$gp" 2>/dev/null && [ "$gst" != Z ]; then echo "$(basename "$0") is already running" >&2; exit 75; fi
  rm -rf "$GUARD_DIR"
  mkdir "$GUARD_DIR" 2>/dev/null || { echo "$(basename "$0") is already running" >&2; exit 75; }
fi
echo $$ >"$GUARD_DIR/pid"
trap 'rm -rf "$GUARD_DIR"' EXIT
for f in "$STATE"/runners.d/*.env; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .env)
  kb=0
  [ -d "$DEPS/$n" ] && kb=$(du -sk "$DEPS/$n" 2>/dev/null | cut -f1)
  reason=
  if [ -f "$STATE/$n/crsp-clean.json" ]; then
    reason=$(sed -n 's/.*"unclean_reason":"\(\([^"\\]\|\\.\)*\)".*/\1/p' "$STATE/$n/crsp-clean.json" | head -n1 | sed 's/\\"/"/g; s/\\\\/\\/g')
  fi
  printf '%s|%s|%s\n' "$n" "$(( ${kb:-0} * 1024 ))" "$reason"
done
