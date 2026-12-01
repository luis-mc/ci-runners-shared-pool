# CRSP503: site features table uses the console's word

Base `origin/main`. Branch `CRSP503-site-wording`. Draft PR base `main`. Follow `common.md`. Public repo.

`apps/web/src/site/features.ts` around line 441 still says "Gate maximum wait". The console now calls it "Longest wait for a slot" (see `apps/controller-console/src/screens/budgetWords.ts` and `docs/design-system/next-version/content.md`). Rename it in the site table and anywhere else the marketing site or its tests use the old name (search `Gate maximum wait` across `apps/web`, `docs/`, `e2e/`; leave history in released change notes alone). Keep the site JavaScript budget and its tests green. Done when: unit tests for `apps/web` green, typecheck, lint, prettier; change note if the site feature spec has one; report as in `common.md`. Final answer READY or NOT READY, PR number, head sha.
