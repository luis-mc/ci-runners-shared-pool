#!/bin/sh
# Supervisor of the persistent Linux pool container (runners R5.93). It runs one
# runner for every file in $STATE/runners.d, each in its own session, and starts
# a dead runner again with back-off (2, 4, 8 ... 60 seconds; the count starts
# over after the runner stayed up for five minutes). A runner whose file is gone
# or has a `.stopped` marker is ended. A runner whose listener log says GitHub
# deleted its registration ("Registration was not found", "the runner
# registration has been deleted") can never connect again, so it is not started
# again: a `.lost` marker holds the reason, list.sh reports it to the controller
# and add-runner.sh registers the runner again and removes the marker (R5.152).
# A `.restart` marker (CRSP522, a layer added to the running pool) asks for one
# runner to start again with its new environment: the supervisor ends it only
# while it has no job (no busy file and no job worker process), so a job is
# never cut, and the next tick starts it again; any start removes the marker, and a runner that is not running
# has it removed at once (its next start reads the env file anyway).
# CRSP802: the supervisor starts only the runners crsp lists. crsp writes the
# names to $STATE/runners.manifest (manifest.sh); a runner whose entry file is
# there but whose name is not in that file (an orphan of an older install) is
# never started and its listener is ended. No manifest file means crsp has not
# written one yet: every entry runs, as before. A listener that is alive but
# cannot connect to GitHub for CRSP_CONNECT_TIMEOUT seconds (default 300), or
# whose log says the registration was deleted, is ended (TERM, then KILL after
# 10 s) and held with a `.problem` marker that list.sh reports; it is tried
# again only every CRSP_PROBLEM_RETRY seconds (default 600), so no listener
# ever spins. A listener that was ended is tracked in `.dying` until its
# session is gone, so one that ignores TERM is killed, never left untracked.
# CRSP803: a listener that ends within CRSP_QUICK_EXIT seconds (default 15),
# CRSP_QUICK_EXITS times in a row (default 5), has damaged files (a VM that died
# right after the runner was copied leaves empty files): check-runner.sh sets the
# folder aside and leaves the `.lost` marker, so crsp registers the runner again.
# OPS111: a listener (actions/runner 2.338.2) can spin at a full CPU core with no
# job after its OAuth token refresh, in a loop that never returns to its own
# code. Each tick samples the CPU time of every connected listener's session from
# /proc (one read); one that keeps about a full core (CRSP_SPIN_PCT percent,
# default 90) busy for CRSP_SPIN_WINDOW seconds (default 300) while its runner
# has no job is ended (TERM, then KILL after CRSP_KILL_AFTER) and started again,
# and a `.note` (time, then what its threads were doing) is kept for list.sh;
# a note older than CRSP_NOTE_TTL seconds (default a day) is dropped. A listener
# that runs a job, or that is quiet, is left alone.
# OPS117: a `busy` file is written by the job-started hook and removed by the
# job-completed hook. A job cut short (a stop, a crash, a heal) never runs the
# second hook, and the stale file switched the spin check above off for that
# runner, and kept the supervisor from loading a newer copy of itself, for ever.
# Now a busy file older than CRSP_BUSY_GRACE seconds (default 60) that no job
# worker of its runner backs is removed each tick.
# On TERM (docker stop) the supervisor ends every runner, waits for each
# session, KILLs one still there after CRSP_STOP_KILL_AFTER seconds (default
# 10) and exits within the container's stop grace.
# The runners register with
# `config.sh --unattended --replace` (never --ephemeral) when they are added by
# add-runner.sh, so a restart only runs them.
# CRSP965: a process stuck in the kernel (a soft lockup or the D state) never
# returns and ignores SIGKILL, so the tick waits on no command without a bound.
# String work is shell expansion and `read`; every other command runs in the
# background under `bounded`, which gives up and moves on. The script runs under
# bash so that the wait itself is a builtin (`read -t`), not a `sleep` process.
# Each tick writes the time to $RUN/supervisor.beat (machine.pool.supervisor of
# the doctor reads it).
if [ -z "$BASH_VERSION" ] && command -v bash >/dev/null 2>&1; then exec bash "$0"; fi
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
TICK=${CRSP_SUPERVISOR_TICK:-5}
BIN=$STATE/bin

