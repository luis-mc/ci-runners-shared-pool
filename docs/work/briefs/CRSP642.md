# CRSP642: pool runner HOME must match the runner user's home (rustup refuses)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Branch `CRSP642-runner-home` off origin/main, push first, DRAFT PR into main, report in the PR body (not docs/work on the branch).

Bug (CRSP633 log T-33, first real job of luis-mc/lan-link on the pool, Linux persistent pool runner gameroompc-pool-1-r<repoId>):
```
error: $HOME differs from euid-obtained home directory: you may be using sudo
error: $HOME directory: /deps/gameroompc-pool-1-r1450139252/home
error: euid-obtained home directory: /home/runner
```
rustup (and other tools that compare $HOME with getpwuid) refuse to run. crsp's persistent pool (apps/controller/internal/backend/container/persistent*.go, the runner start script/entrypoint under images/ or the backend) sets HOME to a per-runner dir under /deps while the passwd entry of the runner user says /home/runner.

Fix so both agree for every runner, keeping per-runner isolation: e.g. give each runner container a passwd home equal to its HOME (usermod/`-e HOME` + bind or symlink /home/runner -> per-runner home, or set HOME=/home/runner and mount the per-runner dir there). Pick the smallest change that keeps caches (/deps layers) shared and per-runner state separate; explain the choice. Check Windows/other backends do not have the same split.

Tests: unit test on the generated container args/entrypoint asserting HOME == passwd home; if an integration test with Docker exists for the persistent pool, extend it to run `sh -c 'test "$HOME" = "$(getent passwd $(id -u) | cut -d: -f6)"'`. Spec: add a requirement + change note in the runner feature spec (docs_fold.py note). Never weaken a test. Repo PUBLIC; never touch .gitleaksignore/.gitleaks.toml; never --no-verify.
Final message: READY or NOT READY, head sha, PR number, cause, fix, tests.
