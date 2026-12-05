# CRSP671 (continue): finish the pool database for native runners

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (Node 24, GOTOOLCHAIN=go1.27.4, golangci-lint v2.15.0, gitleaks, `git config core.hooksPath .githooks`, `git fetch --unshallow`). Continue on the EXISTING branch `CRSP671-pool-db` (draft PR #808): `git fetch origin CRSP671-pool-db && git checkout -B CRSP671-pool-db origin/CRSP671-pool-db`, rebase nothing, push after every step, keep the PR body current (write it to a file and use `gh pr edit 808 --body-file <file>`). Repo PUBLIC: no security detail. Never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never force-push. Final message: READY or NOT READY, head sha, PR, what was built, tests.

Read the original brief `docs/work/briefs/CRSP671.md` on the notes branch and PR #808's "NOT built" list. Owner decision D233 (05 Dec): profile service now (no engine socket for jobs); a throwaway VM per job is later work, not this task. Finish:

1. Native/Windows runners: the job-started / job-completed hooks call `jobdb` start/stop through the agent link; the controller delivers the repository's database rule to the agent; Sweep at start. Unit tests with fakes (no real engine: the CRSP668 guard fails any test that runs docker/wsl).
2. CLI flag for the rule (`crsp repo ... --database ...` per the existing CLI style) with a test.
3. An e2e spec for the console part (the rule's CheckRow on the repository page saves and says Saved; failure puts it back) using the e2e mock fixtures; it must pass `pnpm exec playwright test <spec>` in your sandbox if a browser is available, else say so (the orchestrator runs the local gate).
4. Spec + change note updated (docs_fold note), `docs_check --strict` 0/0.
