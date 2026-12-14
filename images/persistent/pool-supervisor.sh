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
STATE=${CRSP_STATE_DIR:-/state}
DEPS=${CRSP_DEPS_DIR:-/deps}
RUN=${CRSP_SUPERVISOR_RUN:-/tmp/crsp-supervisor}
TICK=${CRSP_SUPERVISOR_TICK:-5}
BIN=$STATE/bin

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
CLK=$(getconf CLK_TCK 2>/dev/null)
case "$CLK" in '' | *[!0-9]*) CLK=100 ;; esac
mkdir -p "$RUN" "$STATE/busy"

now() { date +%s; }

# self_sum is the checksum of this script's file as it is now on disk.
self_sum() { cksum <"$0" 2>/dev/null; }
# idle is true when no runner of this container has a job.
idle() {
  for b in "$STATE"/busy/*; do
    [ -e "$b" ] && return 1
  done
  return 0
}
SELF_SUM=$(self_sum)
echo "$SELF_SUM" >"$RUN/supervisor.sum"

# runner_env prints the environment of one runner as `env` arguments.
start_runner() {
  n=$1
  dir=$STATE/$n
  [ -x "$dir/run.sh" ] || return 1
  mkdir -p "$DEPS/$n" "/tmp/crsp-run-$n" "$dir/_work/_temp"
  # this start reads the runner's env file as it is now
  rm -f "$STATE/runners.d/$n.restart"
  # HOME must equal the home of the passwd entry of this user: rustup and other
  # tools compare the two and refuse to run when they differ. With an entry (the
  # image's runner user, /home/runner on a tmpfs) HOME is that home; the XDG, cache
  # and tool folders below stay per runner. Without an entry (HOME would be "/" on
  # a read-only root) each runner gets a home of its own under its deps folder.
  pw_home=$(getent passwd "$(id -u)" 2>/dev/null | cut -d: -f6)
  if [ -n "$pw_home" ] && [ -d "$pw_home" ] && [ -w "$pw_home" ]; then
    runner_home=$pw_home
  else
    runner_home=$DEPS/$n/home
  fi
  mkdir -p "$DEPS/$n/home" "$DEPS/$n/cache" "$DEPS/$n/config" "$DEPS/$n/share" "$DEPS/$n/corepack"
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
  ) >>"$dir/runner.log" 2>&1 &
  echo $! >"$RUN/$n.pid"
  now >"$RUN/$n.since"
  : >"$RUN/$n.since.file"
}

# registration_lost succeeds when the newest listener log of runner $1 says
# GitHub deleted the registration, and the log is newer than the `.runner` file
# (config.sh writes it when the runner registers, so a log from before a new
# registration never counts). list.sh reads the same way.
registration_lost() {
  d=$STATE/$1
  f=$(ls -1 "$d/_diag"/Runner_*.log 2>/dev/null | sort | tail -n 1)
  [ -n "$f" ] || return 1
  [ ! -f "$d/.runner" ] || [ "$f" -nt "$d/.runner" ] || return 1
  grep -qi -e 'registration has been deleted' -e 'registration was not found' "$f"
}

alive() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid")" 2>/dev/null; }

# session_alive succeeds while process $1 still runs. An ended process that its
# new parent has not reaped yet (a zombie: PID 1 in a container may reap late or
# never) has let go of everything, so it counts as gone.
# A process of the session that outlived its leader (a listener whose run.sh
# ended on TERM) keeps the session alive too (OPS111).
session_alive() {
  [ -n "$(session_pids "$1")" ] && return 0
  kill -0 "$1" 2>/dev/null || return 1
  [ -r "/proc/$1/stat" ] || return 0
  # a /proc read that does not answer counts as alive: never start a second one
  st=$(bounded "$PROC_TIMEOUT" sh -c 'sed "s/.*) //" "/proc/$1/stat" | cut -c1' sh "$1") || return 0
  [ "$st" != "Z" ]
}

# proc_stats prints every /proc/<pid>/stat line: one bounded read, never one
# process at a time.
proc_stats() {
  bounded "$PROC_TIMEOUT" sh -c 'cat /proc/[0-9]*/stat 2>/dev/null'
}

# session_pids prints the pids of the processes of session $1 that still run.
session_pids() {
  proc_stats | awk -v s="$1" '{
    i = index($0, ") "); if (!i) next
    split(substr($0, i + 2), f, " "); if (f[4] == s && f[1] != "Z") print $1
  }'
}