NL='
'
# nap waits $1 seconds with no process of its own: a builtin read with a time
# limit on a pipe nothing writes to. Without bash it falls back to `sleep`.
NAP_FD=
nap_open() {
  [ -n "$BASH_VERSION" ] || return 0
  bounded "$CMD_TIMEOUT" mkfifo "$RUN/nap.$$"
  # only a pipe blocks a read: anything else would make every wait end at once
  [ -p "$RUN/nap.$$" ] && exec 9<>"$RUN/nap.$$" && NAP_FD=9
  bounded "$CMD_TIMEOUT" rm -f "$RUN/nap.$$"
}
nap() {
  if [ -n "$NAP_FD" ]; then
    read -r -t "$1" NAP_LINE <&9
  else
    sleep "$1" 2>/dev/null || sleep 1
  fi
  return 0
}

# bounded SECONDS CMD [ARG...] runs CMD in the background and waits at most
# SECONDS for it (OPS120, CRSP965). What CMD printed is left in $OUT and its
# status is returned. A process stuck in the kernel ignores SIGKILL, and
# `timeout` and `$(...)` wait for it, so nothing here waits for a command that
# did not answer: it is left behind, its output is dropped, and the status is
# 124. CMD may be a shell function. Never call it inside `$(...)`.
B_N=0
bounded() {
  b_ms=$(($1 * 1000)); shift
  B_N=$((B_N + 1)); b_f=$RUN/bounded/$B_TAG.$B_N
  OUT=
  ( "$@" >"$b_f"; echo $? >"$b_f.done" ) </dev/null >/dev/null 2>&1 9>&- &
  b_w=10
  while [ ! -s "$b_f.done" ]; do
    [ "$b_ms" -gt 0 ] || return 124
    case $b_w in 10) b_s=0.01 ;; 20) b_s=0.02 ;; 40) b_s=0.04 ;; 80) b_s=0.08 ;; *) b_s=0.2; b_w=200 ;; esac
    nap "$b_s"
    b_ms=$((b_ms - b_w)); b_w=$((b_w * 2))
  done
  read -r b_rc <"$b_f.done"
  while IFS= read -r b_l || [ -n "$b_l" ]; do OUT=$OUT${OUT:+$NL}$b_l; done <"$b_f"
  rm -f "$b_f" "$b_f.done" >/dev/null 2>&1 9>&- &
  return "${b_rc:-124}"
}
PROC_TIMEOUT=${CRSP_PROC_TIMEOUT:-20}
CMD_TIMEOUT=${CRSP_CMD_TIMEOUT:-10}
MANIFEST=$STATE/runners.manifest
CONNECT_TIMEOUT=${CRSP_CONNECT_TIMEOUT:-300}
PROBLEM_RETRY=${CRSP_PROBLEM_RETRY:-600}
KILL_AFTER=${CRSP_KILL_AFTER:-10}
QUICK_EXIT=${CRSP_QUICK_EXIT:-15}
QUICK_EXITS=${CRSP_QUICK_EXITS:-5}
SPIN_PCT=${CRSP_SPIN_PCT:-90}
SPIN_WINDOW=${CRSP_SPIN_WINDOW:-300}
NOTE_TTL=${CRSP_NOTE_TTL:-86400}
STOP_KILL_AFTER=${CRSP_STOP_KILL_AFTER:-10}
BUSY_GRACE=${CRSP_BUSY_GRACE:-60}
# Only a first start makes the folders, before there is anything to bound with; a
# reload finds them and starts no command here.
[ -d "$RUN/bounded" ] && [ -d "$STATE/busy" ] || mkdir -p "$RUN/bounded" "$STATE/busy"
# the names of bounded's files are new for every load of this script
read -r B_TAG _ </proc/uptime
B_TAG=$$.$B_TAG
nap_open
bounded "$CMD_TIMEOUT" printf '\r'
CR=$OUT
bounded "$CMD_TIMEOUT" getconf CLK_TCK
CLK=$OUT
case "$CLK" in '' | *[!0-9]*) CLK=100 ;; esac
bounded "$CMD_TIMEOUT" date +%s
NOW=${OUT:-0}

