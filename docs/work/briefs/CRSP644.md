# CRSP644: RELEASE-107 last red (fix forward on CRSP605-integration, PR #779)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Work directly on branch `CRSP605-integration` (no new branch, no new PR; it is ready PR #779). Push after each fix. Never force-push.

Head bd4bbda3 is red on exactly these (everything else green):
1. e2e `e2e/tests/design-layout.spec.ts:288` "layout: settings themes": `settings themes at 393 px [choice-row]: the short choice list "Mode" wraps although its answers fit in one row (309 of 309 px)`. Fix the layout so the Mode choice list stays on one row at 393 px (shared UI part, no app CSS, no known-list entry).
2. e2e `e2e/tests/web-console/ux-text-size.spec.ts:39` "layout at text size 80%: /settings/appearance (bulletin-default)": `[left-edge]: div.ds-action-bar__side starts 258 px from the column in div.ds-action-bar` (360 px) and 291 px (393 px). Fix the action bar on that page so its side part keeps the column edge.
3. dev-standards Docs check (strict): `WARNING T2 docs/features/web-console/spec.md: code changed 2026-12-05 after the doc was last touched or verified (2026-12-04)`. Update the spec for the CRSP636 changes (setting page keeps heading while loading, pane columns stack a section gap apart) via a change note (docs_fold.py note --doc features/web-console --task CRSP644 ...) and set last_verified as docs_check expects; then docs_index.py build; docs_check --strict 0/0.

Run the two failing specs locally (Playwright, per agent-common) plus `pnpm --filter controller-console test` and `scripts/design` checks before push. Never weaken a test, never add to ux-fixme.ts or *.known.json, never rename specs. Repo PUBLIC; never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution.
Final message: READY or NOT READY, head sha, what changed, tests.
