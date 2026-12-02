# CRSP513: App setup sign-in guide and honest webhook wording (S)

Task CRSP513. Branch `CRSP513-integration`, base `origin/main`. Open a draft pull request from it; the orchestrator marks it ready. Read `AGENTS.md`, the design-system checklist and `docs/design-system/` (CORE-1 to CORE-7; name the IDs you checked). Public repository: no security detail in branch, commits or pull request body. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each new spec in the pull request body and say so. Run only cheap checks locally (typecheck, vitest of touched files, `go test` of touched packages); full e2e runs in branch CI.

## What the owner saw (0.1.49, Setup, GitHub App pane)

1. The tile says "webhooks delivering" while the App has no webhook; the controller learns about jobs by polling about every 15 s (`apps/controller-console/src/screens/repositories/Repositories.tsx`, pane "GitHub App" near line 174 and the delivery rows near line 884; the contract field is `WebhookHealth`, github-integration R5.50). The tick is wrong.
2. A user who is not signed in to GitHub, or signed in as the wrong account, gets no guidance at App setup. The step fails late.

## Build

A. Tile and status: derive the words from real state. With no webhook configured, say plainly: "Jobs are found by checking GitHub every 15 seconds. No webhook is set up, and none is needed." No green tick for delivery that does not exist. When a webhook does exist, keep the delivery rows. Words only in `docs/design-system/next-version/content.md` (add them there first, with a `CHANGES` entry).
B. Sign-in guide at the start of App setup (shared wizard part, no hand-made parts): one step "Sign in to GitHub" that says which account must be signed in (the owner or organisation the App will belong to), shows the account the browser is signed in as when the controller can know it, and a "Check again" button that re-reads state in place and keeps the user's choices. Later steps stay locked until the check passes. The button that starts work is disabled and says so while it runs.
C. A failed check says what to do next in one sentence and offers the same Check again button (CORE-3, CORE-5). Never a blank cell, never a raw error.
D. Docs: update `docs/features/web-console/spec.md` and `github-integration`; add change notes (`docs_fold.py note`); `docs_check.py` green. DOM layout at 360, 393 and 1300 px for every screen touched.

## Acceptance

Tests: tile with no webhook shows the polling sentence and no delivery tick; sign-in step locks later steps, unlocks after a passing recheck, keeps choices after a failed one. e2e spec (in the pull request body): open App setup signed out, see the guide, sign in, press Check again, reach the next step.

Report in the pull request body: confirmed, changed files, tests with results, shared parts used by name, the checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