# uptime_s sets UP to the whole seconds the kernel has run (a builtin read).
uptime_s() {
  UP=0
  read -r UP _ </proc/uptime
  UP=${UP%.*}
}
uptime_s; UP_AT=$UP
# clock sets NOW once per use; when `date` does not answer it moves on by the
# time the kernel counted since the last answer.
clock() {
  bounded "$CMD_TIMEOUT" date +%s
  uptime_s
  case "$OUT" in
  '' | *[!0-9]*) NOW=$((NOW + UP - UP_AT)) ;;
  *) NOW=$OUT ;;
  esac
  UP_AT=$UP
}

# get sets VAL to the first line of file $1, or to $2 when there is none.
get() {
  VAL=
  [ -f "$1" ] && IFS= read -r VAL <"$1"
  [ -n "$VAL" ] || VAL=${2-}
}

# drop removes the files that are there, under the bound.
drop() {
  for x in "$@"; do
    if [ -e "$x" ]; then bounded "$CMD_TIMEOUT" rm -f "$@"; return 0; fi
  done
  return 0
}

# plain sets VAL to $1 without `|` and carriage returns.
plain() {
  VAL=$1
  while :; do
    case $VAL in
    *'|'*) VAL=${VAL%%'|'*}${VAL#*'|'} ;;
    *"$CR"*) VAL=${VAL%%"$CR"*}${VAL#*"$CR"} ;;
    *) return 0 ;;
    esac
  done
}

