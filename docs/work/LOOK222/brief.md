# LOOK222 brief: compact page top on every Pool page (D363, D364)

Branch `LOOK222-compact-page-top`, task LOOK222.

## Owner (07 Dec)
The page top stacks 9 blocks before the first row (~1,200 px phone, ~400 px desktop on Runs). Owner chose "One title line + one control row", and allowed: breadcrumb hidden when tabs show the place; summary sentence becomes counts in the title line; live-status line becomes a dot by the title. The app title row stays as it is (not merged).

Target (phone, then desktop):
```
Runs  11 going · 1 waiting · 1 failed  ●08:02
[Live|History] [List|Timeline|Radar]
[Filters · 0]                  11 runs

Runs  11 going · 1 waiting · 1 failed   ● live 08:02
[Live|History] [List|Timeline|Radar]  Repository▾ Machine▾ Runner▾  11 runs
```

## Work
1. One shared page-top part (PageHeader or what pages use today): title + count facts on one line (muted " · " facts, state colours only on the numbers that mean state) + live dot with last-change time (full sentence in a tooltip/accessible name, tap shows it on phones). Pages pass data only.
2. One control row under it holding the page's segmented controls (Live/History, List/Timeline/Radar, others) and the filter part, wrapping on phones; result count at the right. Compact segmented size.
3. Breadcrumb hidden on pages where the section tabs already show the place; kept on detail pages (run, job, machine, runner, repository page).
4. The long summary sentences move to the page's Help topic (or are dropped if Help already says it).
5. Apply to every Pool page and other pages using the part (CRSP overview, Repositories, Runs, Jobs, Machines, Runners, Images, GitHub settings, Doctor, Analytics, Settings); list them. Measure the height from page top to first row at 393 and 1300 px before and after; put the numbers in the report.

## Not yours
LOOK220 changes the shared Table/rows; LOOK221 changes the filter part (collapsible on phones). Place the filter part in your control row but do not edit its internals, Table or row code.

## Step zero (~10 min)
`git fetch origin CRSP590-work-notes LOOK145-prototype-review LOOK219-mobile-lists-menu && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK222-compact-page-top origin/LOOK219-mobile-lists-menu`. Push the branch and open a draft PR to `LOOK145-prototype-review` first, with `docs/work/LOOK222/report.md` as a start note; push after every step. Another agent works in parallel on a different part (see "Not yours"); do not touch its files.

## Rules
Review prototype only (D328), `apps/ci-run-prototype` plus the shared parts named here. Shared parts only, no hand-made table/button/tab row, no `style=` with layout or colour, no page CSS; one component per concept. New words in `words.ts` and `docs/design-system/next-version/content.md`; component changes in next-version `components.md` with a `CHANGES` entry (append your own entry; the orchestrator merges both agents). Never `--no-verify`, never bypass hooks, never `DELIVERY_FREEZE_OVERRIDE`, never touch `.gitleaksignore`/`.gitleaks.toml`, never add to a known list. No AI attribution. Regenerate docs only with the luismc-docs version CI pins. Never name third-party runner services.

## Checks before READY
Prototype typecheck; `packages/ui` tests for parts you changed; `scripts/design` tests; headless at 360, 393 and 1300 px on the routes you touched: no console errors, no sideways scroll, no overlapping elements. Screenshots into `docs/work/LOOK222/`. Push; CI, dev-standards and website green on your head = READY. Final message first line READY or NOT READY, then head sha, PR number, routes to review, what changed.
