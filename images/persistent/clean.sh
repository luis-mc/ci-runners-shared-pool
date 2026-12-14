#!/bin/sh
# Always-clean rule of a persistent Linux runner in the pool container (runners
# R5.91, R5.93). The hooks job-started.sh and job-completed.sh call it, so the
# temporary files of a job are removed after every job and again right before
# the next one. It is not a setting. Only the dependencies in $CRSP_DEPS are a
# choice: they stay while crsp-hygiene.env says CRSP_KEEP_DEPENDENCIES=1 and are
# removed after every job when it says 0 (runners R5.90). The setting is read
# from the env file the agent writes in the runner folder; no token is read.
#
#   clean.sh job-started|job-completed
#
# Exit 0: clean. Exit 1: something stays; the reason is in crsp-clean.json and
# on standard output. job-started retries every CRSP_CLEAN_POLL seconds for
# CRSP_CLEAN_MAX_WAIT seconds before it gives up, so a runner that cannot clean
# takes no job.
phase=${1:-job-completed}
dir=${CRSP_RUNNER_DIR:-}
if [ -z "$dir" ] || [ ! -d "$dir" ]; then
  echo "crsp clean: CRSP_RUNNER_DIR is not set to a runner folder"
  exit 0
fi
name=$(basename "$dir")
state=${CRSP_STATE_DIR:-$(dirname "$dir")}
deps=${CRSP_DEPS:-/deps/$name}
work=$dir/_work
poll=${CRSP_CLEAN_POLL:-30}
maxwait=${CRSP_CLEAN_MAX_WAIT:-600}
me=$(id -u)
# The folder whose entries the sweep (3) may remove. Tests point it at a private
# folder; in the container it is the shared /tmp.
tmproot=${CRSP_TMP_ROOT:-/tmp}
self=$0
case "$self" in /*) ;; *) self=$(pwd)/$self ;; esac

keep=1
if [ -f "$dir/crsp-hygiene.env" ] && grep -q '^CRSP_KEEP_DEPENDENCIES=\(0\|false\|off\|no\)' "$dir/crsp-hygiene.env"; then
  keep=0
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

failed=""
removed=0
fail() { failed="${failed:+$failed; }$1"; }

# rm_path removes one path and records what stays. Repair steps, in order, when
# the plain removal leaves it (a job can leave read-only folders, as cargo and go
# do, or files this user does not own):
#   1. make the folders of the path writable (find never follows a symlink out of
#      it) and remove again;
#   2. only for a path inside this runner's own _work: move it out of the way into
#      the runner's _work-stale folder (a rename needs only the parent folder,
#      which this user owns) so the runner works again, and say so on the console.
# Later passes remove the moved leftovers again (purge_stale).
rm_path() {
  rm -rf -- "$1" 2>/dev/null
  if { [ -e "$1" ] || [ -L "$1" ]; } && [ -d "$1" ] && [ ! -L "$1" ]; then
    find "$1" -type d -exec chmod u+rwx {} + 2>/dev/null
    rm -rf -- "$1" 2>/dev/null
  fi
  if [ -e "$1" ] || [ -L "$1" ]; then
    case "$1" in
      "$work"/*) if quarantine "$1"; then removed=$((removed + 1)); return 0; fi ;;
    esac
    fail "$1"
  else
    removed=$((removed + 1))
  fi
}

stale=$dir/_work-stale

# quarantine moves $1 (inside this runner's _work) to the stale folder.
quarantine() {
  mkdir -p -- "$stale" 2>/dev/null || return 1
  q="$stale/$(date +%s)-$$-$(basename "$1")"
  mv -- "$1" "$q" 2>/dev/null || return 1
  if [ -e "$1" ] || [ -L "$1" ]; then return 1; fi
  echo "::warning title=crsp::runner $name could not remove $1, so it moved it to $q and works on; the leftovers are removed when they can be"
  return 0
}

# purge_stale tries to remove what an earlier pass moved aside. What stays is not
# a failure: the runner no longer stands on it.
purge_stale() {
  [ -d "$stale" ] || return 0
  for e in "$stale"/* "$stale"/.[!.]*; do
    [ -e "$e" ] || [ -L "$e" ] || continue
    rm -rf -- "$e" 2>/dev/null
    if [ -d "$e" ] && [ ! -L "$e" ]; then
      find "$e" -type d -exec chmod u+rwx {} + 2>/dev/null
      rm -rf -- "$e" 2>/dev/null
    fi
  done
  rmdir "$stale" 2>/dev/null
  return 0
}

# empty_dir removes everything inside $1 (the folder stays). Names after the
# first argument are skipped.
empty_dir() {
  d=$1; shift
  [ -d "$d" ] || return 0
  for e in "$d"/* "$d"/.[!.]* "$d"/..?*; do
    [ -e "$e" ] || [ -L "$e" ] || continue
    b=$(basename "$e")
    skip=0
    for s in "$@"; do [ "$b" = "$s" ] && skip=1; done
    [ "$skip" = 1 ] && continue
    rm_path "$e"
  done
}

# empty_around removes everything inside $1 except the path down to $2 (a folder
# below $1): the folders on the way stay, and so does $2 itself.
empty_around() {
  d=$1; k=$2
  [ -d "$d" ] || return 0
  for e in "$d"/* "$d"/.[!.]* "$d"/..?*; do
    [ -e "$e" ] || [ -L "$e" ] || continue
    [ "$e" = "$k" ] && continue
    case "$k/" in "$e"/*) empty_around "$e" "$k"; continue ;; esac
    rm_path "$e"
  done
}

# is_ground is true when $1 is, or contains, a path this script stands on: the
# runner folder, the state, the dependencies, the work folder, TMPDIR,
# RUNNER_TEMP, the job workspace and the script itself.
is_ground() {
  for g in "$dir" "$state" "$deps" "$work" "$TMPDIR" "$RUNNER_TEMP" "$GITHUB_WORKSPACE" "$self"; do
    [ -n "$g" ] || continue
    case "$g/" in "$1"/*) return 0 ;; esac
  done
  return 1
}

# same_dir is true when two paths are the same folder.
same_dir() {
  [ -n "$1" ] && [ -n "$2" ] || return 1
  [ "$(cd "$1" 2>/dev/null && pwd -P)" = "$(cd "$2" 2>/dev/null && pwd -P)" ] && [ -d "$1" ]
}

# 4. processes the job left running: the processes of this runner's own session
# that are not the hook's ancestors and not the runner itself. Every /proc read
# runs under bounded: a process stuck in the kernel can make a /proc read hang
# for ever (OPS120). proc_scan only reads and prints "PID COMM" of each
# candidate; the kill, which never blocks, is done here.
proc_scan() {
  mysid=
  keepers=" $$ "
  p=$$
  n=0
  while [ "$n" -lt 64 ] && [ -r "/proc/$p/stat" ]; do
    st=$(cat "/proc/$p/stat" 2>/dev/null) || break
    rest=${st##*) }
    set -- $rest
    [ -z "$mysid" ] && mysid=$4
    p=$2
    [ "$p" -gt 0 ] 2>/dev/null || break
    keepers="$keepers$p "
    n=$((n + 1))
  done
  [ -n "$mysid" ] || return 0
  for pd in /proc/[0-9]*; do
    pid=${pd#/proc/}
    case "$keepers" in *" $pid "*) continue ;; esac
    st=$(cat "$pd/stat" 2>/dev/null) || continue
    [ "$(stat -c %u "$pd" 2>/dev/null)" = "$me" ] || continue
    comm=${st#*(}; comm=${comm%)*}
    rest=${st##*) }
    set -- $rest
    [ "$4" = "$mysid" ] || continue
    case "$comm" in Runner.Listener|Runner.Worker|run.sh|runsvc.sh|run-helper.sh) continue ;; esac
    echo "$pid $comm"
  done
}

# proc_state prints the state letter of process $1, nothing when it is gone.
proc_state() { sed -n 's/^State:[[:space:]]*\(.\).*/\1/p' "/proc/$1/status" 2>/dev/null; }

