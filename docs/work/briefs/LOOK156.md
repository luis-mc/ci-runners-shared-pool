# LOOK156: prototype, one place indicator: place line + Back link, no page trail, every layout

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (Node 24, `git config core.hooksPath .githooks`, `git fetch --unshallow`). Branch `LOOK156-one-place-line` off **origin/LOOK145-prototype-review**, push first, DRAFT PR into `LOOK145-prototype-review` (`gh pr create --draft --body-file <file>`). Repo PUBLIC. Never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never force-push. Final message: READY or NOT READY, head sha, PR, what changed, screenshot paths, checks.

Owner (05 Dec, decision look D301): sub-pages show the place twice: the layout's place line (e.g. Prompt/Bulletin: `❯ crsp Analytics /analytics/suggestions`) and the page's trail (`Analytics › Suggestions · ← Back to Analytics`). Keep the place line and the Back link only; drop the `Area › Page` trail; **consistent in every layout** (all 16+ layouts of the prototype).

Work in `apps/ci-run-prototype` only:
1. Find every breadcrumb/trail renderer (grep `Breadcrumb`, `crumb`, `Back to` in src: ui6.tsx, pages5.tsx, screens.tsx, setup6.tsx, runs7.tsx, settings6.tsx and the layout frames). Make one shared rule: a sub-page renders only `← Back to <parent>` (one link, under the frame's place line); no `Area › Page` trail anywhere.
2. Every layout must show the place once: layouts whose frame already draws a place line keep it; a layout that has no place line shows the current page name once in its frame (title or tab) so nothing is lost. List per layout which element shows the place.
3. Top-level pages (no parent) show no Back link.
4. Playwright: every layout at 360, 393, 1300 px on 3 sub-pages (Analytics > Suggestions, one machine, one repository): exactly one Back link, zero trail elements, no horizontal scroll, no page error. Typecheck passes. Screenshots of Analytics > Suggestions in 4 layouts (prompt, bulletin, radar, one light) under `docs/work/shots/LOOK156/` on your branch.
