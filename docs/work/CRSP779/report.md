# CRSP779 report: RELEASE-131 CI green

Branch `CRSP779-r131-ci-fix` from `origin/CRSP744-integration` @ 0a7fc590.

## Status
- [x] 1 codegen drift: `go tool task codegen` regenerated models.go (RunNumber, AnalyticsSuggestionState); hash da95a662 = CI regenerated
- [x] 2 docs check T2 x4: cli, dependency-setup, github-integration verified (last_verified 12-08); runners R5.182 (CRSP426 entry) + R5.35 updated, note. Agent first rewrote the wrong R5.182 (spec has two, CRSP403 and CRSP426); fixed in 59af2c7c
- [x] 3 e2e failures (all listed specs fixed; none skipped, renamed, moved or deleted)
- [x] gate (--no-publish) on 680e2d3f: PASS, every step; e2e full suite 782 passed, 1 skipped (pre-existing skip)
- [ ] push to CRSP744-integration

## Log
- Branch created; tools installing.
- e2e: audit log spec expects the table (CRSP769); update-window spec measures the phone time-sheet button (LOOK219); pool-setup spec sets the CRSP723 one-time reload as done (mock says 1.4.0, build stamped edge-*, first route change reloaded and raced Back; 10/10 pass).
- Doctor: Run checks again is the action bar primary when no Fix all (was a default pane button, no primary on /doctor data). Doctor spec + note.
- ux-routes primary: /analytics* data had only a note's Hide x as "action" (guard now skips `.ds-message__dismiss`, component 230); /analytics/compare data had no compare mock in openRoute (was could-not-load, Try again) -> `compareRead` shared from analytics-fixtures; suggestion page Apply -> primary; Run failures "Open the latest failed run" -> primary.
- ux-routes /runs,/jobs navScroll+tabEdges: D430 (CRSP753) compact view tab declares an invisible ::after hit box reaching past the 33 px "List" tab; guards now leave declared hit boxes out (as `touch` does, D396). Choice taken (owner away): guard follows the owner decision rather than dropping the hit box.
- ux-routes /analytics/elsewhere wordBroken at 393: Details + Move to the pool squeezed the Job cell to 33 px; action moved to line 2.
- help.spec 360: not reproducible locally (20/20 pass, no transient overflow seen); spec now measures after fonts.ready + 2 frames, like the screen checks. Root cause in CI unconfirmed.
- Push of e2e spec commits needs a gate result: gate run next.
- Pushed 680e2d3f to CRSP779-r131-ci-fix. Report then removed from the tree (docs/work never reaches main); it stays in branch history at the commit before the removal.
