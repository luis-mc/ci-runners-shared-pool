#!/bin/sh
# Gives the pool volumes to the pool user, in scope (CRSP635). It runs once, as
# root with only the CHOWN capability, in a one-shot container:
#   own-volumes.sh UID [NAME...]
# - the two top folders and the small shared folders (bin, runners.d, busy, the
#   layer folders): the folder itself and the files directly in it, never a tree;
# - one runner's own two folders (/state/NAME and /deps/NAME): a whole tree, and
#   only when the owner of its top folder is wrong. With no NAME, every folder of
#   the volumes except the shared ones;
# - /deps/layers: never a tree. A layer with another owner is added again.
# A runner folder that cannot be given away prints `FAILED|NAME|REASON` and the
# script goes on. The exit code is 1 only when the two top folders fail.
uid=$1
shift
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
case "$uid" in "" | *[!0-9]*) echo "uid $uid cannot be used" >&2; exit 2 ;; esac
own="$uid:$uid"
chown "$own" "$STATE" "$DEPS" || exit 1
for d in "$STATE/bin" "$STATE/runners.d" "$STATE/busy" "$STATE/.damaged" "$DEPS/.damaged" "$DEPS/layers" "$DEPS/layers"/* "$DEPS/layers/.apt"; do
  [ -d "$d" ] || continue
  chown "$own" "$d" 2>/dev/null
  for f in "$d"/*; do
    [ -f "$f" ] && chown "$own" "$f" 2>/dev/null
  done
done
if [ $# -eq 0 ]; then
  for d in "$STATE"/* "$DEPS"/*; do
    [ -d "$d" ] || continue
    n=$(basename "$d")
    case "$n" in bin | runners.d | busy | layers) continue ;; esac
    case " $names " in *" $n "*) continue ;; esac
    names="$names $n"
  done
  # shellcheck disable=SC2086 # one word per name
  set -- $names
fi
for n in "$@"; do
  case "$n" in *[!A-Za-z0-9._-]* | "" | .*) continue ;; esac
  case "$n" in bin | runners.d | busy | layers) continue ;; esac
  for d in "$STATE/$n" "$DEPS/$n"; do
    [ -d "$d" ] || continue
    [ "$(stat -c %u "$d" 2>/dev/null)" = "$uid" ] && continue
    if ! err=$(chown -R "$own" "$d" 2>&1 >/dev/null); then
      first=$(printf '%s\n' "$err" | head -n 1 | sed "s#$STATE/##; s#$DEPS/##; s/[|\r]/ /g")
      printf 'FAILED|%s|%s\n' "$n" "$first"
      break
    fi
  done
done
exit 0
