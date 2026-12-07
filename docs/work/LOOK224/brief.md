# LOOK224 brief: phone menu as a bottom tab bar (D367)

Branch `LOOK224-bottom-tab-bar`, task LOOK224.

## Owner (07 Dec)
"in mobile menu should be sticky in bottom like a mobile app; e.g. see comiclex". Today (LOOK219) the phone menu is a "Menu: Pool" button that opens a long list (CRSP, Pool +, Setup with its pages, Doctor, Analytics +, Settings, Help, Commands, version).
Comiclex (repo luis-mc/comics-organizer, `apps/home-console/src/Shell.tsx`, `packages/ui/src/styles/console-kit.css` `.k-tabbar`/`.k-tabs`/`.k-subnav`) keeps the sections always on screen as one tab strip, 44 px targets, and shows the section's inner pages as a sub-nav row under it. Use it as the model for behaviour, not its CSS.

## Work
1. In the ONE shared Shell part, at phone widths (<= 699 px): a bottom tab bar fixed to the bottom edge (padding-bottom adds `env(safe-area-inset-bottom)`), always visible, icon + short label, 44 px min targets, current section marked (aria-current). Five slots: CRSP, Pool, Setup, Doctor, More. More opens the shared PickerSheet (bottom sheet) with Analytics, Settings, Help, Commands and the version; when the current page is under More, More shows as current.
2. The section's inner pages stay as the tab row at the top of the page (LOOK219 inner-page tab row); remove the "Menu: Pool" button and the long list on phones. Page content gets bottom padding so the bar never covers the last row; sheets and toasts sit above the bar.
3. Desktop (1300) unchanged.
4. Icons from the shared icon set only; new words in words.ts and next-version content.md; component change in next-version components.md + CHANGES.
5. Check every page reachable from the menu at 360/393: the bar is visible, nothing hidden behind it, no sideways scroll.

## Not yours
LOOK220 (Table rows), LOOK221 (filter part), LOOK222 (page title + control row, PageHeader) run in parallel; do not edit their parts. You own Shell navigation only.

## Step zero (~10 min)
`git fetch origin CRSP590-work-notes LOOK145-prototype-review LOOK219-mobile-lists-menu && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK224-bottom-tab-bar origin/LOOK219-mobile-lists-menu`. Push the branch and open a draft PR to `LOOK145-prototype-review` first, with `docs/work/LOOK224/report.md` as a start note; push after every step. Another agent works in parallel on a different part (see "Not yours"); do not touch its files.

## Rules
Review prototype only (D328), `apps/ci-run-prototype` plus the shared parts named here. Shared parts only, no hand-made table/button/tab row, no `style=` with layout or colour, no page CSS; one component per concept. New words in `words.ts` and `docs/design-system/next-version/content.md`; component changes in next-version `components.md` with a `CHANGES` entry (append your own entry; the orchestrator merges both agents). Never `--no-verify`, never bypass hooks, never `DELIVERY_FREEZE_OVERRIDE`, never touch `.gitleaksignore`/`.gitleaks.toml`, never add to a known list. No AI attribution. Regenerate docs only with the luismc-docs version CI pins. Never name third-party runner services.

## Checks before READY
Prototype typecheck; `packages/ui` tests for parts you changed; `scripts/design` tests; headless at 360, 393 and 1300 px on the routes you touched: no console errors, no sideways scroll, no overlapping elements. Screenshots into `docs/work/LOOK224/`. Push; CI, dev-standards and website green on your head = READY. Final message first line READY or NOT READY, then head sha, PR number, routes to review, what changed.
