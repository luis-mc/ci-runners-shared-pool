# CRSP748 brief: fix the 26 full-suite e2e failures of RELEASE-129

Branch `CRSP748-r129-e2e-fix`, task CRSP748. Fix forward for RELEASE-129 (CRSP724-integration).

## What happened
CRSP742 finished RELEASE-129 and ran only the slices it touched. The orchestrator applied its `docs/work/CRSP742/specs.patch` (on branch `origin/CRSP742-r129-finish`) and ran the whole e2e suite on Windows: 3961 passed, 26 failed, 1 skipped. Failures with their errors: `git show origin/CRSP590-work-notes:docs/work/CRSP748/local-e2e-failures.md`.

Groups:
- runners-images-doctor.spec.ts (runners with rows/empty/failed at 360/393/1300; Select all N and Clear UX-12): expects h1 "Setup"; today's Runners page h1 differs.
- runners-table-layout.spec.ts (360/393/1300/1850): expects table "Runners on GameRoomPC"; today's runners page has another table.
- repository-job-database.spec.ts (2 tests): checkbox "A database for each job" not found.
- pool-setup-row-links.spec.ts: a Pool setup row cannot be focused.
- ux-queue-rows.spec.ts (1300/393/360).
- ux-caret.spec.ts (Machines search caret; reduced motion).
- ux-keyboard.spec.ts: keyboard walk /pool/shared/registry/:id.
- the term-help test: the term opens its answer by press and by keyboard, Escape closes it.

## Work
1. `git fetch origin CRSP742-r129-finish CRSP590-work-notes`; `git checkout -b CRSP748-r129-e2e-fix origin/CRSP742-r129-finish`; `git apply docs/work/CRSP742/specs.patch` (do not commit the spec files).
2. Build the binary (console build, `node scripts/ci/embed-web.mjs`, `CGO_ENABLED=0 go build -trimpath -o bin/crsp ./apps/controller/cmd/crsp`) and run each failing spec file. For each failure decide: the spec checks an old page or name that RELEASE-129 replaced on purpose (D368: today's pages) -> update the spec to today's page, keeping what it proves (never weaken; say which prototype/page detail it now checks); or the product lost a behaviour the spec rightly checks (focusable rows, caret, keyboard walk, term help, a saved rule) -> fix the product.
3. Run every failing spec file again plus the slices CRSP742 ran (keyboard, design-layout, jobs-doctor, ux-run-page, ux-runners-table, repositories-panes, machines-panes) until green.
4. Write the new combined patch: `git diff -- e2e > docs/work/CRSP748/specs.patch` (it includes CRSP742's patch plus your fixes). Commit product code, unit tests, docs and the patch; never commit spec files.
5. Open a DRAFT PR to `CRSP724-integration`.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup; docs pin is db9a623 from .github/workflows/dev-standards.yml). Push the report `docs/work/CRSP748/report.md` within 10 minutes, then after every step. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never skip, quarantine or rename specs, no AI attribution. This can take a few hours: never stop for size. Final message first line READY or NOT READY, then head sha, PR number, each failure and what fixed it.
