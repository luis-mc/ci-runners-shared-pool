---
change: minor
task: LOOK373
---
A job whose size is larger than every machine's CI budget is routed by a per-size setting, `CRSP_RUNS_ON_<OS>_<SIZE>` (for example `CRSP_RUNS_ON_WINDOWS_LARGE`), chosen in the Review of Turn on (GitHub-hosted, preselected, or wait); the other sizes keep following `CRSP_RUNS_ON_<OS>` (R5.120). The sizes are Small (2 CPUs, 4 GB), Medium (4, 8) and Large (8, 16); a new machine starts on its own measured CI budget, with no pool-wide default.
