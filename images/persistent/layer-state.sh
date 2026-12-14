#!/bin/sh
# Read only: the state of a layer added to the running pool (CRSP522), for the
# controller's status:
#   layer-state.sh browsers
#   version|VERSION|done or adding            one per version folder
#   check|VERSION|NAME|ok, fail or skip|TEXT  the last launch check
#   runner|NAME|UP|BUSY|RESTART|VERSIONS|STOPPED  UP and BUSY are 1 or 0; RESTART is 1
#                                             while a restart waits; VERSIONS are
#                                             the layer versions its env file reads;
#                                             STOPPED is 1 for a runner stopped or lost
layer=$1
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
# Helper guard (CRSP802): one copy at a time, and never longer than the bound.
# A second call while one runs answers "busy" (exit 75) at once, so docker
# exec calls never pile up in the container; a call that runs too long is killed.
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
if [ -z "$CRSP_HELPER_GUARDED" ] && command -v timeout >/dev/null 2>&1; then
  CRSP_HELPER_GUARDED=1 exec timeout -s KILL "${CRSP_HELPER_BOUND:-25}" sh "$0" "$@"
fi
# bounded SECONDS CMD [ARG...] prints what CMD prints and waits at most SECONDS
# for it (OPS120). A process in the D state (uninterruptible disk sleep) ignores
# SIGKILL, and `timeout` and `$(...)` wait for it, so nothing here waits for a
# helper that did not answer: it is left behind, its output is dropped, and the
# status is 124. CMD may be a shell function.
bounded() {
  b_s=$1; shift
  b_f=$(mktemp "${TMPDIR:-/tmp}/crsp-bounded.XXXXXX" 2>/dev/null) || return 125
  rm -f "$b_f.done"
  ( "$@" >"$b_f" 2>/dev/null; : >"$b_f.done" ) </dev/null >/dev/null 2>&1 &
  b_i=0; b_n=$((b_s * 5))
  while [ ! -e "$b_f.done" ]; do
    if [ "$b_i" -ge "$b_n" ]; then rm -f "$b_f"; return 124; fi
    sleep 0.2 2>/dev/null || sleep 1
    b_i=$((b_i + 1))
  done
  cat "$b_f" 2>/dev/null; rm -f "$b_f" "$b_f.done"
  return 0
}
PROC_TIMEOUT=${CRSP_PROC_TIMEOUT:-20}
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
[ "$layer" = browsers ] || { echo "layer $layer has no state here" >&2; exit 2; }
L=$DEPS/layers/$layer
for d in "$L"/*/ "$L"/.*.tmp/; do
  [ -d "$d" ] || continue
  v=$(basename "$d")
  case "$v" in
  .*.tmp)
    v=${v#.}
    echo "version|${v%.tmp}|adding"
    continue
    ;;
  esac
  # a layer the pool user did not make (the pool uid changed) needs a fresh add
  if [ -f "$d/.done" ] && [ "$(stat -c %u "$d" 2>/dev/null)" = "$(id -u)" ]; then echo "version|$v|done"; else echo "version|$v|adding"; fi
  [ -f "$d/check" ] && grep '|' "$d/check" | sed "s#^#check|$v|#"
done
# one read of every command line for all runners, never one scan per runner
cmds=$(bounded "$PROC_TIMEOUT" sh -c 'cat /proc/[0-9]*/cmdline 2>/dev/null | tr "\0" "\n"')
for e in "$STATE"/runners.d/*.env; do
  [ -e "$e" ] || continue
  n=$(basename "$e" .env)
  up=0
  if [ ! -e "$STATE/runners.d/$n.stopped" ] && [ -f "$RUN/$n.pid" ] && kill -0 "$(cat "$RUN/$n.pid")" 2>/dev/null; then up=1; fi
  busy=0
  if [ -e "$STATE/busy/$n" ]; then
    busy=1
  else
    case "$cmds" in *"$STATE/$n/bin/Runner.Worker"*) busy=1 ;; esac
  fi
  restart=0
  [ -e "$STATE/runners.d/$n.restart" ] && restart=1
  vs=$(sed -n "s#^\. $L/\([0-9.]*\)/env\$#\1#p" "$e" | tr '\n' ' ' | sed 's/ $//')
  stopped=0
  { [ -e "$STATE/runners.d/$n.stopped" ] || [ -e "$STATE/runners.d/$n.lost" ]; } && stopped=1
  echo "runner|$n|$up|$busy|$restart|$vs|$stopped"
done
