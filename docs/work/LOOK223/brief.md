# LOOK223 brief: sortable columns always show arrows (D366)

Branch `LOOK223-sort-arrows`, task LOOK223.

## Owner (07 Dec)
"columns that can order by should always show arrows, with the columns not ordered with arrows faded; right now user does not know which column can be ordered unless he goes trial and error".

## Work
1. Shared Table and GroupedTable headers: every sortable column shows a sort mark at all times: active column solid ▲/▼, other sortable columns a faded ↕ (muted token). Non-sortable columns show none.
2. The whole header cell of a sortable column is the button (aria-sort on the th; name "Sort by Repository, ascending"); Enter/Space sorts; hover/focus shows the affordance.
3. Phone: where rows fold into 2-line cards, a compact "Sort: Started ▼" control (shared PickerSheet) lists the sortable columns.
4. Every table in the prototype gets it through the shared part; list them.

## Not yours
LOOK225 (Segmented / view switch look), LOOK226 (chips). Do not edit those parts.

## Step zero (~8 min)
`git fetch origin CRSP590-work-notes LOOK145-review-1207 && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK223-sort-arrows origin/LOOK145-review-1207` (the owner's review build: LOOK214-222 and LOOK224 merged). Push the branch at once with `docs/work/LOOK223/report.md` as a start note; push after every step.

## Owner (07 Dec): prototype changes need NO CI
Do NOT open a pull request and do not wait for or start any workflow. READY = local checks below pass and the branch is pushed. The orchestrator merges your branch into the review build.

## Rules
Review prototype only (`apps/ci-run-prototype` + the shared parts named here). Shared parts only, one component per concept, no hand-made button/table/tab row, no `style=` with layout or colour, no page CSS. New words in words.ts and next-version content.md; component change in next-version components.md + your own CHANGES entry. Other agents work in parallel (see "Not yours"); never edit their parts. Never --no-verify, never bypass hooks, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never name third-party runner services.

## Checks before READY
Prototype typecheck; packages/ui tests for parts you changed; scripts/design tests; headless at 360, 393 and 1300 px on every page using your part: no console errors, no sideways scroll, no overlap. Screenshots into docs/work/LOOK223/. Final message first line READY or NOT READY, then head sha and pages to review.
