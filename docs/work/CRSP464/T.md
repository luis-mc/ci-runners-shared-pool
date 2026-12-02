# CRSP514: Turn on and Turn off redesign (T)

Task CRSP514. Branch `CRSP514-integration`, base `origin/main` (CRSP512 and its shared Needs part are merged in v0.1.49). Open a draft pull request; the orchestrator marks it ready. Read `P.md` (findings and proposed design; read it fully), `O.md` (what CRSP512 built), `AGENTS.md`, the design-system checklist and `docs/design-system/` (CORE-1 to CORE-7; name the IDs you checked). Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each in the pull request body. Run only cheap checks locally; full e2e runs in branch CI.

Files: `apps/controller-console/src/screens/repositories/TurnOnPool.tsx`, `ChangePool.tsx`, `needs.tsx`, `check.tsx`, the shared wizard part in `@crsp/ui`.

## Build

1. **Turn on: Pick, Check, Apply, Done.** Check reads the repository first (the scan) and shows in plain words what the pool will do, what is fine and what needs a fix, each fix as a button using the shared Needs part. Nothing is written yet. Apply shows each step in words with a time hint ("Adjusting the pool runners, about 25 s"); the command log is closed by default and never shows raw variable JSON by default. Done says in one sentence whether jobs run on the pool now; when they cannot, Done is not green and offers the fix.
2. **Turn off: Pick, Review, Apply, Done.** Review states exactly what is removed and what stays. Fix the mismatch: the text says the settings stay, but the run deletes the CRSP_RUNS_ON_* variables; make text and action agree (say they are removed, name them, and why). Done says where the repository's jobs go now (GitHub-hosted, or stuck until a runner label is set), what happens to a job that is running (it finishes; nothing is stopped) and to open pull request checks.
3. **Stale plan.** A Review older than N minutes (pick N, state it in the spec) is refreshed in place and the user keeps the choice. If the plan went stale anyway, say so in a full sentence with its age and offer "Check again" that keeps the ticks; the repository is not tagged "waiting".
4. **Both wizards** use the one shared wizard part, one set of words in `docs/design-system/next-version/content.md` (add first, with a `CHANGES` entry) and the shared Needs part. Remove duplicated step code.
5. **Repository page.** Show the title once. Move Needs up the page. State pane: "variables ok" never next to "needs a fix"; one meaning of "on" (pool on / trial are different words).
6. **Pool list bottom bar** "0 selected" with a row ticked in Using the pool: fix the count.

## Acceptance

Docs: `docs/features/web-console/spec.md` (wizard flows, rule IDs), change notes via `docs_fold.py note`, `docs_check.py` green. Render both wizards in first run, running, paused, stopped, failed, done and done after reload; later steps cannot be pressed; buttons that start work are disabled and say so. DOM layout at 360, 393, 1300 px. Tests: Turn on with a stale variable shows the fix in Check and cannot reach green Done before it is fixed; Turn off Review text names the deleted variables; stale plan recheck keeps the choice. e2e spec in the pull request body for both flows. Report: confirmed, changed files, tests with results, shared parts used by name, checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
