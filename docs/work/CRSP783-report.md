# CRSP783 report: build RELEASE-134 (CRSP764)

Work branch CRSP783-join-r134 from CRSP764-integration (08c4da436).
Plan: carry own commits of 763, 760, 761, 762, 772, 773 in order; regenerate generated files; run checks and the e2e gate.

## Steps
- [x] toolchain set up (Node 24, go1.27.4, golangci-lint v2.15.0, gitleaks 8.30.1, dev-standards)
- [x] CRSP763 carried (19 commits; includes the CRSP760 and CRSP761 own commits, which came into 763 through its merge). Conflicts: Failures.tsx (kept CRSP780 primary in the action bar, added the re-run pane), doctor spec (kept CRSP780 Passing line, added the leftovers text).
- [x] CRSP760, CRSP761: all own commits already carried via 763 (git cherry shows no own commit left).
- [x] CRSP762 carried (4 commits). Generated docs/index.html and docs/features/index.md taken from main, regenerate below.
- [x] CRSP772 carried (19 commits; the generated review-visuals commit was skipped as empty, regenerate below). Next-version CHANGES.md and content.md kept both sides.
- [x] CRSP773 carried (3 commits), no conflicts.
- [ ] regenerate docs and codegen, checks, e2e gate, push
- [x] regenerated review visuals; codegen:check no drift; docs_check 0/0; go build and go test (analytics, doctor, api) pass.
- [x] join fixes: RunnerActionBar drew two primary buttons in one bar (action-bar scan, UX-71), now one Button with state-driven words; deep-link.spec used an old-address regex flagged by oldPaths.test, now asserts the pathname (same strictness).
- [x] vitest console and scripts/design pass after fixes. Next: go tool task build, e2e gate, remove docs/work, push.
