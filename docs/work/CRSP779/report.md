# CRSP779 report: RELEASE-131 CI green

Branch `CRSP779-r131-ci-fix` from `origin/CRSP744-integration` @ 0a7fc590.

## Status
- [x] 1 codegen drift: `go tool task codegen` regenerated models.go (RunNumber, AnalyticsSuggestionState); hash da95a662 = CI regenerated
- [x] 2 docs check T2 x4: cli, dependency-setup, github-integration verified (last_verified 12-08); runners R5.182 (CRSP426 entry) + R5.35 updated, note. Agent first rewrote the wrong R5.182 (spec has two, CRSP403 and CRSP426); fixed in 59af2c7c
- [ ] 3 e2e failures
- [ ] gate (--no-publish)
- [ ] push to CRSP744-integration

## Log
- Branch created; tools installing.
- e2e: audit log spec expects the table (CRSP769); update-window spec measures the phone time-sheet button (LOOK219); pool-setup spec sets the CRSP723 one-time reload as done (mock says 1.4.0, build stamped edge-*, first route change reloaded and raced Back; 10/10 pass).
- Doctor: Run checks again is the action bar primary when no Fix all (was a default pane button, no primary on /doctor data). Doctor spec + note.
