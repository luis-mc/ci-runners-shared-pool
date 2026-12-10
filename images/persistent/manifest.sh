#!/bin/sh
# crsp tells the supervisor which runners it lists (CRSP802):
#   manifest.sh          the names, one per line, on standard input; they replace
#                        the list in $STATE/runners.manifest in one step
#   manifest.sh add NAME one name is added (add-runner.sh does it for a new runner)
#   manifest.sh drop NAME one name is removed (remove-runner.sh does it)
# The supervisor starts only the runners in this file; an entry that is not in it
# (an orphan of an older install) is never started. A list that would be empty
# is refused: an empty list stops every runner, so crsp sends one only by mistake.
STATE=${CRSP_STATE_DIR:-/state}
M=$STATE/runners.manifest
mkdir -p "$STATE" || exit 1
put() { # stdin: names; replaces the file in one step
  t=$M.new.$$
  grep -E '^[A-Za-z0-9._-]+$' | grep -v '^\.' | sort -u >"$t" || true
  [ -s "$t" ] || { rm -f "$t"; echo "refusing an empty runner list" >&2; return 1; }
  mv -f "$t" "$M"
}
case "$1" in
add)
  case "$2" in *[!A-Za-z0-9._-]* | "" | .*) exit 2 ;; esac
  # no manifest yet: crsp has not listed the runners, so every entry runs and
  # there is nothing to add to
  [ -f "$M" ] || exit 0
  { cat "$M"; echo "$2"; } | put
  ;;
drop)
  case "$2" in *[!A-Za-z0-9._-]* | "" | .*) exit 2 ;; esac
  [ -f "$M" ] || exit 0
  if grep -vxF -- "$2" "$M" | grep -q .; then
    grep -vxF -- "$2" "$M" | put
  else
    # the last name: an empty file would be refused, an empty file is right here
    : >"$M.new.$$" && mv -f "$M.new.$$" "$M"
  fi
  ;;
"") put ;;
*) echo "usage: manifest.sh [add NAME | drop NAME]" >&2; exit 2 ;;
esac
