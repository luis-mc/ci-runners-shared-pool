# LOOK162 report (port plan P10: Doctor backend gaps)

Status: built, tests green, branch `LOOK162-doctor-gaps`. Owner questions followed by recommendation (no owner answer on file): Q-D2, Q-D3, Q-D4, Q-D9.

## Built
- `send_test_webhook` fix (Q-D4): allowlist id, audit action `doctor.fix_send_test_webhook`, rule on `github.webhook` ("Send a test delivery", steps by hand), optional `fixes.WebhookBackend`, `webhookPing` (signed ping to the stored address, words for 401/404/other/unreachable). No re-check (a ping adds no GitHub delivery).
- Windows Docker Desktop (Q-D2): `fixes.DecoratorFor(can func(action, finding) bool)`; `fixBackend.CanFix`; `agentFixes.CanStartEngine` (report engine kind docker-desktop and machine OS windows -> no button, steps first).
- `machine.disk` steps by hand = prototype words per OS.
- Audit (Q-D9): rows carry `summary`; sentences use `{subject}` ("luis-mc started Docker on GameRoomPC from the Doctor").
- Q-D3: `rerun_job` / `job.flaky` untouched.
- `stubs_p10.go` removed.

## Tests
`go test -race` on `internal/doctor/...`, `internal/audit`, `internal/agent/...`, `internal/agentlink`, `internal/api`, `cmd/crsp`: green.

## Not done (files not owned)
- `areas_wiring.go`: `fixBack.webhook = webhookPing{...}` and `fixes.DecoratorFor(fixBack.CanFix)`.
- Agent report field for "can start the engine" needs a proto field (`agent.proto`); `EngineActions` also covers clean disk.
