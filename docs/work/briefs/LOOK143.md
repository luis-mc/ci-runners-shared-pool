# LOOK143: Update window keeps the one-choice list and adds the time picker (owner, 05 Dec)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup (Node 24, GOTOOLCHAIN go1.27.4, golangci-lint v2.15.0 built with go1.27.4 into ~/bin, gitleaks 8.30.1, pnpm install --frozen-lockfile, hooksPath .githooks).

Owner answer (05 Dec ~09:10 UTC), on a screenshot of Settings > Update window (one-choice list: "Nights, 02:00 to 05:00 / Jobs rarely run then.", "Whenever the pool is idle", "Only when I press Update"): **"add picker to this page"**.

Work on branch `LOOK135-dates-settings` (PR #780, holds LOOK135 + LOOK136). Push to it; keep the PR a draft.
1. Keep the three-choice list (D200). Under the chosen "Nights" choice show the From and Until time pickers (the same accessible labels "From" and "Until" the old window used, 24 h, 30-min steps), pre-filled 02:00 and 05:00. The choice title reads "Nights, <from> to <until>" live. The Now/After Save panes show the picked times. Save stays the page's one Save (UX-71). Pickers show only when Nights is chosen.
2. Server: the stored window keeps from/until; validate from != until; a window that crosses midnight is fine.
3. Spec: update docs/features/web-console (or the settings feature spec that owns the Update window) and add a change note with docs_fold.py note --task LOOK143. Content words go in the design-system next-version content.
4. Unit tests (vitest) for: pickers hidden unless Nights; title follows the picked times; Save sends from/until.
5. Change NO file under e2e/ (the sandbox cannot run the e2e gate). Instead write in docs/work/LOOK143-report.md the exact e2e assertions in update-window-time.spec.ts (47/85/104) and updates-lifecycle.spec.ts (101/131/235) that must change and to what, each naming the detail it checks.
6. Rebuild generated docs last with dev-standards db9a623 (docs_index.py build; docs_check.py --strict 0/0).

Rules: repo public; never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Final: READY or NOT READY, head sha, what changed, tests, the e2e change list.
