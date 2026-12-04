# CRSP612 + CRSP613 report

Status: code, tests and docs written; Go race tests were still running at this push.

- CRSP612: Doctor fix engine runs its backend with a "covered" context (audit.WithCovered); the machine audit adapter and runner audit adapter skip their own row. One row per fix.
- CRSP613: new live event audit.added (openapi + TS codegen), store hook after commit, wiring publishes the row; Audit log page follows the event, 5 s refresh removed.
- Tests: vitest AuditLog + live (pass), console typecheck and lint (clean), docs_check --strict (0/0). Go: store, fixes, cmd/crsp tests added.
