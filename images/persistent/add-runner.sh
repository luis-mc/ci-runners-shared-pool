#!/bin/sh
# Adds one persistent runner to the pool container (runners R5.93):
#   add-runner.sh NAME URL LABELS GROUP KEEP   (the registration token on standard input)
# A folder of this name with no entry file and no `.lost` marker belongs to no
# runner of the pool: it is left over from one that was removed or lost. It is
# never reused: it is moved to .damaged and the runner starts from a fresh copy
# (CRSP635). A runner that is added again (entry file or marker there) keeps its
# folder.
# The runner folder is a copy of the runner in the image, kept in the state
# volume so the registration survives a restart of the container. It registers
# with `config.sh --unattended --replace` and never with --ephemeral. The token
# is read from standard input and passed to that one process in its environment
# only: it is in no file, no argument and no container setting (runners R6.2).
name=$1 url=$2 labels=$3 group=$4 keep=${5:-1}
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
SRC=${CRSP_RUNNER_SRC:-/opt/actions-runner}
case "$name" in *[!A-Za-z0-9._-]* | "" | .*) echo "runner name $name cannot be used" >&2; exit 2 ;; esac
IFS= read -r ACTIONS_RUNNER_INPUT_TOKEN || exit 1
[ -n "$ACTIONS_RUNNER_INPUT_TOKEN" ] || exit 1
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
dir=$STATE/$name
mkdir -p "$STATE/runners.d" "$STATE/busy" || exit 1
leftover=0
[ -e "$dir" ] && [ ! -e "$STATE/runners.d/$name.env" ] && [ ! -e "$STATE/runners.d/$name.lost" ] && leftover=1
# One instance per runner name (OPS70): a second add of the same name ends the
# running listener first (the supervisor ends a runner whose entry file is gone),
# so two listeners never hold one name and a retry never starts a second one.
rm -f "$STATE/runners.d/$name.env"
# CRSP802: the old listener also counts while the supervisor is still ending it
# (`.dying`), and a re-add starts clean: no `.problem`, `.restart` or back-off.
rm -f "$STATE/runners.d/$name.problem" "$STATE/runners.d/$name.restart" "$RUN/$name.next" "$RUN/$name.fails"
# live succeeds while process $1 runs; an ended one not reaped yet (a zombie) is gone
live() {
  [ -n "$1" ] && kill -0 "$1" 2>/dev/null || return 1
  [ "$(sed 's/.*) //' "/proc/$1/stat" 2>/dev/null | cut -c1)" != Z ]
}
running() {
  { [ -f "$RUN/$name.pid" ] && live "$(cat "$RUN/$name.pid" 2>/dev/null)"; } ||
    { [ -f "$RUN/$name.dying" ] && live "$(cut -d' ' -f1 "$RUN/$name.dying" 2>/dev/null)"; }
}
i=0
while running; do
  i=$((i + 1))
  [ "$i" -gt "${CRSP_ADD_WAIT:-30}" ] && { echo "runner $name is still running" >&2; exit 1; }
  sleep 1
done
if [ "$leftover" = 1 ]; then
  stamp=$(date -u +%Y%m%dT%H%M%SZ)
  if [ -e "$dir" ]; then
    mkdir -p "$STATE/.damaged" && mv "$dir" "$STATE/.damaged/$name.leftover.$stamp" || exit 1
  fi
  if [ -e "$DEPS/$name" ]; then
    mkdir -p "$DEPS/.damaged" && mv "$DEPS/$name" "$DEPS/.damaged/$name.leftover.$stamp" || exit 1
  fi
  rm -f "$STATE/runners.d/$name.stopped"
fi
fresh=0
if [ ! -x "$dir/config.sh" ]; then
  fresh=1
  mkdir -p "$dir" && cp -a "$SRC/." "$dir/" || { rm -rf "$dir"; exit 1; }
  # CRSP803: the copy reaches the disk before anything else runs. A VM that
  # died right after the copy left run.sh and safe_sleep.sh with 0 bytes.
  sync
fi
# Files of an old registration (deleted at GitHub) would make config.sh refuse
# or the listener use dead credentials: they go before the registration. The
# runner keeps a copy of its settings in `.runner_migrated` and
# `.credentials_migrated` too, and config.sh counts either copy as "already
# configured" (CRSP385).
[ "$fresh" = 1 ] || rm -f "$dir/.runner" "$dir/.credentials" "$dir/.credentials_rsaparams" \
  "$dir/.runner_migrated" "$dir/.credentials_migrated"
set -- --unattended --replace --url "$url" --name "$name" --labels "$labels" --disableupdate --work _work
[ -n "$group" ] && set -- "$@" --runnergroup "$group"
if ! (export ACTIONS_RUNNER_INPUT_TOKEN && cd "$dir" && ./config.sh "$@"); then
  # only a folder this call made is removed: a failed retry never deletes a
  # runner that was already set up
  if [ "$fresh" = 1 ]; then
    rm -rf "$dir"
  else
    # its old registration files are gone and its entry file too, so it cannot
    # run: the `.lost` marker keeps it in list.sh as not registered, and the
    # supervisor does not start it, until an add registers it (CRSP385)
    [ -f "$STATE/runners.d/$name.lost" ] || echo "registering this runner again failed" >"$STATE/runners.d/$name.lost"
  fi
  exit 1
fi
# CRSP803: the registration files reach the disk before the runner is listed
sync
if [ "$keep" = 0 ]; then k=0; else k=1; fi
printf 'CRSP_KEEP_DEPENDENCIES=%s\n' "$k" >"$dir/crsp-hygiene.env"
rm -f "$STATE/runners.d/$name.stopped" "$STATE/runners.d/$name.lost"
# crsp lists this runner: the supervisor may start it (CRSP802)
sh "$(dirname "$0")/manifest.sh" add "$name" || true
: >"$STATE/runners.d/$name.env"
# a layer is per machine: the new runner starts with every layer already
# installed, never without one (IMG10)
CRSP_STATE_DIR=$STATE sh "$(dirname "$0")/layers-sync.sh" "$name" >/dev/null || true
