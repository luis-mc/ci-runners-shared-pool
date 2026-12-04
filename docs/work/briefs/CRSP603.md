```delivery
task: CRSP603 (port T6, RELEASE-106)
branch: CRSP603-port-audit-sentences
eta: 20:00 UTC (setup 15 min, sentences + kind 60 min, machine rows on change 30 min, tests 15 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main LOOK119-ci-run-prototype && git show origin/CRSP590-work-notes:docs/work/agent-common.md && git show origin/CRSP590-work-notes:docs/work/port-common.md` and follow both (toolchain, gitleaks, golangci-lint, hooks). Base: origin/main. Push your branch and open a DRAFT PR into main before the work, then push after each step.

Audit log for the port (owner D173, D184). Add to openapi.yaml AuditEvent.sentence (a plain sentence like 'luis-mc set CPU jobs may use to 60%' with the old and new value) and AuditEvent.kind (person|machine), and a kind filter on GET /audit (default person); regenerate. Server: apps/controller/internal/audit/words.go with one sentence template per audit action (cover every action the code emits; a test fails if an action has no template), handler changes. Machine reports: save a machine audit row only when the machine's reported facts change (not every 10 min), kind=machine, sentence like 'GameRoomPC: Docker stopped'. Keep IDs and codes in the existing fields (UI shows them under Details later). Go tests for your packages only. No UI. If openapi.yaml conflicts with CRSP602 on join that is fine: keep your section self-contained.