# kill_session sends signal $2 to the process group $1 and to every process
# left in its session.
kill_session() {
  kill -"$2" -- "-$1" 2>/dev/null || kill -"$2" "$1" 2>/dev/null
  for kp in $(session_pids "$1"); do kill -"$2" "$kp" 2>/dev/null; done
  return 0
}

# runner_idle is true when runner $1 has no job: no busy file (job-started.sh)
# and no job worker, which runs from the moment a job is assigned, before the
# job-started hook.
runner_idle() {
  [ -e "$STATE/busy/$1" ] && return 1
  # one read of every command line, bounded, never one process at a time; a
  # read that does not answer means "not idle": a job is never cut (OPS120)
  cmds=$(bounded "$PROC_TIMEOUT" sh -c 'cat /proc/[0-9]*/cmdline 2>/dev/null | tr "\0" "\n"') || return 1
  case "$cmds" in *"$STATE/$1/bin/Runner.Worker"*) return 1 ;; esac
  return 0
}

# wanted succeeds when crsp lists runner $1 (no manifest: every entry is wanted).
wanted() {
  [ -f "$MANIFEST" ] || return 0
  grep -qxF -- "$1" "$MANIFEST" 2>/dev/null
}

# connected succeeds when the newest listener log, written since this start,
# says the listener reached GitHub.
connected() {
  d=$STATE/$1
  f=$(ls -1 "$d/_diag"/Runner_*.log 2>/dev/null | sort | tail -n 1)
  [ -n "$f" ] || return 1
  [ -f "$RUN/$1.since.file" ] && [ ! "$f" -nt "$RUN/$1.since.file" ] && return 1
  tail -n 400 "$f" 2>/dev/null | grep -q -e 'Listening for Jobs' -e 'Connected to GitHub' -e 'Running job'
}

# last_error prints the last error-looking line of the newest listener log.
last_error() {
  f=$(ls -1 "$STATE/$1/_diag"/Runner_*.log 2>/dev/null | sort | tail -n 1)
  [ -n "$f" ] || return 0
  tail -n 200 "$f" 2>/dev/null | grep -i -e 'error' -e 'exception' -e 'fail' -e 'unauthorized' | tail -n 1 | cut -c1-160 | tr -d '|\r'
}

end_runner() {
  [ -f "$RUN/$1.pid" ] || return 0
  p=$(cat "$RUN/$1.pid")
  # the runner's own session: the setsid child and everything it started
  kill_session "$p" TERM
  # kept until the session is gone, so a listener that ignores TERM is killed
  # and is never left running with no pid file (CRSP802)
  echo "$p $(now)" >"$RUN/$1.dying"
  rm -f "$RUN/$1.pid" "$RUN/$1.since" "$RUN/$1.since.file"
}

# reap_dying kills the session of an ended runner that is still there after
# KILL_AFTER seconds and forgets one that is gone.
reap_dying() {
  for d in "$RUN"/*.dying; do
    [ -e "$d" ] || continue
    read -r p t <"$d"
    if ! session_alive "$p"; then rm -f "$d"; continue; fi
    if [ $(($(now) - ${t:-0})) -ge "$KILL_AFTER" ]; then
      kill_session "$p" KILL
    fi
  done
}

# session_cpu prints "TICKS PID" for the session $1: the CPU time (user and
# system, in clock ticks) of all its processes and the pid of the busiest one.
# One bounded read of every stat file, never one process at a time.
session_cpu() {
  proc_stats | awk -v s="$1" '{
    i = index($0, ") "); if (!i) next
    n = split(substr($0, i + 2), f, " "); if (n < 13 || f[4] != s) next
    c = f[12] + f[13]; t += c; if (c >= m) { m = c; p = $1 }
  } END { printf "%d %d\n", t, p }'
}

# threads_of prints what the threads of process $1 were doing: the three
# busiest by CPU time, with their state, and where the process waits.
threads_of() {
  top=$(bounded 3 sh -c 'cat /proc/"$1"/task/*/stat 2>/dev/null' sh "$1" | awk -v clk="$CLK" '{
    a = index($0, "("); b = index($0, ") "); if (!a || !b) next
    split(substr($0, b + 2), f, " ")
    printf "%d %s (%s, %d s)\n", f[12] + f[13], substr($0, a + 1, b - a - 1), f[1], (f[12] + f[13]) / clk
  }' | sort -rn | head -n 3 | cut -d' ' -f2- | tr '\n' ';' | sed 's/;$//; s/;/; /g')
  w=$(bounded 3 cat /proc/"$1"/wchan)
  printf '%s' "${top:-not readable}"
  [ -n "$w" ] && [ "$w" != 0 ] && printf '; waiting in %s' "$w"
  return 0
}

