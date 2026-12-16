# R171 fix report (RELEASE-171)

## 1. LC-11 windows: assign_warm gone
Cause: migration 00064 drops assign_warm (D734); LC-11 had no declaration for it.
Fix (OPS125 branch): declared change for migration 64 in apps/controller/internal/store/declared_changes.go (the designed mechanism; precedent migration 42, CRSP227, access_credentials), plus unit test TestWarmRunnersDropIsDeclared. No allow list, no weakening: other lost tables still fail.
Status: go test ./cmd/crsp-lifecycle-test ./internal/store green.

## 2. ux-routes /settings (data)
pending

## 3. pool-setup-row-links
pending

Verdict: pending
