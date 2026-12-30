---
change: minor
task: CRSP849
---
Pool container work tmpfs mounts (home, /tmp, /var/tmp, tool cache) say exec, so the runner's run.sh can start; Docker mounts a tmpfs noexec by default. nosuid and nodev stay (R5.81).