# self_sum sets OUT to the checksum of this script's file as it is now on disk.
self_sum() { bounded "$CMD_TIMEOUT" sh -c 'cksum <"$1"' sh "$0"; }
# idle is true when no runner of this container has a job.
idle() {
  for b in "$STATE"/busy/*; do
    [ -e "$b" ] && return 1
  done
  return 0
}
self_sum
SELF_SUM=$OUT
echo "$SELF_SUM" >"$RUN/supervisor.sum"
# the home of this user's passwd entry, read once: it does not change
bounded "$CMD_TIMEOUT" sh -c 'getent passwd "$(id -u)" 2>/dev/null | cut -d: -f6'
PW_HOME=$OUT

# start_runner starts runner $1 in its own session.
start_runner() {
  n=$1
  dir=$STATE/$n
  [ -x "$dir/run.sh" ] || return 1
  bounded "$CMD_TIMEOUT" mkdir -p "$DEPS/$n/home" "$DEPS/$n/cache" "$DEPS/$n/config" "$DEPS/$n/share" "$DEPS/$n/corepack" \
    "/tmp/crsp-run-$n" "$dir/_work/_temp"
  # this start reads the runner's env file as it is now
  drop "$STATE/runners.d/$n.restart"
  # HOME must equal the home of the passwd entry of this user: rustup and other
  # tools compare the two and refuse to run when they differ. With an entry (the
  # image's runner user, /home/runner on a tmpfs) HOME is that home; the XDG, cache
  # and tool folders below stay per runner. Without an entry (HOME would be "/" on
  # a read-only root) each runner gets a home of its own under its deps folder.
  if [ -n "$PW_HOME" ] && [ -d "$PW_HOME" ] && [ -w "$PW_HOME" ]; then
    runner_home=$PW_HOME
  else
    runner_home=$DEPS/$n/home
  fi
  (
    cd "$dir" || exit 1
    export CRSP_RUNNER_DIR=$dir CRSP_STATE_DIR=$STATE CRSP_DEPS=$DEPS/$n
    export HOME=$runner_home XDG_CACHE_HOME=$DEPS/$n/cache XDG_CONFIG_HOME=$DEPS/$n/config
    export XDG_DATA_HOME=$DEPS/$n/share COREPACK_HOME=$DEPS/$n/corepack
    export TMPDIR=/tmp/crsp-run-$n
    export RUNNER_TOOL_CACHE=$DEPS/$n/tools AGENT_TOOLSDIRECTORY=$DEPS/$n/tools CI_TOOLS_DIR=$DEPS/$n/tools
    export npm_config_cache=$DEPS/$n/npm npm_config_store_dir=$DEPS/$n/pnpm-store
    export GOMODCACHE=$DEPS/$n/go/mod GOCACHE=$DEPS/$n/go/build CARGO_HOME=$DEPS/$n/tools/cargo
    export PIP_CACHE_DIR=$DEPS/$n/pip PLAYWRIGHT_BROWSERS_PATH=$DEPS/$n/playwright
    # No git maintenance in the background of a job (OPS120): `git gc --auto` and
    # `git maintenance run --auto` detach and write packs in the workspace the
    # clean-up removes right after the job. The environment wins over the
    # repository's own config; a job that wants them runs them itself.
    export GIT_CONFIG_COUNT=3 GIT_CONFIG_KEY_0=gc.auto GIT_CONFIG_VALUE_0=0
    export GIT_CONFIG_KEY_1=maintenance.auto GIT_CONFIG_VALUE_1=false
    export GIT_CONFIG_KEY_2=gc.autoDetach GIT_CONFIG_VALUE_2=false
    export ACTIONS_RUNNER_HOOK_JOB_STARTED=$BIN/job-started.sh ACTIONS_RUNNER_HOOK_JOB_COMPLETED=$BIN/job-completed.sh
    # a runner that lost a layer line (re-added, or the layer came later) gets it before this start (IMG10)
    [ -f "$STATE/runners.d/$n.env" ] && [ -d "$DEPS/layers" ] && sh "$BIN/layers-sync.sh" "$n" >/dev/null 2>&1
    [ -f "$STATE/runners.d/$n.env" ] && . "$STATE/runners.d/$n.env"
    exec setsid ./run.sh
  ) >>"$dir/runner.log" 2>&1 9>&- &
  echo $! >"$RUN/$n.pid"
  echo "$NOW" >"$RUN/$n.since"
  : >"$RUN/$n.since.file"
}

# newest_log sets LOG to the newest listener log of runner $1 (the names carry
# the time, so the last one of the pattern is the newest).
newest_log() {
  LOG=
  for l in "$STATE/$1/_diag"/Runner_*.log; do
    [ -e "$l" ] && LOG=$l
  done
  [ -n "$LOG" ]
}

# registration_lost succeeds when the newest listener log of runner $1 says
# GitHub deleted the registration, and the log is newer than the `.runner` file
# (config.sh writes it when the runner registers, so a log from before a new
# registration never counts). list.sh reads the same way.
registration_lost() {
  d=$STATE/$1
  newest_log "$1" || return 1
  [ ! -f "$d/.runner" ] || [ "$LOG" -nt "$d/.runner" ] || return 1
  bounded "$CMD_TIMEOUT" grep -qi -e 'registration has been deleted' -e 'registration was not found' "$LOG"
}

alive() {
  get "$RUN/$1.pid"
  [ -n "$VAL" ] && kill -0 "$VAL" 2>/dev/null
}

# session_alive succeeds while process $1 still runs. An ended process that its
# new parent has not reaped yet (a zombie: PID 1 in a container may reap late or
# never) has let go of everything, so it counts as gone.
# A process of the session that outlived its leader (a listener whose run.sh
# ended on TERM) keeps the session alive too (OPS111).
session_alive() {
  session_pids "$1"
  [ -n "$OUT" ] && return 0
  kill -0 "$1" 2>/dev/null || return 1
  [ -r "/proc/$1/stat" ] || return 0
  # a /proc read that does not answer counts as alive: never start a second one
  bounded "$PROC_TIMEOUT" sh -c 'sed "s/.*) //" "/proc/$1/stat" | cut -c1' sh "$1" || return 0
  [ "$OUT" != "Z" ]
}

# session_pids sets OUT to the pids of the processes of session $1 that still
# run: one bounded read of every stat file, never one process at a time.
AWK_PIDS='{
  i = index($0, ") "); if (!i) next
  split(substr($0, i + 2), f, " "); if (f[4] == s && f[1] != "Z") print $1
}'
session_pids() {
  bounded "$PROC_TIMEOUT" sh -c 'cat /proc/[0-9]*/stat 2>/dev/null | awk -v s="$1" "$2"' sh "$1" "$AWK_PIDS"
}

# kill_session sends signal $2 to the process group $1 and to every process
# left in its session.
kill_session() {
  kill -"$2" -- "-$1" 2>/dev/null || kill -"$2" "$1" 2>/dev/null
  session_pids "$1"
  for kp in $OUT; do kill -"$2" "$kp" 2>/dev/null; done
  return 0
}

