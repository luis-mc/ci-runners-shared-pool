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
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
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
for e in "$STATE"/runners.d/*.env; do
  [ -e "$e" ] || continue
  n=$(basename "$e" .env)
  up=0
  if [ ! -e "$STATE/runners.d/$n.stopped" ] && [ -f "$RUN/$n.pid" ] && kill -0 "$(cat "$RUN/$n.pid")" 2>/dev/null; then up=1; fi
  busy=0
  if [ -e "$STATE/busy/$n" ]; then
    busy=1
  else
    for c in /proc/[0-9]*/cmdline; do
      tr '\0' ' ' <"$c" 2>/dev/null | grep -qF "$STATE/$n/bin/Runner.Worker" && {
        busy=1
        break
      }
    done
  fi
  restart=0
  [ -e "$STATE/runners.d/$n.restart" ] && restart=1
  vs=$(sed -n "s#^\. $L/\([0-9.]*\)/env\$#\1#p" "$e" | tr '\n' ' ' | sed 's/ $//')
  stopped=0
  { [ -e "$STATE/runners.d/$n.stopped" ] || [ -e "$STATE/runners.d/$n.lost" ]; } && stopped=1
  echo "runner|$n|$up|$busy|$restart|$vs|$stopped"
done
