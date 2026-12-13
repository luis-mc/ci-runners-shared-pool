# OPS117 report
Root cause: pool-supervisor.sh `spinning()` returned at once for any runner with a `busy/<runner>` file, and `idle()` (self-reload) needs no busy files. Busy files are removed only by job-completed.sh; a job cut short (stop, crash, heal) leaves one for ever, so OPS111's spin restart never fires for that runner.
Fix: drop_stale_busy each tick (older than CRSP_BUSY_GRACE=60 s, no Runner.Worker of that runner). Tests: images/persistent_idle_test.go.
Not explained: supervisor itself at 93% CPU (loop sleeps; idle supervisor measured ~1%). Open decision: needs a live container sample.