# job_workers sets OUT to `read` and every command line that names a job worker,
# from one bounded read of every command line, never one process at a time. OUT
# stays empty when the read did not answer.
job_workers() {
  bounded "$PROC_TIMEOUT" sh -c 'c=$(cat /proc/[0-9]*/cmdline 2>/dev/null | tr "\0" "\n"); [ -n "$c" ] || exit 1; echo read; printf "%s\n" "$c" | grep -F /bin/Runner.Worker; exit 0'
}

# runner_idle is true when runner $1 has no job: no busy file (job-started.sh)
# and no job worker, which runs from the moment a job is assigned, before the
# job-started hook.
runner_idle() {
  [ -e "$STATE/busy/$1" ] && return 1
  # a read that does not answer means "not idle": a job is never cut (OPS120)
  job_workers || return 1
  case "$OUT" in *"$STATE/$1/bin/Runner.Worker"*) return 1 ;; esac
  return 0
}

# wanted succeeds when crsp lists runner $1 (no manifest: every entry is wanted).
wanted() {
  [ -f "$MANIFEST" ] || return 0
  while IFS= read -r w || [ -n "$w" ]; do
    [ "$w" = "$1" ] && return 0
  done <"$MANIFEST"
  return 1
}

# connected succeeds when the newest listener log, written since this start,
# says the listener reached GitHub; 1 when it does not, 2 when the read did not
# answer.
connected() {
  newest_log "$1" || return 1
  [ -f "$RUN/$1.since.file" ] && [ ! "$LOG" -nt "$RUN/$1.since.file" ] && return 1
  bounded "$CMD_TIMEOUT" sh -c 'tail -n 400 "$1" 2>/dev/null | grep -q -e "Listening for Jobs" -e "Connected to GitHub" -e "Running job"' sh "$LOG"
  case $? in 0) return 0 ;; 1) return 1 ;; esac
  return 2
}

# last_error sets OUT to the last error-looking line of the newest listener log.
last_error() {
  OUT=
  newest_log "$1" || return 0
  bounded "$CMD_TIMEOUT" sh -c 'tail -n 200 "$1" 2>/dev/null | grep -i -e error -e exception -e fail -e unauthorized | tail -n 1 | cut -c1-160' sh "$LOG"
  plain "$OUT"
  OUT=$VAL
}

end_runner() {
  get "$RUN/$1.pid"
  p=$VAL
  [ -n "$p" ] || return 0
  # the runner's own session: the setsid child and everything it started
  kill_session "$p" TERM
  # kept until the session is gone, so a listener that ignores TERM is killed
  # and is never left running with no pid file (CRSP802)
  echo "$p $NOW" >"$RUN/$1.dying"
  drop "$RUN/$1.pid" "$RUN/$1.since" "$RUN/$1.since.file"
}

# reap_dying kills the session of an ended runner that is still there after
# KILL_AFTER seconds and forgets one that is gone.
reap_dying() {
  for d in "$RUN"/*.dying; do
    [ -e "$d" ] || continue
    read -r p t <"$d"
    if ! session_alive "$p"; then drop "$d"; continue; fi
    if [ $((NOW - ${t:-0})) -ge "$KILL_AFTER" ]; then
      kill_session "$p" KILL
    fi
  done
}

# session_cpu sets OUT to "TICKS PID" for the session $1: the CPU time (user and
# system, in clock ticks) of all its processes and the pid of the busiest one.
# One bounded read of every stat file, never one process at a time.
AWK_CPU='{
  i = index($0, ") "); if (!i) next
  n = split(substr($0, i + 2), f, " "); if (n < 13 || f[4] != s) next
  c = f[12] + f[13]; t += c; if (c >= m) { m = c; p = $1 }
} END { printf "%d %d\n", t, p }'
session_cpu() {
  bounded "$PROC_TIMEOUT" sh -c 'cat /proc/[0-9]*/stat 2>/dev/null | awk -v s="$1" "$2"' sh "$1" "$AWK_CPU"
}

