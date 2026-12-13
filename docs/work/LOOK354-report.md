# LOOK354 report (Release C: machines list and one-page machine view)

Base: Release B (LOOK346-integration, contains d6f31243d). Branch LOOK354-port-machines. Draft PR #1019.

## Questions foreseen, with the default taken
1. Pool size pane (usePoolSize, D563 turns it into a hint on the budget fields in the snapshot): not in my brief. Default: keep it as the console has it (fields saved by the same Save bar); open decision.
2. "Resume" button of the policy section and "Pause for an hour / End the pause" (PauseControls): act at once, not Save-bar fields. Default: keep as snapshot (PauseControls kept; Resume kept inside the "When it works" group).
3. Docker disk: Make Docker's disk smaller (mode), threshold, idle minutes become Save-bar fields (D598); "Compact now" and "Turn off" stay actions that act at once. Default: yes.
4. CompactNow and DockerDisk facts mention "jobs run or wait" words (live-ish). Default: keep, they are settings facts, not live load.
5. Machine page links that used `?tab=settings|jobs|health`: move to `#anchors` (D596, no redirects). Default: callers updated, old query ignored.
6. MachineRunners `flat` prop (outside my file list, needed so no fold on the one page). Default: add the prop as in the snapshot.
7. Slots-in-use fact, busy word, "Finishing N jobs" state word: removed in Setup (D599, LOOK327/339). Default: as snapshot ("Taking jobs", "Draining").
8. Unused live parts (LoadMeters, BusySlots, StatsPane, RunningHere): left in place if another page uses them; dropped from the machine page only. Default: do not delete shared files I do not own.
9. Words new on screen go to "For LOOK357" in the PR body; I do not edit content.md, the web-console spec or CHANGES.md.
10. No tab row on the machine page: sections are plain panes with #anchors (#runners, #uptime, #disks, #settings, #actions).

## Progress
- [ ] steps below are committed one by one
