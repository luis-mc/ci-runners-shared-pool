# LOOK225 brief: one inner-tab look for view switches (D372)

Branch `LOOK225-inner-tabs`, task LOOK225.

## Owner (07 Dec)
Setup > Shared services > Images uses an inner tab row (Images, Builds, Profiles, Caches, …: plain words, the current one green with an underline) "which is OK". Pool > Repositories, Runs and Jobs use Live/History and List/Timeline/Radar drawn as filled boxed buttons, which "look like buttons". Make them one look.

## Work
1. Live/History and List/Timeline/Radar (and every other page-level view switch drawn as boxed Segmented buttons: find them all, e.g. Analytics, Doctor, machine/runner pages) use the SAME look as the Images inner tab row: plain words, current one in the accent with an underline, no box, compact height. Use the shared tab part the Images page uses (or make Segmented render that look); one component per concept, so there is one look for "pick a view of this page".
2. Keep them on the one control row (LOOK222): two small tab groups side by side, a thin separator between groups, then filters and the count. Keyboard: arrow keys move inside a group (tablist), aria-selected, focus visible.
3. Filter choices (Status: All/Running/Waiting/Idle) are filters, not views: leave them to the filter part (not yours), but if they use the same boxed Segmented, make filters use the compact chip look from LOOK226 only via the shared part name; if unsure, leave filters as they are and note it.
4. Phone: the groups wrap; touch targets 44 px.

## Not yours
LOOK223 (Table header), LOOK226 (chips, run picker). Do not edit those parts.

## Step zero (~8 min)
`git fetch origin CRSP590-work-notes LOOK145-review-1207 && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK225-inner-tabs origin/LOOK145-review-1207` (the owner's review build: LOOK214-222 and LOOK224 merged). Push the branch at once with `docs/work/LOOK225/report.md` as a start note; push after every step.

## Owner (07 Dec): prototype changes need NO CI
Do NOT open a pull request and do not wait for or start any workflow. READY = local checks below pass and the branch is pushed. The orchestrator merges your branch into the review build.

## Rules
Review prototype only (`apps/ci-run-prototype` + the shared parts named here). Shared parts only, one component per concept, no hand-made button/table/tab row, no `style=` with layout or colour, no page CSS. New words in words.ts and next-version content.md; component change in next-version components.md + your own CHANGES entry. Other agents work in parallel (see "Not yours"); never edit their parts. Never --no-verify, never bypass hooks, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never name third-party runner services.

## Checks before READY
Prototype typecheck; packages/ui tests for parts you changed; scripts/design tests; headless at 360, 393 and 1300 px on every page using your part: no console errors, no sideways scroll, no overlap. Screenshots into docs/work/LOOK225/. Final message first line READY or NOT READY, then head sha and pages to review.
