# IMG8 report
Branch IMG8-auto-layers, PR #741 into CRSP591-integration.
All steps done: default automatic + one-time migration with system audit row + 'Ask first' label; no idle gate, union per machine (AutoAddLayers); files route unchanged (immediate); Automatic row has no button (Building image / Switching when idle / On), Retry only after failed check; Settings text; specs R5.32, R5.22a, R5.122, change note IMG8, content.md + CHANGES.
Tests: go test repos settings needs poollayers api cmd/crsp; vitest settings + repositories (412 pass).
