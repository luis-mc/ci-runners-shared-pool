# CRSP776 rerun (Opus) — join RELEASE-131 and get the gate green

The first run (16:21 UTC) joined all 7 branches locally but could not push: the pre-push e2e gate failed 39 specs
(jobs-doctor, machines-panes, pool-jobs, pool-machines, ux-guards-selftest, ux-jobs-rows, ux-look, ux-queue-rows,
registry, images, runners). Its container is gone, so redo the join.

1. Toolchain: follow docs/work/agent-common.md on this notes branch (Node 24, go1.27.4, golangci-lint v2.15.0 first on PATH,
   `go tool task build`, Chromium for e2e).
2. `git checkout -B CRSP744-integration origin/CRSP744-integration`.
3. Merge in this order with `git merge --no-ff origin/<b>`: CRSP753-ui-sync, CRSP745-port-doctor, CRSP754-analytics-legacy,
   CRSP746-port-analytics, CRSP768-images-parity, CRSP769-audit-picker, CRSP770-pool-pages, then **CRSP767-screens-parity**
   (it carries 21 updated e2e specs; join it last this time).
   Conflict rules (same as run 1): generated docs take theirs and rebuild once at the end with the pinned
   `.dev-standards-tools/claude/plugins/docs/scripts/docs_index.py build`; Frame.tsx, layout.tsx, components.css keep
   CRSP753's synced side (keep CRSP745's PageHeader doc text); Suggestions.tsx takes CRSP754's; CHANGES.md/content.md keep
   every entry and renumber clashing C-numbers; MachinesPage.tsx, Runners.tsx, pool-jobs.spec.ts take CRSP770; registry routes
   and Registry.test.tsx keep CRSP768; doctor/FixIt.tsx and DoctorChecks.tsx from CRSP770; for CRSP767 conflicts, its spec
   files win unless they test UI a later branch replaced.
   Known fixes from run 1: live mark aria name is `live {at}. {text}` (Doctor.test.tsx, PageHeaderLine.test.tsx, Overview
   fixture needs `check`); remove unused `Navigate` import (crsp/routes.tsx) and `type ReactNode` (runners/Runners.tsx).
4. Checks: typecheck, eslint, vitest (console + ui), go build/vet, docs_check --strict.
5. Run the failing e2e files first, only those, and fix them. A spec that tests the old UI gets updated to the joined UI
   (the prototype on LOOK145-review-1207 is the truth for words and layout); a real product bug gets fixed in the code.
   Never skip, rename, quarantine or delete a spec. Never touch .gitleaksignore/.gitleaks.toml. Never --no-verify.
   TestStaleListCarriesTheRealGitHubError is flaky under load (passes alone): note it, do not change it.
6. Gate: `python3 scripts/delivery/branch_gate.py --base-ref origin/CRSP744-integration --no-publish` in the background.
7. Push `CRSP744-integration` as soon as the gate passes. Push before your session ends in any case of partial progress:
   if blocked, push the work to `CRSP776-join-wip` (if its hook blocks too, say so) so nothing is lost.
8. Report READY / NOT READY in your final message with the head sha and the list of spec fixes. No PR.