end_processes() {
  scan=$(bounded "$PROC_TIMEOUT" proc_scan)
  if [ $? -ne 0 ]; then
    fail "the process list did not answer in $PROC_TIMEOUT s (a process is stuck in the kernel; restart Docker Desktop if it stays)"
    return 0
  fi
  while read -r pid comm; do
    [ -n "$pid" ] || continue
    kill -9 "$pid" 2>/dev/null
    sleep 0.1 2>/dev/null
    state=$(bounded "$PROC_TIMEOUT" proc_state "$pid")
    if [ $? -ne 0 ]; then
      fail "the process $comm ($pid), which will not end (it does not answer)"
    elif [ -n "$state" ] && [ "$state" != "Z" ]; then
      fail "the process $comm ($pid), which will not end"
    else
      removed=$((removed + 1))
    fi
  done <<SCAN
$scan
SCAN
}

# busy_peers is true when another runner of this container has a job: the shared
# /tmp is then left to the quiet moment, because it is one folder for all of them.
busy_peers() {
  for b in "$state"/busy/*; do
    [ -e "$b" ] || continue
    [ "$(basename "$b")" = "$name" ] || return 0
  done
  return 1
}

one_pass() {
  failed=""
  removed=0
  end_processes
  purge_stale
  # 1. the _work workspace. The folder the runner made for the job that starts is
  # emptied and stays; the runner's own files for it stay.
  protect="_PipelineMapping"
  [ "$keep" = 1 ] && protect="$protect _actions _tool"
  for e in "$work"/* "$work"/.[!.]*; do
    [ -e "$e" ] || [ -L "$e" ] || continue
    b=$(basename "$e")
    case " $protect " in *" $b "*) continue ;; esac
    if [ "$b" = "_temp" ]; then
      if [ "$phase" = job-started ]; then
        empty_dir "$e" _runner_file_commands _github_workflow _github_home
      else
        empty_dir "$e"
      fi
      continue
    fi
    if [ "$phase" = job-started ] && [ -n "$GITHUB_WORKSPACE" ]; then
      case "$GITHUB_WORKSPACE/" in
        "$e"/*)
          # the workspace folder of the starting job stays; only its contents go
          empty_around "$e" "${GITHUB_WORKSPACE%/}"
          [ -d "$GITHUB_WORKSPACE" ] && empty_dir "$GITHUB_WORKSPACE"
          continue ;;
      esac
    fi
    rm_path "$e"
  done
  # 2. the temp folder of the runner (TMPDIR and RUNNER_TEMP). The shared /tmp
  # itself is never emptied here; step 3 is the only one that sweeps it.
  keepfc=""
  [ "$phase" = job-started ] && keepfc="_runner_file_commands _github_workflow _github_home"
  if [ -n "$TMPDIR" ] && [ "$TMPDIR" != / ] && ! same_dir "$TMPDIR" /tmp && ! same_dir "$TMPDIR" "$tmproot"; then
    empty_dir "$TMPDIR" $keepfc
  fi
  if [ -n "$RUNNER_TEMP" ] && ! same_dir "$RUNNER_TEMP" "$work/_temp" && [ "$RUNNER_TEMP" != / ] && ! same_dir "$RUNNER_TEMP" /tmp && ! same_dir "$RUNNER_TEMP" "$tmproot"; then
    empty_dir "$RUNNER_TEMP" $keepfc
  fi
  # 3. the entries of the shared temp root that the runner user owns (the runners
  # of one container share this user, so only while no other runner has a job).
  # An entry that is, or holds, the runner's own ground stays.
  if ! busy_peers && [ -d "$tmproot" ]; then
    for e in "$tmproot"/* "$tmproot"/.[!.]*; do
      [ -e "$e" ] || [ -L "$e" ] || continue
      [ "$(stat -c %u "$e" 2>/dev/null)" = "$me" ] || continue
      case "$(basename "$e")" in .X11-unix|crsp-*|.dotnet|.net) continue ;; esac
      [ -S "$e" ] || [ -p "$e" ] && continue
      is_ground "$e" && continue
      rm_path "$e"
    done
  fi
  # The dependencies: kept while the setting is on.
  if [ "$keep" = 0 ]; then
    empty_dir "$deps"
    # the runner's HOME and XDG folders are set once at its start: put them back
    for h in home cache config share corepack; do mkdir -p "$deps/$h" 2>/dev/null; done
    rm_path "$work/_actions"
    rm_path "$work/_tool"
  fi
}

json_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr '\n' ' '; }

write_state() {
  reason=$1
  tmp="$dir/crsp-clean.json.$$"
  printf '{"unclean_reason":"%s","at":"%s","phase":"%s"}\n' "$(json_escape "$reason")" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$phase" >"$tmp" 2>/dev/null &&
    mv -f "$tmp" "$dir/crsp-clean.json" 2>/dev/null
}

waited=0
while :; do
  one_pass
  if [ -z "$failed" ]; then
    write_state ""
    echo "crsp clean ($phase): removed $removed entries, dependencies $([ "$keep" = 1 ] && echo kept || echo removed)"
    exit 0
  fi
  reason="the clean-up of the last job left $failed in place"
  write_state "$reason"
  echo "::warning title=crsp::runner $name: this runner is not clean ($reason), so it takes no job until it is"
  if [ "$phase" != job-started ] || [ "$waited" -ge "$maxwait" ]; then
    exit 1
  fi
  sleep "$poll"
  waited=$((waited + poll))
  [ "$poll" -gt 0 ] || waited=$maxwait
done
