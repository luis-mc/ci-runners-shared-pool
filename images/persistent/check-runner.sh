#!/bin/sh
# Looks for damaged files in one runner's own folders and sets them aside (CRSP635):
#   check-runner.sh NAME
#   OK|NAME                          nothing is damaged
#   DAMAGED|NAME|ERROR|ASIDE         ERROR is the first error, its path relative to
#                                    the volume; ASIDE is the folder the runner's
#                                    files were moved to, empty while the runner is busy
# Only a read of the two folders runs here (find); damaged means the file system
# said `Bad message`, `Structure needs cleaning` or `Input/output error`. An idle
# or stopped runner is set aside: both folders are renamed into `.damaged/` (a
# damaged tree is never deleted, a delete can hang or fail), its entry file goes
# and a `.lost` marker keeps it listed, so the controller registers it again with
# a fresh folder. A runner that is busy is left alone and tried on the next pass.
name=$1
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
case "$name" in *[!A-Za-z0-9._-]* | "" | .*) echo "runner name $name cannot be used" >&2; exit 2 ;; esac
bad=
if [ -n "$CRSP_DAMAGED_REASON" ]; then
  bad="$name: $CRSP_DAMAGED_REASON"
else
  for e in config.sh run.sh safe_sleep.sh bin/Runner.Listener bin/Runner.Worker; do
    if [ -f "$STATE/$name/$e" ] && [ ! -s "$STATE/$name/$e" ]; then
      bad="$name/$e: the file is empty"
      break
    fi
  done
fi
if [ -z "$bad" ]; then
  err=$(find "$STATE/$name" "$DEPS/$name" -xdev 2>&1 >/dev/null)
  bad=$(printf '%s\n' "$err" | grep -iE 'Bad message|Structure needs cleaning|Input/output error' | head -n 1)
fi
if [ -z "$bad" ]; then
  echo "OK|$name"
  exit 0
fi
first=$(printf '%s\n' "$bad" | sed "s#$STATE/##; s#$DEPS/##; s/[|\r]/ /g")
busy=0
[ -e "$STATE/busy/$name" ] && busy=1
if [ "$busy" = 0 ]; then
  # one read of every command line (a process that ends meanwhile is no error)
  cmds=$(cat /proc/[0-9]*/cmdline 2>/dev/null | tr '\0' '\n')
  case "$cmds" in *"$STATE/$name/bin/Runner.Worker"*) busy=1 ;; esac
fi
if [ "$busy" = 1 ]; then
  printf 'DAMAGED|%s|%s|\n' "$name" "$first"
  exit 0
fi
stamp=$(date -u +%Y%m%dT%H%M%SZ)
# the supervisor ends a runner whose entry file is gone
rm -f "$STATE/runners.d/$name.env" "$STATE/runners.d/$name.stopped"
mkdir -p "$STATE/.damaged" "$DEPS/.damaged" || exit 1
i=0
while [ -f "$RUN/$name.pid" ] && kill -0 "$(cat "$RUN/$name.pid" 2>/dev/null)" 2>/dev/null; do
  i=$((i + 1))
  [ "$i" -gt "${CRSP_ADD_WAIT:-30}" ] && break
  sleep 1
done
aside=$STATE/.damaged/$name.$stamp
[ -e "$STATE/$name" ] && { mv "$STATE/$name" "$aside" || exit 1; }
[ -e "$DEPS/$name" ] && { mv "$DEPS/$name" "$DEPS/.damaged/$name.$stamp" || true; }
echo "its files were damaged and were set aside" >"$STATE/runners.d/$name.lost"
printf 'DAMAGED|%s|%s|%s\n' "$name" "$first" "$aside"
