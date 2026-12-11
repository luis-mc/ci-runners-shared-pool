#!/bin/sh
# Removes one persistent runner from the pool container (CRSP802):
#   remove-runner.sh NAME
# Takes its name off the manifest, removes its entry file and every marker, ends
# its listener (TERM, then KILL after a few seconds) and waits until its session
# is gone, and only then deletes its folder and dependency folder. A listener
# that is still running when its folder goes would keep retrying with dead
# credentials; a later runner of the same name would meet it. Safe to run twice.
name=$1
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
case "$name" in *[!A-Za-z0-9._-]* | "" | .*) echo "runner name $name cannot be used" >&2; exit 2 ;; esac
WAIT=${CRSP_REMOVE_WAIT:-30}
KILL_AFTER=${CRSP_KILL_AFTER:-10}
sh "$(dirname "$0")/manifest.sh" drop "$name" || true
rm -f "$STATE/runners.d/$name.env"
for m in stopped lost restart problem note; do rm -f "$STATE/runners.d/$name.$m"; done
# the listener's session: the supervisor's pid file, or one it is ending
pids=
[ -f "$RUN/$name.pid" ] && pids=$(cat "$RUN/$name.pid" 2>/dev/null)
[ -f "$RUN/$name.dying" ] && pids="$pids $(cut -d' ' -f1 "$RUN/$name.dying" 2>/dev/null)"
for p in $pids; do kill -TERM -- "-$p" 2>/dev/null || kill -TERM "$p" 2>/dev/null; done
alive_any() {
  for p in $pids; do
    kill -0 "$p" 2>/dev/null || continue
    st=$(sed 's/.*) //' "/proc/$p/stat" 2>/dev/null | cut -c1)
    [ "$st" = Z ] || return 0
  done
  return 1
}
i=0
while alive_any; do
  i=$((i + 1))
  if [ "$i" -ge "$KILL_AFTER" ]; then
    for p in $pids; do kill -KILL -- "-$p" 2>/dev/null || kill -KILL "$p" 2>/dev/null; done
  fi
  [ "$i" -gt "$WAIT" ] && { echo "runner $name is still running; its folder stays" >&2; exit 1; }
  sleep 1
done
rm -f "$RUN/$name.pid" "$RUN/$name.since" "$RUN/$name.since.file" "$RUN/$name.next" "$RUN/$name.fails" "$RUN/$name.ended" "$RUN/$name.dying" "$RUN/$name.cpu"
rm -rf -- "$STATE/$name" "$DEPS/$name"
