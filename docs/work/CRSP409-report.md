# CRSP409 report

Status: built; gate green before push. Branch CRSP409-update-drain from origin/main.

## Diagnosis (evidence, read only)

- `crsp update status --json` at 21:46:55 UTC: state waiting_for_jobs, stage waiting_for_jobs at 21:38:42.351 for 0.1.34, attempt adn763ligkyao started 21:38:42.348, running_jobs []. The download finished before the drain began (the release was cached), so the update sits only on the drain.
- `crsp machine list --json` at 21:44:44: GameRoomPC (m_p7fsaimerpsrmxzv, is_controller) state draining, pending_change ch_7nhwsiv3jodxgdho agent_update waiting, started 21:38:42.354, waiting_for [], running_jobs [], slots_used 0, last_seen_at 21:44:44, load sampled_at 21:44:32.
- The link is alive both ways: last_seen moves only when the controller reads a message from the session, load only from the agent's LoadReport, and the agent ends its session after 3 silent heartbeats; there is no "session open" after 16:53:05 in crsp.log. So the agent kept one session, kept sending and kept getting heartbeat answers.
- Any DrainStatus for that command id would have run the change: HandleDrainStatus runs it on idle, and also on "not idle" with no job. The change never left waiting and waiting_for stayed empty, so no DrainStatus for ch_7nhwsiv3jodxgdho was ever handled.
- crsp.log has nothing about the drain: v0.1.32 logs neither the Drain send, its failure, nor the agent's receipt.
- Root cause (code, v0.1.32): the change hangs on one message each way, with no second try while the session stays up:
  - machines `sendDrain` ignores the send error; `Sessions.send` drops a message silently (as "offline") when the 64-slot queue is full at that instant.
  - the agent `reportDrain` clears its drain id before the idle report is sent, so a report that fails is never sent again.
  - `HandleDrainStatus` errors are thrown away by dispatch.
  - the Drain is sent again only on a reconnect or on Wait longer. A live session never reconnects, so the change waits until the deadline and then needs the owner, with only Wait longer or Cancel.
  - Which single message was lost cannot be told from the evidence (nothing is logged); each path above ends in the same endless wait.
- The 05:21 update worked because its one Drain and its one answer both went through.
- CRSP403's missing Runners backend on the controller's own agent is not involved: the agent's Drain handling uses only the Gate.
- Console: Settings > Updates draws the lifecycle state, and the lifecycle core moves to "installing" as soon as it hands the install to the engine (which then drains first). So the card said "Installing" with a bar while the engine waited for jobs, and it never named the version.

## Plan

1. machines: the Tick re-sends the Drain of a waiting change that had no answer for 30 s; after 3 tries the change records no_answer_since; an answer clears it. For the controller's own machine the service holds the built-in agent's Gate directly (the same idle check and hold in one step, R5.32) and runs the change when idle. Only one path may run a change (a claim under a lock).
2. agent: the drain id is cleared only after the idle report was sent.
3. update: the lifecycle status carries the engine's live progress (stage, from, to, percent, jobs, no answer since, cancellable) and a cancel call; the state is the engine's when they differ.
4. console: the Updates card shows the stage, "Updating a → b", what it waits on, and Cancel.

## Owner's safe path for this PC (0.1.32 to 0.1.34; the owner does it, no agent did)

Evidence: the change ch_7nhwsiv3jodxgdho waits with waiting_for [] and running_jobs [], slots_used 0, and the session is live (last_seen and the load sample move). In v0.1.32 a Drain goes out again on only two paths: a reconnect of the agent (`link.go` OpenChange then `sendDrain`) and the decision Wait longer (`DecideChange` WaitLonger then `sendDrain`, accepted while the change waits or needs you). Any DrainStatus answer with no job runs the change. No path cuts a job: the agent's `Gate.HoldRunners` checks idle and holds in one step (R5.32).

1. Safest, no restart: choose **Wait longer** (5 minutes is enough) on the pending change of GameRoomPC. The console's machine page offers it once the drain timeout has passed (default 60 minutes, so from about 22:38:42 UTC on 28 Nov). Before that, the same decision is `POST /api/v1/machines/m_p7fsaimerpsrmxzv/changes/ch_7nhwsiv3jodxgdho` with `{"decision":"wait_longer","wait_minutes":5}` as an admin. It sends the Drain again on the live session; with no job the agent answers idle and the update installs and restarts by itself. Check: `crsp update status --json` leaves waiting_for_jobs, and `crsp version` says 0.1.34 after the restart.
2. If it still waits a minute later: **Cancel** the update (tray or Settings > Updates; v0.1.32 cancels while it waits for jobs), then **Update** again. A new change sends a new Drain; the release is already downloaded, so it goes on at once.
3. Last resort: run the 0.1.34 Controller MSI by hand while no job runs (slots_used 0). It stops and starts the service itself.

Not advised: restarting the service only so the agent reconnects. It would re-send the Drain, but it is a restart while an update is open. The fix of this branch is not in 0.1.34; it ships with RELEASE-78.
