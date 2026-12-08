# CRSP755 brief: a pool image swap keeps its CPU and memory caps (CRSP743 finding 2)

Branch `CRSP755-pool-caps` from `origin/CRSP744-integration`, task CRSP755. Draft PR to `CRSP744-integration` (rides RELEASE-131).

Read `git show origin/CRSP743-idle-cpu:docs/work/CRSP743/findings.md` (cause 2). Bug: `swap` in `apps/controller/internal/backend/container/refresh.go` takes the new pool's caps from in-memory `rec.limits`, which is nil after a controller restart, so the new pool starts with no `--cpus` and no memory cap.

## Work
1. A swap reads the old container's caps (`HostConfig.NanoCpus`, `HostConfig.Memory`) and keeps them when the controller remembers none; prefers known caps when present.
2. Tests: `TestSwapKeepsThePoolCaps`, `TestSwapPrefersTheKnownCaps` (the CRSP743 agent wrote these; a test fails without the fix with caps "0 0"). `go test -race ./apps/controller/internal/backend/container`, golangci-lint.
3. Feature spec change note (pool / install-update-and-operations).
If a commit is refused by a permission or classifier check, do not work around it: report the exact refusal text and stop NOT READY.

## Rules
Read agent-common.md (setup; docs pin db9a623). Report `docs/work/CRSP755/report.md` within 10 min, push after every step. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, no literal addresses in Go. Final message first line READY or NOT READY.