# busiest_threads prints the three busiest threads of process $1; it runs under
# bounded only.
busiest_threads() {
  cat /proc/"$1"/task/*/stat 2>/dev/null | awk -v clk="$CLK" '{
    a = index($0, "("); b = index($0, ") "); if (!a || !b) next
    split(substr($0, b + 2), f, " ")
    printf "%d %s (%s, %d s)\n", f[12] + f[13], substr($0, a + 1, b - a - 1), f[1], (f[12] + f[13]) / clk
  }' | sort -rn | head -n 3 | cut -d' ' -f2- | tr '\n' ';' | sed 's/;$//; s/;/; /g'
}

# threads_of sets WHAT to what the threads of process $1 were doing: the three
# busiest by CPU time, with their state, and where the process waits.
threads_of() {
  bounded 3 busiest_threads "$1"
  WHAT=${OUT:-not readable}
  bounded 3 cat /proc/"$1"/wchan
  [ -n "$OUT" ] && [ "$OUT" != 0 ] && WHAT="$WHAT; waiting in $OUT"
  return 0
}

# spinning succeeds when the connected listener of runner $1 kept about a full
# core busy for SPIN_WINDOW seconds while the runner had no job (OPS111). The
# sample ($RUN/$1.cpu: time and CPU ticks) starts again whenever the listener
# used less than the bar since it was taken, or a job runs.
spinning() {
  if [ -e "$STATE/busy/$1" ]; then
    drop "$RUN/$1.cpu"
    return 1
  fi
  get "$RUN/$1.pid"
  sp=$VAL
  [ -n "$sp" ] || return 1
  session_cpu "$sp" || return 1
  set -- "$1" $OUT
  used=${2:-0}
  busiest=${3:-$sp}
  t=$NOW
  if [ ! -f "$RUN/$1.cpu" ]; then
    echo "$t $used" >"$RUN/$1.cpu"
    return 1
  fi
  read -r t0 u0 <"$RUN/$1.cpu"
  el=$((t - ${t0:-$t}))
  [ "$el" -gt 0 ] || return 1
  # one second of slack: the clock reads whole seconds
  if [ $(((used - ${u0:-0}) * 100)) -lt $((SPIN_PCT * CLK * (el - 1))) ]; then
    echo "$t $used" >"$RUN/$1.cpu"
    return 1
  fi
  # past the window by a second, so the bar above held for the whole window
  [ "$el" -gt "$SPIN_WINDOW" ] || return 1
  # a job worker that started before its hook: a busy listener is left alone
  if ! runner_idle "$1"; then
    drop "$RUN/$1.cpu"
    return 1
  fi
  SPIN_PID=$busiest
  return 0
}

# backoff_for sets DELAY to the wait before runner $1 is started again.
backoff_for() {
  get "$RUN/$1.fails" 0
  c=$VAL
  DELAY=2
  i=0
  while [ "$i" -lt "$c" ] && [ "$DELAY" -lt 60 ]; do DELAY=$((DELAY * 2)); i=$((i + 1)); done
  [ "$DELAY" -gt 60 ] && DELAY=60
  return 0
}

# drop_stale_busy removes the busy file of a runner that has no job worker once
# the file is older than BUSY_GRACE seconds (OPS117). One read of every command
# line, and only while a busy file exists.
drop_stale_busy() {
  have=
  for b in "$STATE"/busy/*; do
    [ -e "$b" ] && have=1
  done
  [ -n "$have" ] || return 0
  job_workers || return 0
  workers=$OUT
  [ -n "$workers" ] || return 0
  for b in "$STATE"/busy/*; do
    [ -e "$b" ] || continue
    bn=${b##*/}
    case "$workers" in *"$STATE/$bn/bin/Runner.Worker"*) continue ;; esac
    bounded "$CMD_TIMEOUT" stat -c %Y "$b" || continue
    [ $((NOW - OUT)) -ge "$BUSY_GRACE" ] || continue
    echo "crsp supervisor: runner $bn: no job runs, removing its stale busy file"
    drop "$b"
  done
}

