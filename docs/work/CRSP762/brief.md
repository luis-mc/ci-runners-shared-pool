# CRSP762: /settings/console reloads by itself (RELEASE-134, owner D413 "Investigate")

Base `origin/main`. Branch `CRSP762-console-reload`, draft PR to main.

Seen: e2e test choice-align failed because /settings/console reloaded mid-test; the test was made to tolerate a reload, the cause is unknown. A page that reloads under the user loses their input.

1. Find the cause. Leads: the stale-bundle reload (`RELOAD_KEY` / 'crsp-stale-reload' in the web/console app), a settings save that changes the look or frame and remounts, a live-store event, or a service-worker/version check. Reproduce with a test that watches for a navigation/reload on /settings/console while choosing an option.
2. Fix the cause (no reload unless the app version really changed), and make the e2e test strict again: it fails if the page reloads.
3. Report the cause in one paragraph.

## Rules
- Toolchain: Node 24, pnpm; Go with GOTOOLCHAIN=go1.27.4; golangci-lint as in CI.
- First: create the branch, push it, open the draft PR, then work. Write your report in docs/work/<TASK>/report.md on your branch, keep it current, push after every step.
- Test only what you touch (go test -race on touched packages, vitest on touched files, typecheck, lint). Run `python3 scripts/delivery/branch_gate.py --base-ref <your base>` before READY.
- Contract first: change `packages/contract/openapi.yaml`, regenerate Go and TS types with the repo scripts, never hand-edit generated files.
- Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml; fake secrets built at run time. No AI attribution, no Co-Authored-By.
- Feature spec + change note (docs_fold.py note) in the same branch for behaviour changes; docs_check before READY.
- Final message first line READY or NOT READY, then what changed, tests run, and anything left.
