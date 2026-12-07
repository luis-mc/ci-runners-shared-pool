# CRSP667: crsp CLI tables tell the truth and stay readable

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup (Node 24, GOTOOLCHAIN=go1.27.4, golangci-lint v2.15.0 built with go1.27.4, gitleaks, `git config core.hooksPath .githooks`, `git fetch --unshallow`).

Base: branch off `origin/CRSP624-integration` (RELEASE-110, merging soon; v0.1.65 is installed on the owner PC). Push the branch first, open a DRAFT PR into main, push after every step. Real-use evidence from the owner PC (05 Dec 14:00-14:12 UTC) is below; reproduce in tests with fakes (never call real GitHub). Change behaviour => update the feature spec + `docs_fold.py note`; UI words in `docs/design-system/next-version/content.md` + CHANGES line; rebuild generated docs with dev-standards pinned db9a623; `docs_check.py --strict` 0/0. e2e: change no e2e file; list in the final message every e2e assertion your change breaks (file:line, new expectation). Tests: go test -race on touched packages, vitest on touched packages, tsc, eslint, golangci-lint. Never --no-verify, never force-push, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, no docs/work file in the PR. Repo is public: no security detail.
Final message: READY or NOT READY, head sha, root cause found (with file:line), what changed, tests run, e2e change list.

Evidence (crsp 0.1.66 on the owner PC, 05 Dec 14:31 UTC):
1. `crsp runner list` cuts NAME, MACHINE, KIND and LABELS to about 8 characters ("gameroo…", "GameRoom…", "persiste…") even with COLUMNS=200 and when piped; four runners look identical. NAME must never be cut; take the width from the terminal, and do not cut when output is not a terminal.
2. `crsp runner list` has no STATE column: failed and offline runners look like idle ones. Add STATE (idle, busy, offline, failed) and a short reason column.
3. `crsp machine list` shows GameRoomPC MEM 95% (JSON memory_pct 95.4, memory_bytes 34028146688) and the console Overview tile shows "Memory 5 of 5 GiB" while no job runs and Windows reports 58% used. Find where memory_pct comes from and fix it so it reports the machine's real use; show the pool's share separately if that is what the 5 GiB is.
4. `crsp pool` and `crsp settings` with no verb (and `show`) print usage with exit 2. With no verb or `show`, print the current values.
5. `crsp doctor` takes 11 s and lists 21 per-registration offline rows before the cause; group findings by cause and put the root cause (machine engine not usable) first, with the per-runner rows folded under it as a count.
Add Go tests for each (table golden tests at 80 and 200 columns, piped and tty).