# spinning succeeds when the connected listener of runner $1 kept about a full
# core busy for SPIN_WINDOW seconds while the runner had no job (OPS111). The
# sample ($RUN/$1.cpu: time and CPU ticks) starts again whenever the listener
# used less than the bar since it was taken, or a job runs.
spinning() {
  if [ -e "$STATE/busy/$1" ]; then
    rm -f "$RUN/$1.cpu"
    return 1
  fi
  sp=$(cat "$RUN/$1.pid" 2>/dev/null)
  [ -n "$sp" ] || return 1
  set -- "$1" $(session_cpu "$sp")
  used=${2:-0}
  t=$(now)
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
    rm -f "$RUN/$1.cpu"
    return 1
  fi
  SPIN_PID=${3:-$sp}
  return 0
}

backoff_for() {
  c=0
  [ -f "$RUN/$1.fails" ] && c=$(cat "$RUN/$1.fails")
  d=2
  i=0
  while [ "$i" -lt "$c" ] && [ "$d" -lt 60 ]; do d=$((d * 2)); i=$((i + 1)); done
  [ "$d" -gt 60 ] && d=60
  echo "$d"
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
  cmds=$(bounded "$PROC_TIMEOUT" sh -c 'cat /proc/[0-9]*/cmdline 2>/dev/null | tr "\0" "\n"') || return 0
  [ -n "$cmds" ] || return 0
  for b in "$STATE"/busy/*; do
    [ -e "$b" ] || continue
    bn=$(basename "$b")
    case "$cmds" in *"$STATE/$bn/bin/Runner.Worker"*) continue ;; esac
    mt=$(stat -c %Y "$b" 2>/dev/null) || continue
    [ $(($(now) - mt)) -ge "$BUSY_GRACE" ] || continue
    echo "crsp supervisor: runner $bn: no job runs, removing its stale busy file"
    rm -f "$b"
  done
}

tick() {
  drop_stale_busy
  for f in "$STATE"/runners.d/*.env; do
    [ -e "$f" ] || continue
    n=$(basename "$f" .env)
    # a restart note is shown for a day (OPS111)
    if [ -f "$STATE/runners.d/$n.note" ]; then
      read -r nt _ <"$STATE/runners.d/$n.note"
      case "$nt" in '' | *[!0-9]*) nt=0 ;; esac
      [ $(($(now) - nt)) -ge "$NOTE_TTL" ] && rm -f "$STATE/runners.d/$n.note"
    fi
    # a runner that is not running reads its env file when it starts: no marker waits
    if [ -e "$STATE/runners.d/$n.restart" ] && ! alive "$n"; then
      rm -f "$STATE/runners.d/$n.restart"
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
      p=$(cat "$RUN/$n.pid")
      end_runner "$n"
      echo "$p" >"$RUN/$n.ended"
      rm -f "$RUN/$n.next" "$RUN/$n.fails"
      continue
    fi
    if alive "$n"; then
      since=$(cat "$RUN/$n.since" 2>/dev/null || now)
      [ $(($(now) - since)) -ge 300 ] && rm -f "$RUN/$n.fails"
      [ $(($(now) - since)) -ge "$QUICK_EXIT" ] && rm -f "$RUN/$n.quick"
      if registration_lost "$n"; then
        # alive but with dead credentials: it would retry for ever
        echo "the registration of this runner was deleted at GitHub" >"$STATE/runners.d/$n.lost"
        echo "crsp supervisor: runner $n: its registration was deleted at GitHub; ending it"
        end_runner "$n"
        rm -f "$RUN/$n.next" "$RUN/$n.fails"
        continue
      fi
      if connected "$n"; then
        rm -f "$STATE/runners.d/$n.problem"
        if spinning "$n"; then
          mins=$(((SPIN_WINDOW + 59) / 60))
          what=$(threads_of "$SPIN_PID")
          {
            now
            echo "its listener kept a CPU core busy for $mins minutes with no job, so crsp started it again at $(date -u +%H:%M) UTC; busiest threads: $what" | tr -d '|\r'
          } >"$STATE/runners.d/$n.note"
          echo "crsp supervisor: runner $n: its listener keeps a CPU core busy with no job; starting it again ($what)"
          end_runner "$n"
          rm -f "$RUN/$n.cpu" "$RUN/$n.next" "$RUN/$n.fails"
          continue
        fi
      elif [ $(($(now) - since)) -ge "$CONNECT_TIMEOUT" ]; then
        why=$(last_error "$n")
        echo "its listener could not connect to GitHub for $((CONNECT_TIMEOUT / 60)) minutes${why:+: $why}" >"$STATE/runners.d/$n.problem"
        echo "crsp supervisor: runner $n: no connection to GitHub for $CONNECT_TIMEOUT s; ending it, trying again in $PROBLEM_RETRY s"
        end_runner "$n"
        echo $(($(now) + PROBLEM_RETRY)) >"$RUN/$n.next"
        rm -f "$RUN/$n.fails"
      fi
      continue
    fi
    # dead, or never started: wait out the back-off, then start it again
    if [ -f "$RUN/$n.next" ] && [ "$(now)" -lt "$(cat "$RUN/$n.next")" ]; then
      continue
    fi
    if [ -f "$RUN/$n.pid" ] && registration_lost "$n"; then
      # a deleted registration never comes back by restarting: stop here and say why
      echo "the registration of this runner was deleted at GitHub" >"$STATE/runners.d/$n.lost"
      echo "crsp supervisor: runner $n: its registration was deleted at GitHub; not starting it again until it registers again"
      rm -f "$RUN/$n.pid" "$RUN/$n.since" "$RUN/$n.next" "$RUN/$n.fails"
      continue
    fi
    if [ -f "$RUN/$n.pid" ]; then
      # the delay comes from the failures so far; the failure is counted after
      c=0
      [ -f "$RUN/$n.fails" ] && c=$(cat "$RUN/$n.fails")
      delay=$(backoff_for "$n")
      echo $((c + 1)) >"$RUN/$n.fails"
      echo "crsp supervisor: runner $n ended, starting it again in $delay s"
      echo $(($(now) + delay)) >"$RUN/$n.next"
      rm -f "$RUN/$n.pid"
      # CRSP803: ended within seconds, again and again: its files are damaged
      since=$(cat "$RUN/$n.since" 2>/dev/null || echo 0)
      if [ $(($(now) - since)) -lt "$QUICK_EXIT" ]; then
        q=0
        [ -f "$RUN/$n.quick" ] && q=$(cat "$RUN/$n.quick")
        q=$((q + 1))
        echo "$q" >"$RUN/$n.quick"
        if [ "$q" -ge "$QUICK_EXITS" ]; then
          echo "crsp supervisor: runner $n ended within $QUICK_EXIT s, $q times in a row; setting its files aside"
          CRSP_DAMAGED_REASON="its listener ended within $QUICK_EXIT seconds, $q times in a row" sh "$BIN/check-runner.sh" "$n"
          rm -f "$RUN/$n.quick" "$RUN/$n.next" "$RUN/$n.fails" "$RUN/$n.since" "$RUN/$n.since.file"
        fi
      else
        rm -f "$RUN/$n.quick"
      fi
      continue
    fi
    # a runner ended for a restart starts once its old session is gone, so two
    # listeners never hold one name
    if [ -f "$RUN/$n.dying" ]; then
      # the old session is not gone yet: two listeners never hold one name
      read -r dp _ <"$RUN/$n.dying"
      session_alive "$dp" && continue
      rm -f "$RUN/$n.dying"
    fi
    if [ -f "$RUN/$n.ended" ]; then
      session_alive "$(cat "$RUN/$n.ended")" && continue
      rm -f "$RUN/$n.ended"
    fi
    echo "crsp supervisor: starting runner $n"
    start_runner "$n" || echo "crsp supervisor: runner $n has no files yet"
  done
  # a runner whose file is gone
  for p in "$RUN"/*.pid; do
    [ -e "$p" ] || continue
    n=$(basename "$p" .pid)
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
    rm -f "$d"
  done
  return 1
}
term() {
  trap '' TERM INT
  for p in "$RUN"/*.pid; do [ -e "$p" ] && end_runner "$(basename "$p" .pid)"; done
  start=$(now)
  killed=
  while sessions_left; do
    el=$(($(now) - start))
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
    sleep 0.2 2>/dev/null || sleep 1
  done
  exit 0
}
trap term TERM INT

[ -n "$CRSP_SUPERVISOR_ONCE" ] && { tick; exit 0; }
while :; do
  tick
  if [ "$(self_sum)" != "$SELF_SUM" ] && idle; then
    echo "crsp supervisor: a newer copy of this script is in place, loading it"
    exec sh "$0"
  fi
  sleep "$TICK" &
  wait $!
done
