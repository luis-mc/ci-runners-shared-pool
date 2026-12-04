#!/bin/sh
# Gives runners the layer lines of every layer installed on this machine
# (IMG10, runners R5.32): a layer is per machine, so each runner's env file has
# the line of the newest finished version of each layer, whatever group the
# runner is in and whenever it was added.
#   layers-sync.sh [RUNNER]        (no name: every runner of the pool)
# A missing line is appended and an older version's line is replaced. Prints
# `changed NAME` for each env file it changed. With CRSP_LAYERS_RESTART=1 a
# changed runner also gets the `.restart` marker (the supervisor acts on it only
# while the runner has no job).
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
only=$1
case "$only" in *[!A-Za-z0-9._-]* | .*) echo "runner name $only cannot be used" >&2; exit 2 ;; esac
[ -d "$STATE/runners.d" ] || exit 0
# newest finished version of the layer by numeric order
newest() {
  for d in "$DEPS/layers/$1"/*/; do
    [ -f "$d/.done" ] && [ -f "$d/env" ] && basename "$d"
  done | sort -t. -k1,1n -k2,2n -k3,3n | tail -n 1
}
rc=0
for layer in browsers; do
  v=$(newest "$layer")
  [ -n "$v" ] || continue
  line=". $DEPS/layers/$layer/$v/env"
  for e in "$STATE"/runners.d/*.env; do
    [ -e "$e" ] || continue
    n=$(basename "$e" .env)
    [ -z "$only" ] || [ "$only" = "$n" ] || continue
    grep -qxF "$line" "$e" && continue
    { grep -v "^\. $DEPS/layers/$layer/[0-9.]*/env\$" "$e"; echo "$line"; } >"$e.new" && mv -f "$e.new" "$e" || { rc=1; continue; }
    [ "${CRSP_LAYERS_RESTART:-0}" = 1 ] && : >"$STATE/runners.d/$n.restart"
    echo "changed $n"
  done
done
exit $rc
