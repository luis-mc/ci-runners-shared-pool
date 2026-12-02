# CRSP505: rerun the queued runs after the label fix (W)

Task CRSP505. Branch `CRSP505-integration`, base `origin/main`. Open a draft pull request; the orchestrator marks it ready. Read `AGENTS.md`, the design-system checklist and `docs/design-system/` (CORE-1 to CORE-7; name the IDs you checked), `O.md` (what CRSP512 built) and `common.md`. Public repository: no security detail in the branch, commits or pull request body. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each in the pull request body. Run only cheap checks locally (typecheck, vitest of touched files, `go test` of touched packages); full e2e runs in branch CI.

## What the owner wants

When a repository is turned on and its CI labels are fixed (the Needs step's "Set CI_RUNS_ON" and the other fixes from CRSP506 and CRSP512), the runs that were waiting for a runner with the old label should start without the owner hunting in GitHub. Today they stay queued or fail and the owner reruns them by hand. The web app does everything.

## Build

1. Find out, in the code and the GitHub API the controller already uses, which of the repository's runs are stuck because of the label (queued with no runner that matches, or failed because none was found) and what the App is allowed to do to them (re-run, cancel). Write the finding in the pull request body: which runs can be rerun directly, which need cancel then re-run, and what GitHub allows.
2. After a label fix succeeds, the Needs step shows one plain sentence and one button: "N runs were waiting for these labels. Run them again." with the list of runs (repository, workflow, branch, age) behind a details control. Never automatic; the user presses the button. The button is disabled and says so while it works, shows the result per run (started, could not be rerun and why), and a failure never leaves a green Done.
3. A run is offered only when it belongs to the repository just fixed, is younger than a limit you state (default 24 h), and its failure or wait is explained by the label. Never touch runs that merely failed on their own.
4. If the App lacks the permission to rerun, say so in plain words and offer the console's existing grant step; no hand-made flow. No security detail in the words or the pull request.
5. The part is shared by both turn-on wizards and the repository page (the shared Needs part). CRSP514 is changing both wizards at the same time: keep your changes in the shared Needs part, a new controller handler with its contract entry, and new files; do not restructure `TurnOnPool.tsx` or `ChangePool.tsx`. Merge `origin/main` before you open the pull request for review.
6. Words only in `docs/design-system/next-version/content.md` (add them first, with a `CHANGES` entry). Contract change: update the OpenAPI file and regenerate; a new action kind must have a button (the existing test builds the list from the enum).

## Acceptance

Docs: `docs/features/web-console/spec.md` and `github-integration`, change notes (`docs_fold.py note`), `docs_check.py` green. DOM layout at 360, 393 and 1300 px for every screen touched. Tests: runs listed only for the fixed repository; button disabled while running; per-run result; permission-missing path; no run touched without the press. e2e spec in the pull request body: stale `CI_RUNS_ON`, two queued runs, set the variable, press "Run them again", both runs start, then Done. Report in the pull request body: confirmed, changed files, tests with results, shared parts by name, the checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
