# LOOK221 brief: filters collapsible on phones (D362)

Branch `LOOK221-collapsible-filters`, task LOOK221.

## Owner (07 Dec)
"on mobile make filters collapsable". Today on Jobs at 393 px the filters (State: All/Running/Waiting, Repository, Machine, Runner selects, then "12 jobs") take about 300 px before the first row.

## Work
1. In the ONE shared filter part (FilterBar or whatever Jobs, Runs, Runners, Machines, Repositories, Analytics use; find it and use it everywhere filters appear): at phone widths (<= 699 px) show one compact line: a "Filters" button with the count of active filters (e.g. "Filters · 2") and the result count ("12 jobs"), and, when filters are set, small removable chips of the active values on that line or the next. Pressing Filters opens the filter controls (expand in place, or the shared PickerSheet bottom sheet from LOOK219 if that reads better; pick one and use it everywhere) with "Clear all" and "Done". Collapsed by default on phones; desktop (1300) unchanged.
2. The open/closed state does not reset when data refreshes; the URL/query keeps the filter values as today.
3. Accessible: the button has aria-expanded and controls the panel; focus moves into the panel and back; Escape closes.
4. Apply to every page with filters; list them in the report.

## Owner, also (07 Dec)
- "all changes must apply to the Pool pages that use same UI shared components": every page that uses the shared part you change gets the change (Pool > CRSP overview, Repositories, Runs, Jobs, Machines, Runners and their detail pages' lists, Doctor, Analytics). Do it in the shared part, then check each of those pages at 360/393/1300 and list them in the report.

## Not yours
LOOK220 changes the shared Table/rows for grouped Jobs and Runs lists. Do not edit Table, Rows or the jobs/runs row code.

## Step zero (~10 min)
`git fetch origin CRSP590-work-notes LOOK145-prototype-review LOOK219-mobile-lists-menu && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK221-collapsible-filters origin/LOOK219-mobile-lists-menu`. Push the branch and open a draft PR to `LOOK145-prototype-review` first, with `docs/work/LOOK221/report.md` as a start note; push after every step. Another agent works in parallel on a different part (see "Not yours"); do not touch its files.

## Rules
Review prototype only (D328), `apps/ci-run-prototype` plus the shared parts named here. Shared parts only, no hand-made table/button/tab row, no `style=` with layout or colour, no page CSS; one component per concept. New words in `words.ts` and `docs/design-system/next-version/content.md`; component changes in next-version `components.md` with a `CHANGES` entry (append your own entry; the orchestrator merges both agents). Never `--no-verify`, never bypass hooks, never `DELIVERY_FREEZE_OVERRIDE`, never touch `.gitleaksignore`/`.gitleaks.toml`, never add to a known list. No AI attribution. Regenerate docs only with the luismc-docs version CI pins. Never name third-party runner services.

## Checks before READY
Prototype typecheck; `packages/ui` tests for parts you changed; `scripts/design` tests; headless at 360, 393 and 1300 px on the routes you touched: no console errors, no sideways scroll, no overlapping elements. Screenshots into `docs/work/LOOK221/`. Push; CI, dev-standards and website green on your head = READY. Final message first line READY or NOT READY, then head sha, PR number, routes to review, what changed.
