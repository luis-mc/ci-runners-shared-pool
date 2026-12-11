#!/bin/sh
# One line per persistent runner of the pool container for the agent:
#   NAME|RUNNING|LOST|PROBLEM|NOTE   (RUNNING is 1 when the supervisor has the runner up, else 0;
#   LOST is the reason when GitHub deleted the runner's registration, else empty;
#   PROBLEM is the reason when its listener could not connect to GitHub, else empty;
#   NOTE is why the supervisor started its listener again in the last day, OPS111)
# An entry that crsp does not list in runners.manifest is listed too, as not running:
# crsp must still see it to put it back on the manifest when a record owns it (CRSP802).
# Read only (runners R5.93, OPS70). A runner is in the list when its entry file
# (or only its `.lost` marker) is in runners.d, the files the supervisor and
# report.sh go by.
STATE=${CRSP_STATE_DIR:-/state}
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
# A runner with only a `.lost` marker (an add that failed after it removed the
# entry file, CRSP385) is listed too: it is not running and its registration
# is lost, so the controller registers it again.
for f in "$STATE"/runners.d/*.env "$STATE"/runners.d/*.lost; do
  [ -e "$f" ] || continue
  case "$f" in
  *.lost)
    n=$(basename "$f" .lost)
    [ -e "$STATE/runners.d/$n.env" ] && continue
    printf '%s|0|%s\n' "$n" "$(head -n1 "$f" | tr -d '|\r')"
    continue
    ;;
  esac
  n=$(basename "$f" .env)
  up=0
  if [ ! -e "$STATE/runners.d/$n.stopped" ] && [ -f "$RUN/$n.pid" ] && kill -0 "$(cat "$RUN/$n.pid")" 2>/dev/null; then up=1; fi
  lost=
  # the supervisor's marker, or the listener log itself: an older supervisor
  # keeps starting the runner and writes no marker
  if [ -f "$STATE/runners.d/$n.lost" ]; then
    lost=$(head -n1 "$STATE/runners.d/$n.lost" | tr -d '|\r')
  else
    f=$(ls -1 "$STATE/$n/_diag"/Runner_*.log 2>/dev/null | sort | tail -n 1)
    if [ -n "$f" ] && { [ ! -f "$STATE/$n/.runner" ] || [ "$f" -nt "$STATE/$n/.runner" ]; } &&
      grep -qi -e 'registration has been deleted' -e 'registration was not found' "$f"; then
      lost="the registration of this runner was deleted at GitHub"
    fi
  fi
  problem=
  [ -f "$STATE/runners.d/$n.problem" ] && problem=$(head -n1 "$STATE/runners.d/$n.problem" | tr -d '|\r')
  # a restart note (time on line 1, words on line 2) is shown for a day (OPS111)
  note=
  if [ -f "$STATE/runners.d/$n.note" ]; then
    nt=$(head -n1 "$STATE/runners.d/$n.note")
    case "$nt" in '' | *[!0-9]*) nt=0 ;; esac
    if [ $(($(date +%s) - nt)) -lt "${CRSP_NOTE_TTL:-86400}" ]; then
      note=$(sed -n 2p "$STATE/runners.d/$n.note" | tr -d '|\r')
    fi
  fi
  # the fourth and fifth fields only when there is a problem or a note: a line stays NAME|RUNNING|LOST
  if [ -n "$note" ]; then
    printf '%s|%s|%s|%s|%s\n' "$n" "$up" "$lost" "$problem" "$note"
  elif [ -n "$problem" ]; then printf '%s|%s|%s|%s\n' "$n" "$up" "$lost" "$problem"; else printf '%s|%s|%s\n' "$n" "$up" "$lost"; fi
done
