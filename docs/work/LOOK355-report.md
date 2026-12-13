# LOOK355 report (runners list and runner page, Release C)

Base: Release B (LOOK346-integration, contains d6f31243d). Draft PR #1018.

## Questions foreseen, safe default taken (no one can answer live)

1. The console runner page (CRSP772/783) has one ActionBar (Pause/Resume primary, Drain/Remove secondary). The snapshot has Save as the one primary and the actions as a section. Default: ONE bar: primary Save (persistent runner, disabled until the setting changed), Pause/Resume, Drain, Remove secondary; Remove still asks in place. Ephemeral runner: no setting, so Drain is secondary and Pause/Resume stay where the old bar had them (primary only when a setting exists is not possible: bar needs a primary; default = keep Pause/Resume primary for ephemeral).
2. Tabs (Overview, Setup, Health, Events) go: one page, no tabs. Health checks table and Events table are live/diagnostic data not in the snapshot. Default: drop checks, events, Now pane and Last jobs as designed (LOOK327, D599); keep Recommendations and Doctor problems.
3. `?tab=` links to the runner page: default none exist outside the page; update any found.
4. Runners list: Issues tab keeps CRSP763 Doctor findings (RunnerFindings) because the branch is newer than the snapshot; the list gets the snapshot columns (no Running/CPU/Memory/Jobs today), state chips online/offline/paused, ViewFrame, no live line, no busy/idle facts, no machine MoreSection.
5. Runner Clean up now (CRSP786, CRSP798) and the listener gate (Jobs waiting row is live data: default keep Listener and Weekly wake-up, drop Jobs waiting as the snapshot does).
6. Removed code: RunnerJobs pane and RunnersByMachine/stateCounts if unused after the change; their tests removed with them (listed in the PR body).
