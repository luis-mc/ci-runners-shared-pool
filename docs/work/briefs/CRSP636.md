# CRSP636: fix RELEASE-107 red CI (fix forward)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (toolchain, push first, guardrails warn only, never end with unpushed work).

Work ON branch `CRSP605-integration` (ready PR #779, head 0ff11959). Do NOT open a new PR; push fixes to that branch. Report in docs/work/CRSP636-report.md on that branch is NOT allowed (it goes to main); keep your report as the final message only.

CI on 0ff11959 failed:
1. dev-standards "Docs check (strict)": `G1 docs/architecture/decisions.md: generated file is stale: run docs_index.py build`. Rebuild generated docs with the pinned luismc-docs version (see .github/workflows/dev-standards.yml for the pin) and commit.
2. CI run 47449187722: all 4 e2e shards ("Playwright (gating specs)"). ~40 spec files fail; biggest: ux-routes.spec.ts:106/116/125/83/133/143 (h1 visible / count, "Nothing has changed" bar, measureEverywhere == []), native-scrollbars.spec.ts:29, ux-action-bar.spec.ts:46, a11y.spec.ts:57, design-layout.spec.ts:281/514/431/581, offline-internet.spec.ts:18, ux-keyboard.spec.ts:69, help.spec.ts:123-129 (Help h1 + "Help sections" nav), Settings h1 (:81), Audit log table (:36), "Linked trays" heading, "Queue order", "Recover" button.
   Get the exact list: `gh run view 47449187722 --log-failed` (or the run's Playwright artifacts).
   The branch replaced Settings, Audit log and Help with the ported prototype pages (CRSP618/625 etc.). Find the ROOT cause first (likely one shared break: a route not rendering, h1 missing, or a shared part); fix the code so the new pages satisfy the existing rules. Only where a spec asserts the OLD page's detail that the approved prototype removed may you update the assertion, and each changed assertion must name the prototype detail it now checks (never weaken: no skip, no deleting a rule check, no known-list growth, no ux-fixme growth). Never rename/move spec files.
3. Run the failing specs locally (pnpm e2e for those files) until green, push, then trigger branch CI is automatic on push.

Rules: repo PUBLIC; never touch .gitleaksignore/.gitleaks.toml; never --no-verify; never DELIVERY_FREEZE_OVERRIDE. Final message: READY or NOT READY, head sha, root cause, files changed, specs run.
