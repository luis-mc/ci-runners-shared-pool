# Wave 3: layout page content matches the prototype (AF)

Read `AE.md` (the layouts, branches, routes, shots tooling, the pass bar) and `U.md` (the design system wins on behaviour, the prototype wins on look). This file overrides AE where they differ. Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Never mark a pull request ready, never merge. Cloud sandboxes cannot push e2e spec files: put spec text in your final answer.

## Why this wave exists

Wave 2 (AE) moved the frames of classic, current, gates, pixel, prompt and sheet to the prototype, but no route reached the bar: 0.13 to 0.33 of cells still differ at 1300 px. Every agent reported the same cause: the page content (Machines table, Needs-you list, stat row, run step board, jobs table, pool grid) comes from shared screens, and layout CSS alone cannot recompose it. The owner (03 Dec, D215) wants all six layouts in one RELEASE-98.

## The model to copy: RELEASE-97

RELEASE-97 (#701, on main as `8b52e8c4`) closed this exact gap for Radar, Mission Control and Bulletin. Study how before you change anything:

- `git show 8b52e8c4 --stat`, then the diffs of `apps/controller-console/src/screens/overview/Overview.tsx`, `OverviewWithView.tsx`, `screens/machines/Machines.tsx`, `screens/jobs/JobsHome.tsx`, `RunPage.tsx`, `RunBoard.tsx`, and `packages/ui/src/layouts/mission/parts.tsx`.
- Pattern: the shared screen exposes a per-layout seam (a view model, a `data-screen` attribute, a layout-owned part chosen by layout id). The layout opts in. Every other layout renders exactly as before, and a test proves it (see `radarScreens.test.tsx`, `bulletinScreens.test.tsx`, `Overview.radar.test.tsx`).
- Reuse an existing seam before adding one. If you add one, keep it opt-in and add the "others unchanged" test.

## Your job

You own one layout and one route group. Make each of your routes reach the bar (at most 0.10 of 8x8 cells differ at 1300 px, 0.16 at 393 px, full page, dark, same mock data) and look "same" to a person comparing.

- Layout-owned files first: `packages/ui/src/layouts/<layout>/**` (a `parts.tsx` like Mission's is fine). Shared screens only through an opt-in seam.
- Do not touch routes outside your group except to add a seam they do not use.
- Content: never hide or drop what the shipped console shows. Where the prototype drops it, keep it and record DELIBERATE (U.md). Words only from content; new words into `next-version` content with a CHANGES entry.
- Judgment calls: pick the option that leaves other layouts unchanged, record it as DELIBERATE with a reason, and keep going. Stop only if nothing can be pushed.
- If any single action is refused by a permission check, skip it, note it, carry on.
- Budget: if you pass about half your context with a route unfinished, push, write your final answer, stop.

## Steps

1. STEP ZERO, toolchain: Node 24 from `nodejs.org/dist/latest-v24.x` into `~/n24` (bin first on PATH), `corepack prepare pnpm@10.34.5 --activate`; `export GOTOOLCHAIN=go1.27.4 PATH=$HOME/go/bin:$PATH`; `go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`; `go install github.com/zricethezav/gitleaks/v8@v8.21.2`; `pnpm install --frozen-lockfile`. For the shots tool, numpy and pillow may only import under `/usr/local/bin/python3.13`; if not, `python3 -m pip install --target /tmp/pylib numpy pillow` and set PYTHONPATH.
2. `git fetch origin`. Your branch already exists on origin with its draft pull request (named in your prompt). `git checkout -b <branch> origin/<branch>`, `git merge origin/main`, push at once.
3. Shots tooling from `origin/CRSP511-shots` (`docs/work/CRSP464/shots/bulletin/tooling/`, see its README), with the layout id and theme id changed to yours (look the theme id up in `packages/ui/src/layouts/<layout>/themeId.ts` or `theme.ts`). Prototype `apps/console-concepts` at LOOK76 head `0b81634b` on port 4180, console on 5190.
4. For each route in your group, in order: shoot, look at the pair, change, re-shoot, until it meets the bar. Commit and push after every route.
5. Keep green what you touch: unit tests of changed packages, the no-app-CSS scan, the spacing-tokens guard, DOM layout at 360/393/1300 px, `docs_check.py`. Add a change note with `docs_fold.py note` for the console-look feature.

## Final answer

READY or NOT READY, PR number, full head sha, per route: before and after share at both widths, PASS or the share, DELIBERATE items with reasons, seams added, tests added, what remains.
