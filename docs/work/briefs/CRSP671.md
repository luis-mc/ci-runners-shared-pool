# CRSP671: pool database for repos that used the old pool's db.env (CRSP651 then CRSP652)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (Node 24, GOTOOLCHAIN=go1.27.4, golangci-lint v2.15.0 built with go1.27.4, gitleaks, `git config core.hooksPath .githooks`, `git fetch --unshallow`). Branch off origin/main, push first, open a DRAFT PR into main, keep the report in the PR body. Repo is PUBLIC: no security detail beyond what the code needs. Never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never DELIVERY_FREEZE_OVERRIDE. Behaviour change: update the feature spec + docs_fold note in the same branch; docs_check --strict 0/0. The cloud sandbox cannot pass the e2e pre-push gate (Chromium download blocked): if you change an e2e spec, run it with a local config using executablePath /opt/pw-browsers/chromium, then push the spec in its own last commit; if the push is refused, push everything else and give the spec diff in full in your final message. Final message: READY or NOT READY, head sha, PR number, what was built, tests run.

Branch `CRSP671-pool-db`. Two tasks in order, one commit set each (commit subjects start with the task ID).

Context (owner decision D225, from first real pool runs, notes docs/work/turn-on-test/log.md T-34): lan-link and comics-organizer (likely home-automation) CI expect the old pool convention: the host gave a database and wrote $HOME/db.env (pool-db-env). crsp's profiles start no services and the turn-on Review never warned. GitHub, runs-on and avrea all have the workflow declare the database (services: block, Linux + Docker only).

1. **CRSP651** services: on Linux pool runners + Switch PR rewrite.
   - crsp Linux runners must run standard `services:` containers (the runner must reach a container engine for service containers). Find how the persistent pool runner container is started (apps/controller/internal/backend/...) and make services: work; add a test.
   - The Switch PR crsp opens on a repo (search "Switch" PR builder in apps/controller) rewrites a job's use of the old db.env convention into a services: block with the same database and env names, once per repo; the Review step lists it as a change. Unit tests with workflow fixtures (before/after YAML).
   - The turn-on Review warns when a repo's jobs expect a database service that is not declared.
2. **CRSP652** per-job database sidecar for jobs that cannot move (Windows runners; repos that keep db.env).
   - Opt-in per repository (a repository rule), off by default. When on, crsp starts a database for each job on that repo, writes $HOME/db.env with the same keys as the old pool, and removes the database when the job ends (also on cancel/crash: cleanup on next start). One database per job, never shared.
   - Console: the rule on the repository page Rules fold, words in content.md. Unit tests for start/write/cleanup with a fake engine (never the host engine).
Update docs/features/<pool or runners feature>/spec.md for both.
