#!/bin/sh
# Gives one runner of the pool a layer's environment and asks the supervisor to
# start it again with it (CRSP522):
#   layer-runner.sh browsers VERSION RUNNER
# The line `. /deps/layers/browsers/VERSION/env` goes into the runner's env
# file once, in place of an older version's line (a start reads that file);
# then a `.restart` marker asks the supervisor to end the runner while it has
# no job and start it again. A runner whose file has the line already is left
# alone. Answers "restart" or "already".
layer=$1 version=$2 name=$3
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
[ "$layer" = browsers ] || { echo "layer $layer cannot be added to a running pool" >&2; exit 2; }
case "$version" in "" | *[!0-9.]* | .* | *. | *..*) echo "version $version cannot be used" >&2; exit 2 ;; esac
case "$name" in *[!A-Za-z0-9._-]* | "" | .*) echo "runner name $name cannot be used" >&2; exit 2 ;; esac
base=$DEPS/layers/$layer/$version
e=$STATE/runners.d/$name.env
[ -f "$base/.done" ] || { echo "the layer is not added" >&2; exit 2; }
[ -f "$e" ] || { echo "no runner $name" >&2; exit 2; }
line=". $base/env"
if grep -qxF "$line" "$e"; then
  echo already
  exit 0
fi
grep -v "^\. $DEPS/layers/$layer/[0-9.]*/env\$" "$e" >"$e.new"
echo "$line" >>"$e.new" && mv -f "$e.new" "$e" || exit 1
: >"$STATE/runners.d/$name.restart" || exit 1
echo restart
