# CRSP608 report (Doctor fix engine, RELEASE-107)

Built: internal/doctor/fixes (allowlist of 9 ids, decorator, runner, re-check, pool-wide leftovers), assign.capacity check, three routes (stubs removed), audit sentences, wiring, spec R5.67 + change note.
Tests: go test -race on doctor/..., api, audit, cmd/crsp green; golangci-lint 0 issues; docs_check --strict 0/0.
