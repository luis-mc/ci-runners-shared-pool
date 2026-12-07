# CRSP692: RELEASE-118 join 1

```delivery
task: CRSP692
branch: CRSP682-integration (new, off origin/main)
release: RELEASE-118 (CRSP682)
size: L (19 merges)
```

Read first: `docs/work/agent-common.md` on this branch (toolchain: Node 24, GOTOOLCHAIN=go1.27.4, golangci v2.15.0 built with go1.27.4, docs scripts from luis-mc/dev-standards `claude/plugins/docs/scripts`).

## Do
1. `git fetch origin` and create `CRSP682-integration` off `origin/main`. Push it at once (empty is fine), then after every merge step.
2. Merge with `git merge --no-ff` in this order (each is a pushed branch):
   1. `CRSP677-integration` (RELEASE-116, head 781c7c74 or later)
   2. `CRSP680-integration` (RELEASE-117: LOOK154 visuals + CRSP681)
   3. Port wave A: `LOOK157-runs-data`, `LOOK158-job-log`, `LOOK159-run-actions`, `LOOK160-machine-fields`, `LOOK161-analytics-data`, `LOOK162-doctor-gaps`, `LOOK163-setup-data`, `LOOK164-now-page`, `LOOK165-history-page`, `LOOK166-checks-page`
   4. Port wave B: `LOOK167-visual-page`, `LOOK168-machines-table`, `LOOK169-run-actions-ui`, `LOOK170-run-notices`, `LOOK171-doctor-fix`, `LOOK172-get-ready`, `LOOK173-analytics-frame`
   5. `LOOK175-remove-six-layouts` (removes layouts classic/Frames, Tree, Pulse, Ledger, Greenhouse, Pool Map; a later branch that still names one of them loses that code)
3. Conflicts: keep both sides' intent. Each P-task owns its files (see `docs/work/port2/plan.md`); shared files (`internal/api/server.go`, `cmd/crsp/areas_wiring.go`, `internal/api/stubs*.go`, route tables) take every task's addition. A stub file a task deleted stays deleted. Generated files (`docs/index.html`, `docs/llms.txt`, `docs/features/index.md`, `docs/architecture/decisions.md`, `docs/docs-map.json`, `docs/reference/`, `packages/contract/ts/generated/*`, `apps/controller/internal/api/gen/*`): take either side, then regenerate (docs: `docs_index.py build`; contract: the repo's generate task).
4. Remove every `docs/work/*` file from the branch (`git rm`), commit `CRSP692: no agent reports on the release branch`.
5. CRSP691: `apps/controller/internal/store/jobsdata_bench_test.go` `TestListPagesP95` failed on Windows CI (p95 230 ms over 200 ms, run 47592596895). Keep the 200 ms budget; make the measurement fair (warm-up pass, then best of 3 rounds of p95). No skip.
6. Checks, all must pass before the last push:
   - `cd apps/controller && go build ./... && go vet ./... && golangci-lint run ./...` (0 issues)
   - `go test -race ./...` in `apps/controller` (and `apps/agent` if present)
   - `pnpm install --frozen-lockfile && pnpm -r typecheck && pnpm -r test` (vitest)
   - `python3 <docs scripts>/docs_index.py build` then `docs_check.py --strict` (0 errors, 0 warnings)
   - Fix what breaks from the merge; when a fix belongs to one task's code, commit it as `CRSP692: <task>: <fix>`.
7. Write `docs/work/CRSP692-report.md` on branch `CRSP692-notes` (not on the release branch): head sha, merges done, conflicts and how solved, fixes, test results.

## Never
- Never force-push, never `--no-verify`, never touch `.gitleaksignore` or `.gitleaks.toml`.
- Never open or edit a pull request (the session does that). No AI attribution in commits.
- Never rebase the task branches or push to them.

Final message: READY or NOT READY, head sha of CRSP682-integration, list of merges, failures left.

## Local run (06 Dec 02:55)
The cloud sandbox cannot run the e2e pre-push gate (Playwright browser download blocked), so this join runs on the owner's PC.
- Worktree: `C:\Users\Luis\AppData\Local\Temp\claude\794ea5571bcdd477\8d9789fe-96f1-4364-a479-6b58067a77ad\scratchpad\j118` (create with `git -c maintenance.auto=false -c gc.auto=0 worktree add <path> -b CRSP682-integration origin/main` from `C:\GitHub\ci-runners-shared-pool`; the remote branch exists at main's head, so push with `-u origin CRSP682-integration`).
- Every git command: `rtk proxy git -c maintenance.auto=false -c gc.auto=0 ...`. Never gc, prune or fsck.
- Before each push: `pnpm install --frozen-lockfile`, then `pnpm --filter controller-console build && node scripts/ci/embed-web.mjs && CGO_ENABLED=0 GOTOOLCHAIN=go1.27.4 go build -trimpath -o bin/crsp.exe ./apps/controller/cmd/crsp`, commit everything, then `rtk proxy python scripts/delivery/branch_gate.py --e2e-only --no-setup`. Push only after the gate passes.
- Merge all 19 branches locally first, then run the checks, then push once (one gate run, at most 2 e2e workers).
- PC limits: at most 85% memory and 60% CPU overall. Check before each heavy step (go test -race, e2e); run Go tests with `-p 2`. Stop only processes you started; never stop crsp on 8460/8461, its service, Docker, containers or WSL.
- Docs scripts: `C:/Users/Luis/.claude/plugins/cache/dev-standards/luismc-docs/2.38.2/scripts/`.
- Report: write `docs/work/CRSP692-report.md` in `C:\GitHub\notes` (branch CRSP590-work-notes), commit and push it there.
