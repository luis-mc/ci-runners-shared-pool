NOT READY

# LOOK180 (P24) leftovers pane report

- Built `apps/controller-console/src/screens/doctor/Leftovers.tsx` (+ test): pool-wide pane, ask first, per-machine removal, result per item (removed, already gone, kept, failed), busy button "Removing k of n", work bar, status line.
- Backend: none. Per-machine endpoint used because it answers per item; the pool-wide `POST /doctor/leftovers/remove` answers only a count.
- Docs: doctor spec section 4, change note LOOK180, next-version content.md + CHANGES.
- E2E: `docs/work/LOOK180-e2e.patch` (not committed under e2e/ per waveC).
- NOT READY because: parity pairs and Radar/Terminal/Bulletin checks not run (no prototype serve or parity harness run here); pane not mounted yet. Not done (not my files): mount `<LeftoversPane findings admin why onRemoved />` in `Doctor.tsx`; parity run (no browser/prototype run in this session).
