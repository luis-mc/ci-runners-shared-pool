# CRSP506: turning a repository on scans it and guides setup (with CRSP505 and CRSP502)

Base `origin/main`. Branch `CRSP506-repo-turn-on-guide`. Draft PR base `main`. Follow `common.md`. Public repo: no security detail anywhere (pushed branches, PR body, commits).

## Why (owner)
The pool is not running CI yet. Example: luis-mc/moobable is turned on in the pool and has four crsp runners (label `crsp-home`), but its variable `CI_RUNS_ON` still says `["self-hosted","linux","pool-main"]` (the old pool), so its CI queues forever. The owner: the console must do this, so setup is easy and intuitive. When a repository is turned on, the console must scan the repo, work out the runners it needs, compare them with what crsp already has set up and healthy, and guide the user to set up whatever is missing or wrong. Follow the Core UX rules (CORE-1 to CORE-7) and the AGENTS.md design checklist.

## What exists
`crsp repo needs <owner/name>` (CRSP498, requirement R5.66 in `docs/features/cli/spec.md`, code under `apps/controller/internal/cli/cmd_repo_needs*.go`, `apps/controller/cmd/crsp/needs_pool*`, and the controller API behind it): reads a repository's workflow files and prints what its jobs need and whether the pool serves each need (ready, needs a runner, needs a fix, not served). Read it first and reuse its API; do not write a second scanner.

## Build
1. Turn-on flow (console, Setup > Pool setup, `apps/controller-console/src/screens/repositories/`, the `TurnOnPool` wizard): after the user ticks repositories and presses Turn on, show a Check step per repository using the scan answer. Each need is a row: Ready, Fixable, Missing a runner, or Not served, with its words from `content.md`. A need the scan cannot read says "can't tell" and why; never guess.
2. Fixable rows (CRSP505): variables and `runs-on` values that name a label no runner has (stale `CI_RUNS_ON`, `RUNNER_*` style variables). Offer one button per row that sets the repository variable to the crsp labels the pool really has for that need (from the runner list), then reruns that repository's queued or pending runs. The server does the GitHub calls (the GitHub App); if the App lacks the permission to edit repository variables, show a plain Needs-you row that says exactly what to grant and where (the console links to the setting), and do nothing else.
3. Missing rows: guide the user to add the runner (OS, architecture, size) with the existing Add runners wizard prefilled (see DEP17, prefilled Add runners start in `docs/features/dependency-setup/spec.md`), then come back to the Check step and show it Ready.
4. "What now" screen (CRSP502): add a link to the repository's GitHub Actions page (and to the repo's latest run when known), built by the controller (an API field with the URL; the page passes data only). Public repos are not served by the pool; say so in plain words where the repo list shows them.
5. Wizard rules: all ten states (first run, running, paused, stopped, failed, done, done after reload and the rest `scripts/design/wizard-behaviour.test.ts` names); later steps cannot be pressed; Stop and busy from the shared wizard part; each button that starts work is disabled and says so while it runs.

## Done when
- Go tests for the new controller API pieces (scan answer to rows, variable set, rerun) with a fake GitHub (`apps/controller/internal/github/fake`); unit tests for the console steps; `wizard-behaviour.test.ts` green; no-app-CSS scan green; DOM layout at 360, 393 and 1300 px.
- Specs updated: `docs/features/web-console/spec.md`, the repositories/pool-setup spec, `cli` spec if the API changes; change notes with `docs_fold.py note`; new words in `docs/design-system/next-version/content.md` and `CHANGES.md` (end of file). `docs_check.py --strict` clean.
- e2e: cloud sandboxes cannot push e2e spec files. Put the e2e spec you would add (turn on a repo with a stale variable: Check shows Fixable, press fix, row turns Ready) in the PR body as a patch block and say so; the orchestrator adds it.
- Run locally only cheap things (unit tests, typecheck, lint, prettier). Report: confirmed, changed files, tests with results, shared parts used, AGENTS.md design checklist with rule IDs, not done. Final answer READY or NOT READY, PR number, head sha.
