# RELEASE-100 cloud agent: common setup and rules

- Read AGENTS.md, CLAUDE.md, .claude/rules/*.md, docs/README.md first.
- Setup (~3 min): Node 24 from https://nodejs.org/dist/latest-v24.x/ (linux-x64 tar.xz) into /tmp/node24, its bin first on PATH, `corepack enable --install-directory /tmp/node24/bin`; `export GOTOOLCHAIN=go1.27.4`; `git config core.hooksPath .githooks`; `pnpm install --frozen-lockfile`; gitleaks 8.30.1 linux_x64 into ~/bin (sha256 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb), ~/bin first on PATH; `GOTOOLCHAIN=go1.27.4 GOBIN=$HOME/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`; docs scripts: `git clone -q https://github.com/luis-mc/dev-standards /tmp/ds && git -C /tmp/ds checkout -q db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7`; `D=/tmp/ds/claude/plugins/docs/scripts`.
- Branch: `git fetch origin CRSP590-integration CRSP590-work-notes`; `git checkout -b <branch> origin/CRSP590-integration`. Owner notes: `git show origin/CRSP590-work-notes:docs/work/<file>`.
- Report first at docs/work/<task>-report.md; commit and push after every step; keep it current. In your LAST commit `git rm` your docs/work files (copy the report into the PR body): docs/work never reaches the merge.
- Docs: update the feature spec; add a change note `python $D/docs_fold.py note --doc features/<feature> --task <TASK> --change minor --text "..."`; `python $D/docs_index.py build`; `python $D/docs_check.py --strict` must give 0 errors 0 warnings; if docs/design-system/next-version changed also run `python $D/design_system.py visuals next-version --apply`. Never hand-edit generated files.
- Last step before EVERY push (after your final note or decision): `python $D/docs_index.py build` then `python $D/docs_check.py --strict`; commit any generated file it changed. The pre-push hook refuses a push whose generated docs are stale (CRSP699).
- UI work: follow docs/design-system (highest v folder, v4) and the AGENTS.md design-system checklist (fill it in the PR body); shared parts from packages/ui only, no app CSS, no style=; every new word in next-version content.md with a CHANGES entry; `pnpm --filter <pkg> test` and citation-test; e2e spec for a new screen (it runs in CI).
- Tests: only what you touch (go test -race on touched packages, vitest/pytest for touched files). No Docker builds.
- Commits: task ID in the message; NO Co-Authored-By, Claude-Session or any AI attribution line (the commit-msg hook refuses them). Never --no-verify, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore or .gitleaks.toml; fake secrets in tests are built at run time.
- Push `git push -u origin <branch>`; the pre-push hook runs ~3 min; fix what it reports.
- PR: GraphQL is blocked; open a DRAFT PR to CRSP590-integration with `gh api repos/luis-mc/ci-runners-shared-pool/pulls -f title='<TASKS>: ...' -f head=<branch> -f base=CRSP590-integration -F draft=true -f body=@body.md` (no attribution). Never mark ready, never merge, never comment, never push main or CRSP590-integration.
- Owner rule: the CRSP product does all the work itself; every setup and admin step is in the web console (and the CLI); never tell the user to edit files, run terminal steps or change GitHub settings by hand unless impossible.
- Final message: READY or NOT READY, files changed, tests with results, PR number, head sha, open questions for the owner.

## Added 28 Nov 06:20

- e2e specs: a cloud sandbox cannot pass the pre-push e2e gate, and the gate also blocks spec files under docs/work/e2e (pattern **/e2e/**/*.spec.*). So never commit any new or changed spec file, anywhere. Push the code, tests (vitest/go), docs only. Put the full text of each new or changed spec in the PR body, each in a fenced block headed with its target path (e.g. `e2e/tests/web-console/foo.spec.ts`). The orchestrator copies them into e2e/ at the join and runs them with the full gate before the ready PR. Never rename specs to other extensions to get past the gate.
- Never use pkill/kill by name; stop only the process ids you started.

## Added 03 Dec 20:50 (RELEASE-100)

- Your branch and draft PR already exist (named in your brief): `git fetch origin <branch> && git checkout -b <branch> origin/<branch>`; it is based on CRSP590-integration. Push your first commit within 10 minutes (the report file), then after every step.
- If one action is refused (a PR call, a tool), skip it and keep working; say so in the final message.
- The repo is public: no security detail (tokens, paths of secrets, attack notes) in commits or PR bodies.

## Push problems (added 04 Dec 23:46)
- `test_guardrails.py` (G1-G7) runs in mode `warn`: its list of breaks already on main never blocks a push. If `git push` fails, read the whole output (`2>&1 | tail -80`) and fix the step that really failed.
- Install gitleaks and Node 24 + `pnpm install --frozen-lockfile` BEFORE the first push; the pre-push hook needs both.
- Never end NOT READY with unpushed work: push to your branch (even WIP) so nothing is lost, then report.

## Cloud e2e gate recipe (08 Dec 13:40, proved by CRSP770)
The repo's Playwright wants chromium 1255; the cloud box has 1243 under /opt/pw-browsers and blocks cdn.playwright.dev. Point Playwright at the installed browser; this runs the real e2e, nothing is skipped:
```
P=/tmp/pwb; mkdir -p $P
ln -sfn /opt/pw-browsers/chromium-1243 $P/chromium-1255
ln -sfn /opt/pw-browsers/chromium_headless_shell-1243 $P/chromium_headless_shell-1255
ln -sfn /opt/pw-browsers/ffmpeg-1011 $P/ffmpeg-1011
export PLAYWRIGHT_BROWSERS_PATH=$P E2E_CHROMIUM_PATH=/opt/pw-browsers/chromium
python3 scripts/delivery/branch_gate.py --base-ref origin/<base> --no-publish
```
`--no-publish`: the result ref push is refused by the cloud proxy (HTTP 403); never retry it. The gate writes `.delivery/gate-result.json`, which the pre-push hook reads. Then `git push` with hooks on.
Tools: Node 24 (`npm install --prefix /tmp/n24 node@24.23.0`, PATH=/tmp/n24/node_modules/node/bin), `GOTOOLCHAIN=go1.27.4 go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`, `go install github.com/zricethezav/gitleaks/v8@latest`. Run only one push at a time (golangci-lint lock).
Commit e2e spec changes as spec files and run the gate for them. Never keep spec changes as a patch to avoid the gate.
Before the gate: build the binary the e2e step starts (`GOTOOLCHAIN=go1.27.4 go tool task build` → bin/crsp), and put the go1.27.4-built golangci-lint first on PATH (`GOBIN=$HOME/bin go install ...@v2.15.0`; the image's /usr/local/bin one is built with go1.25 and fails lint). The gate takes ~10 min; wait for it with run_in_background, not sleep.
