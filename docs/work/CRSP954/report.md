# CRSP954 and CRSP955: checks page

Branch `CRSP954-checks-fixes`, head `82dc78eecc9a4c545fd727c369e8ba03b66c3e00`, draft PR #1198. Status: READY.

## Causes
- CRSP954: `ChecksPage.tsx` multiplied seconds by 1000.
- CRSP955: rules read for the head branch; rulesets never read.

## Done
- Fix, tests, feature specs (github-integration, web-console), change notes, next-version words.

## Checks run
- `branch_gate.py --base-ref origin/main --no-publish`: PASS (smoke: e2e and lint-web skipped, CI runs them).
- `playwright test ux-routes -g checks`: 5 of 5, with the machine's Chromium (`/opt/pw-browsers/chromium`, not the pinned build).
- `docs_check.py` (dev-standards f477689): 0 errors, 0 warnings.

## Not verified
- No run against real GitHub: base-branch rules and the ruleset read use fakes.
- The page was not looked at with real data, nor with four failed checks in a browser.
- A cancelled, never-started check with no job stored by crsp keeps GitHub's times.
- "Never started" means: cancelled, no runner, no machine, no steps.
- The header still says "ready to merge" when no check failed, even with checks waiting (unchanged).
