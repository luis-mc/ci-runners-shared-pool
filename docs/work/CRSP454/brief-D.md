Release RELEASE-85 (task CRSP454), group D: console performance and the page budget, tasks CRSP440, CRSP442 and the 1 second page budget (owner decision D188), in that order. effort: medium. Repo luis-mc/ci-runners-shared-pool. Branch CRSP440-console-perf from origin/main.
FIRST: `git fetch origin CRSP383-work-notes && git show origin/CRSP383-work-notes:docs/work/agent-common.md` and follow its rules (setup, no attribution, gh api REST). Install gitleaks before your first push: curl -sSfL https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz, sha256 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb, binary into ~/bin on PATH. Install golangci-lint v2.15.0 with GOTOOLCHAIN=go1.27.4 before the first push; the hook's `G1 5 breaks` and `G4 5 breaks` lines are known output, the real failure is a line that says FAIL. Push in the foreground with a 10-minute timeout, and never end your turn while a push runs.
Background (read it): `git fetch origin CRSP438-performance-notes` and read docs/work/CRSP438/performance-audit.md and docs/work/CRSP438/brief-performance.md from that branch (`git show origin/CRSP438-performance-notes:<path>`). Never merge that branch and never copy docs/work files onto your branch.
Rules: every finding is a claim from reading controller 0.1.39; confirm it in the current code first, and if the code no longer matches, say so and do not invent a fix. Every fix has a test that fails before and passes after; no sleeps in tests; per-test timeout at most 10 s. Never touch .gitleaksignore, .gitleaks.toml, a hook, a guard or a known list; never --no-verify; never raise a budget number. A behaviour change updates its feature spec in the same branch with a change note (docs_fold.py note from a clone of https://github.com/luis-mc/dev-standards, claude/plugins/docs/scripts); then docs_check.py --strict green. New user-visible words go to docs/design-system/next-version content, with a CHANGES entry. UI changes use the shared @crsp/ui parts only (AGENTS.md checklist). Contract changes in packages/contract/openapi.yaml: regenerate the generated code. Open ONE draft PR to main (title starts with your task ids), never mark it ready, never merge. Write a report in the PR body: per task, what you confirmed, what you changed, tests, measured numbers, anything not done. Final answer: READY or NOT READY, PR number, head sha.

Your spec (from the release plan):

## 7. Group D: console performance and the spec

### CRSP440: one refetch per burst, cancelled when superseded

- `apps/controller-console/src/api/hooks.ts:22-37` (`useLoad`), `src/live/LiveProvider.tsx:40-44` (`useVersion`), `src/screens/jobs/api.ts:43-115`.
- Change in `useLoad` (so every screen gains it, including the runner screens named in finding 1: `Runners.tsx:146`, `HowCrspWorks.tsx:36`, `SetupSummary.tsx:138`, `useHelpData.ts:23`):
  - Coalesce: a version change while a request is in flight marks the data stale; one new request starts when the running one ends. A version change with no request in flight starts one after a short wait (suggested 150 ms trailing, at most one request per 500 ms per hook) so a burst of events is one request.
  - Abort: pass an `AbortSignal` to the fetch; abort on unmount and when the inputs (filters, page) change.
  - The R6.12 line "a live event is on screen within 2 seconds" must still hold: the wait is far below it. State the measured worst case.
- Jobs screen: list, groups and stats do not all need every event. The list refetches on job events; groups and stats refetch at most every 5 s while events flow.
- Where the event already carries the new state of one row (job started, finished), update that row in place and skip the list request if the row is on screen; do this only if the event payload is enough (read `internal/events` payloads first); otherwise leave it and say so.
- Tests (Vitest with fake timers): 100 version bumps in 1 s give at most 3 requests per hook; unmount aborts; filter change aborts and restarts; last result wins.
- Spec: web-console R5.150 ("reload the lists as they happen"): add "bursts are merged into one reload". Change note.

### CRSP442: room in the first JavaScript

- `apps/controller-console/perf-budgets.json:3` (307,200 B), `vite.config.ts:62-66`. Today 301,352 B gzipped, one bundle by R6.14.
- R6.14 chose a single bundle on purpose. Read why in the spec before splitting. Two acceptable ways; pick by what R6.14 allows and report the choice:
  1. Keep one bundle and remove weight: find the largest modules with a bundle report (`vite build` with a visualizer run locally, not committed), drop duplicates and unused code, replace heavy dependencies used once.
  2. If R6.14 allows lazy screens: load Analytics, Insights and Settings on demand, each as one chunk, with the shared Suspense fallback from `@crsp/ui`. This needs an R6.14 change in the spec and its change note.
- Target: first JavaScript at or under 270,000 B gzipped (10% under budget). The budget number in `perf-budgets.json` is not raised. If way 1 cannot reach the target, report the number reached and propose way 2 for the owner; do not change R6.14 without the owner.
- Tests: `bundle-size.test.ts` green; state the new number in the report.

### Page budget: 1 second (D188)

- `docs/features/web-console/spec.md` R6.12 today: first screen usable in 2 s, first JavaScript at most 300 KB gzipped, a live event on screen within 2 s.
- New text: a console page is usable within 1 second on the local network, for the first screen and for each later page; the JavaScript budget and the 2 second live-event line stay.
- Change note with `docs_fold.py note --doc features/web-console --task CRSP454 --change minor`. Never edit the version table by hand.
- Find every test or check that holds the 2 second page number (`grep -rn "2000\|2 s\|2s" e2e apps/controller-console scripts | grep -i "budget\|usable\|load"`), change it to 1 second, run it, and report the measured times per screen. A screen that misses 1 second is reported with its number, not hidden: after CRSP439 to CRSP441 it should pass; if one still misses, that is a new task, and the check for that screen is listed in the report, not weakened silently.


Checks before READY: console vitest, bundle-size.test.ts, the e2e jobs, runners and setup specs (`go tool task build` first). Another agent (group C) owns apps/controller; you own apps/controller-console, perf-budgets.json (never raise it) and docs/features/web-console/spec.md.