tick() {
  clock
  echo "$NOW" >"$RUN/supervisor.beat"
  drop_stale_busy
  for f in "$STATE"/runners.d/*.env; do
    [ -e "$f" ] || continue
    n=${f##*/}
    n=${n%.env}
    # a restart note is shown for a day (OPS111)
    if [ -f "$STATE/runners.d/$n.note" ]; then
      read -r nt _ <"$STATE/runners.d/$n.note"
      case "$nt" in '' | *[!0-9]*) nt=0 ;; esac
      [ $((NOW - nt)) -ge "$NOTE_TTL" ] && drop "$STATE/runners.d/$n.note"
    fi
    # a runner that is not running reads its env file when it starts: no marker waits
    if [ -e "$STATE/runners.d/$n.restart" ] && ! alive "$n"; then
      drop "$STATE/runners.d/$n.restart"
    fi
    if ! wanted "$n"; then
      # an entry crsp does not list (an orphan of an older install, or a runner
      # that was removed): never started, and its listener is ended
      if alive "$n"; then echo "crsp supervisor: runner $n is not in the list crsp wrote; ending it"; fi
      end_runner "$n"
      continue
    fi
    if [ -e "$STATE/runners.d/$n.stopped" ]; then
      end_runner "$n"
      continue
    fi
    if [ -e "$STATE/runners.d/$n.lost" ]; then
      end_runner "$n"
      continue
    fi
    if [ -e "$STATE/runners.d/$n.restart" ] && alive "$n" && runner_idle "$n"; then
      echo "crsp supervisor: runner $n: starting it again with its new environment"
      get "$RUN/$n.pid"
      ended=$VAL
      end_runner "$n"
      echo "$ended" >"$RUN/$n.ended"
      drop "$RUN/$n.next" "$RUN/$n.fails"
      continue
    fi
    if alive "$n"; then
      get "$RUN/$n.since" "$NOW"
      since=$VAL
      [ $((NOW - since)) -ge 300 ] && drop "$RUN/$n.fails"
      [ $((NOW - since)) -ge "$QUICK_EXIT" ] && drop "$RUN/$n.quick"
      if registration_lost "$n"; then
        # alive but with dead credentials: it would retry for ever
        echo "the registration of this runner was deleted at GitHub" >"$STATE/runners.d/$n.lost"
        echo "crsp supervisor: runner $n: its registration was deleted at GitHub; ending it"
        end_runner "$n"
        drop "$RUN/$n.next" "$RUN/$n.fails"
        continue
      fi
      connected "$n"
      reached=$?
      if [ "$reached" = 0 ]; then
        drop "$STATE/runners.d/$n.problem"
        if spinning "$n"; then
          mins=$(((SPIN_WINDOW + 59) / 60))
          threads_of "$SPIN_PID"
          bounded "$CMD_TIMEOUT" date -u +%H:%M
          plain "its listener kept a CPU core busy for $mins minutes with no job, so crsp started it again at $OUT UTC; busiest threads: $WHAT"
          {
            echo "$NOW"
            echo "$VAL"
          } >"$STATE/runners.d/$n.note"
          echo "crsp supervisor: runner $n: its listener keeps a CPU core busy with no job; starting it again ($WHAT)"
          end_runner "$n"
          drop "$RUN/$n.cpu" "$RUN/$n.next" "$RUN/$n.fails"
          continue
        fi
      elif [ "$reached" = 1 ] && [ $((NOW - since)) -ge "$CONNECT_TIMEOUT" ]; then
        last_error "$n"
        why=$OUT
        echo "its listener could not connect to GitHub for $((CONNECT_TIMEOUT / 60)) minutes${why:+: $why}" >"$STATE/runners.d/$n.problem"
        echo "crsp supervisor: runner $n: no connection to GitHub for $CONNECT_TIMEOUT s; ending it, trying again in $PROBLEM_RETRY s"
        end_runner "$n"
        echo $((NOW + PROBLEM_RETRY)) >"$RUN/$n.next"
        drop "$RUN/$n.fails"
      fi
      continue
    fi
    # dead, or never started: wait out the back-off, then start it again
    get "$RUN/$n.next" 0
    if [ "$NOW" -lt "$VAL" ]; then
      continue
    fi
    if [ -f "$RUN/$n.pid" ] && registration_lost "$n"; then
      # a deleted registration never comes back by restarting: stop here and say why
      echo "the registration of this runner was deleted at GitHub" >"$STATE/runners.d/$n.lost"
      echo "crsp supervisor: runner $n: its registration was deleted at GitHub; not starting it again until it registers again"
      drop "$RUN/$n.pid" "$RUN/$n.since" "$RUN/$n.next" "$RUN/$n.fails"
      continue
    fi
    if [ -f "$RUN/$n.pid" ]; then
      # the delay comes from the failures so far; the failure is counted after
      backoff_for "$n"
      echo $((c + 1)) >"$RUN/$n.fails"
      echo "crsp supervisor: runner $n ended, starting it again in $DELAY s"
      echo $((NOW + DELAY)) >"$RUN/$n.next"
      drop "$RUN/$n.pid"
      # CRSP803: ended within seconds, again and again: its files are damaged
      get "$RUN/$n.since" 0
      if [ $((NOW - VAL)) -lt "$QUICK_EXIT" ]; then
        get "$RUN/$n.quick" 0
        q=$((VAL + 1))
        echo "$q" >"$RUN/$n.quick"
        if [ "$q" -ge "$QUICK_EXITS" ]; then
          echo "crsp supervisor: runner $n ended within $QUICK_EXIT s, $q times in a row; setting its files aside"
          bounded 60 env CRSP_DAMAGED_REASON="its listener ended within $QUICK_EXIT seconds, $q times in a row" sh -c 'exec sh "$1" "$2" 2>&1' sh "$BIN/check-runner.sh" "$n"
          [ -n "$OUT" ] && echo "$OUT"
          drop "$RUN/$n.quick" "$RUN/$n.next" "$RUN/$n.fails" "$RUN/$n.since" "$RUN/$n.since.file"
        fi
      else
        drop "$RUN/$n.quick"
      fi
      continue
    fi
    # a runner ended for a restart starts once its old session is gone, so two
    # listeners never hold one name
    if [ -f "$RUN/$n.dying" ]; then
      # the old session is not gone yet: two listeners never hold one name
      read -r dp _ <"$RUN/$n.dying"
      session_alive "$dp" && continue
      drop "$RUN/$n.dying"
    fi
    if [ -f "$RUN/$n.ended" ]; then
      get "$RUN/$n.ended"
      session_alive "$VAL" && continue
      drop "$RUN/$n.ended"
    fi
    echo "crsp supervisor: starting runner $n"
    start_runner "$n" || echo "crsp supervisor: runner $n has no files yet"
  done
  # a runner whose file is gone
  for p in "$RUN"/*.pid; do
    [ -e "$p" ] || continue
    n=${p##*/}
    n=${n%.pid}
    [ -e "$STATE/runners.d/$n.env" ] || end_runner "$n"
  done
  reap_dying
}

