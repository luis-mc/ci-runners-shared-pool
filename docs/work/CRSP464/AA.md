# CRSP449: console sessions have a lifetime (AA)

Branch `CRSP449-integration`, base `origin/main`, draft pull request. Read `AGENTS.md`, `common.md`, `docs/features/` for sign-in and sessions (web console, auth), and the design-system checklist. Public repository: **no security detail in the branch, commits, comments or the pull request body**; describe the change as session length and sign-in behaviour only, and put no audit text or attack description anywhere. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Planted fake secrets in tests are built at run time. Cloud sandboxes cannot push e2e spec files: put each in the pull request body.

## What the owner decided

On 02 Dec the owner reopened the earlier decision D39 (sessions never expire): console sessions get a lifetime. Add the decision to the feature's `decisions.json` (the owner decided, with the option offered: no lifetime, idle timeout only, idle plus maximum).

## Build

1. Sessions end after an idle time (default 12 hours without a request) and after a maximum age (default 7 days from sign-in), whichever comes first. Both are settings the owner can change in the console (Settings, the sign-in area), with the limits: idle 15 minutes to 30 days, maximum 1 hour to 90 days, and a "never" is not offered. Defaults and ranges are named constants with tests.
2. Enforcement is on the server for every authenticated request, the live-update stream and the tray channel sessions that use the same session store; an expired session answers as signed out and the console shows the sign-in page with one plain sentence ("You were signed out after N hours without use" or "Your sign-in reached its maximum age"). A signed-in page in another tab goes to sign-in on the next request or live-update drop. A job, runner or service never depends on a console session.
3. The idle clock moves on user activity, not on the background polling of the page: polling and live updates must not keep an idle session alive. State how you tell them apart in the pull request body.
4. Sign-out everywhere: a button in Settings that ends every session of the owner except the current one, with a count of how many ended.
5. Existing sessions get the maximum age counted from their creation (or from the update, if creation is unknown) so nobody stays signed in forever after the release; say so in the release note text. Words only in `docs/design-system/next-version/content.md` first, with a `CHANGES` entry; contract change: update the OpenAPI file and regenerate.
6. Docs: the web console and auth feature specs, change notes via `docs_fold.py note`, `docs_check.py` green. DOM layout at 360, 393 and 1300 px for the Settings area touched.

## Acceptance

Tests with a fake clock: idle expiry, maximum age, activity extends idle but not maximum, polling does not extend, settings range checks, sign-out everywhere count, expired tray session. e2e spec in the pull request body: set a 15 minute idle time, advance, see the sign-in page and the sentence. Report in the pull request body: confirmed, changed files, tests with results, shared parts by name, checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
