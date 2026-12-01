# CRSP512: one Needs step that always has a way forward (O)

Task CRSP512. Branch `CRSP512-integration`, base `origin/main`. Open the pull request as a draft from it; the orchestrator marks it ready. Read `AGENTS.md`, the design-system checklist and `docs/design-system/` (Core UX Principles CORE-1 to CORE-7, name the IDs you checked). Repository is public: no security detail in the branch, commits or pull request body. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each new spec file in the pull request body and say so.

## What the owner saw (real screens, 0.1.48, repository luis-mc/moobable)

1. Repository page `/setup/pool/<owner>/<repo>#needs`, pane "What this repository needs": a row says *needs a fix* with the Why text "CI_RUNS_ON asks for pool-main, which no runner has. Set it to [...]", and the *Next step* cell is EMPTY. Cause: the controller sends action `set_variable` (`apps/controller/internal/needs/match.go`, `ActSetVariable`); `NextStep` in `apps/controller-console/src/screens/repositories/needs.tsx` has no case for it and returns null. CRSP506 built the "Set <variable>" button in `check.tsx` only.
2. The State pane shows *variables ok* while the variable the workflows read is stale. It must include every variable a need names.
3. Two wizards turn a repository on: `TurnOnPool.tsx` (steps Repositories, Review, Turning on, Needs, Done) and `ChangePool.tsx` (`/setup/pool/change?to=on&repo=...`: Review, Turning on, Done, with the needs result inside Done). CRSP506 changed only the first. The second shows a green "Done, 1 repository now uses the pool", then "What the pool can run now: needs a fix" with a button that goes to the page in 1, then "What now?" with ticks Settings saved, Runner online, Labels match and "Push a commit". Following it gives a CI run that never starts.
4. Repository page also shows three panes that fail with "this operation is not built yet" (HTTP 501): CI checks, Guardrails, Job slots advice (`apps/controller-console/src/screens/insights/RepositoryPanes.tsx`, controller `handlers_insights.go`, wiring `apps/controller/cmd/crsp/insights_wiring.go`: `newInsightsArea` sets only Resources, Peaks, Waits). Raw text and a useless "Try again".
5. The pane "Cost table" (19 rows) is pool-wide but sits on the repository page and looks per-repository.
6. The pane "Switch to crsp runners" (`RunsOnPr.tsx`) sits at the bottom of the repository page with no word on when it is needed.

## Build

A. One shared Needs part (in `@crsp/ui` or a shared screen part) used by BOTH wizards and the repository page. Every row with a state other than ready has a visible next action, never a blank cell: set variable (the CRSP506 button, same command, `fixRepositoryNeed`), add runner, add machine, fix runner, switch workflow (opens the Switch pane), hosted fallback. A test fails when any action kind the controller can send has no button: build the list from the generated contract enum so a new kind cannot be forgotten.
B. ChangePool gets the same Needs step before Done. Done is not shown (and no green "Done, uses the pool" wording) while any row needs a fix; say what is left.
C. "What now?" never shows runner and label ticks next to an open fix; it says the repository waits for the fix and offers the same button. After the fix, a "Check again" updates the rows.
D. State pane "Variables" counts every variable a need names (CI_RUNS_ON included).
E. Insights 501: find which routes are unwired in the running controller and wire them (read `insights_wiring.go`), or when a service truly does not exist, show a plain sentence that says what is missing and no retry button. Words in `docs/design-system/next-version/content.md` only.
F. Move the Cost table to Setup, Size and backends, with the repository page linking to it. Keep every existing row and the read-only rule.
G. When the repository's workflows hard-code runner labels, the Needs step offers "Switch to crsp runners" (one pull request you review; crsp never merges) and says why; the pane moves up the page when it applies.

## Acceptance

Docs: update `docs/features/web-console/spec.md` and `github-integration` where behaviour changes, add change notes (`docs_fold.py note`), `docs_check.py` green. Run only cheap checks locally (typecheck, vitest of touched files, `go test` of touched packages); full e2e runs in branch CI. DOM layout at 360, 393 and 1300 px for every screen touched. e2e spec in the pull request body: turn a repository on through the Change pool wizard with a stale `CI_RUNS_ON`; the Needs step shows Fixable and "Set CI_RUNS_ON"; pressing it turns the row Ready and only then Done. Report in the pull request body: confirmed, changed files, tests with results, shared parts used by name, the design checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
