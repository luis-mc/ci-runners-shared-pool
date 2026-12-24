# LOOK505 report
Status: code, tests and docs done; build + e2e gate and PR in progress.
- policy.go syncCap: applies on first sync after start and every capEvery, also at 100; darwin stays NotSupported.
- cap_windows.go Apply: reads the job rate back, Failed with the real value when it differs.
- Tests: agent/cap_sync_test.go (3), cpucap TestSetCapHundredLiftsAnOldCap. Existing policy/settings_survive tests unchanged and green.
- Docs: machines spec R5.64 text, change note LOOK505.