# term ends every runner and waits for each session (OPS111): a listener that
# ignores TERM is killed after STOP_KILL_AFTER seconds, and the supervisor exits
# only when every session is gone, or a few seconds after the KILL, so docker
# stop always finishes within its grace.
sessions_left() {
  for d in "$RUN"/*.dying; do
    [ -e "$d" ] || continue
    read -r p _ <"$d"
    if session_alive "$p"; then return 0; fi
    drop "$d"
  done
  return 1
}
term() {
  trap '' TERM INT
  for p in "$RUN"/*.pid; do
    [ -e "$p" ] || continue
    tn=${p##*/}
    end_runner "${tn%.pid}"
  done
  uptime_s
  start=$UP
  killed=
  while sessions_left; do
    uptime_s
    el=$((UP - start))
    if [ -z "$killed" ] && [ "$el" -ge "$STOP_KILL_AFTER" ]; then
      echo "crsp supervisor: stopping: a listener ignored TERM for $STOP_KILL_AFTER s; killing it"
      for d in "$RUN"/*.dying; do
        [ -e "$d" ] || continue
        read -r p _ <"$d"
        kill_session "$p" KILL
      done
      killed=1
    fi
    [ "$el" -ge $((STOP_KILL_AFTER + 5)) ] && break
    nap 0.2
  done
  exit 0
}
trap term TERM INT

[ -n "$CRSP_SUPERVISOR_ONCE" ] && { tick; exit 0; }
while :; do
  tick
  if idle; then
    self_sum
    if [ -n "$OUT" ] && [ -n "$SELF_SUM" ] && [ "$OUT" != "$SELF_SUM" ]; then
      echo "crsp supervisor: a newer copy of this script is in place, loading it"
      exec sh "$0"
    fi
  fi
  nap "$TICK"
done
