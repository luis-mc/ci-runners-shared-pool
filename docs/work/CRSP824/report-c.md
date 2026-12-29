# CRSP824 report C: LOOK509 console UI (CRSP837)

Done
- `screens/runners/RunnerRecords.tsx` (new) and `Runners.tsx`: one shared `Table` of pool slots and GitHub registrations (useRegistrations), columns State, Name, Kind, Machine, Repo, System, Labels, Last job, Why; filters Kind, Machine, Repo, State (Online, Busy, Offline, Paused); count line; kind help note; "Pool slot: <name>" / "Its pool slot is gone" / "Not made by crsp"; "Whole organisation"; "No job running"; dash for an empty registration last job.
- Remove registration: row action only where `fix == remove_registration`, shared `Ask` dialog, `removeRegistration(client, id)` after confirm, busy label "Removing", error "Could not remove the registration." Bulk Remove stays off; only slots are tickable (Pause/Resume).
- Tests: Runners.test.tsx updated (D693: list columns/filters changed by the LOOK509 decision) plus five new registration tests; `registration()` factory in testing/mock.tsx; Kinds.test.tsx caption; e2e: caption in runners-table-layout.spec.ts, new step in runners-images-doctor.spec.ts.
- Docs: web-console spec Runners bullet, change note CRSP837.

Test changes by decision (old -> new)
- Runners.test "shows isolation and state word": Kind Persistent/Fresh tags, online-only -> Pool slot kind, busy word, job "running now".
- "type, size and system as tags": Largest job column -> System tag and Labels.
- "lists Status, Runner, ... Largest job" -> State, Name, Kind, Machine, Repo, System, Labels, Last job, Why.
- "filters by state, system and machine": System and Largest job selects -> Kind and Repo; busy is its own state.
- table caption "Every runner of the pool" -> "Every runner record of the pool" (fleet list only).

Not done: e2e specs not run locally (no built bin/crsp).
