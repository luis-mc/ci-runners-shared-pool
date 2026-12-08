# CRSP753 brief: sync the console's shared UI package with the review build (D393)

Branch `CRSP753-ui-sync` from `origin/CRSP744-integration`, task CRSP753. Draft PR to `CRSP744-integration`. RELEASE-131 waits on you: the Doctor, Analytics and Settings ports join on top of your branch.

## Owner (08 Dec 00:57, D393): "Full sync now, before the ports"
`packages/ui` on `origin/LOOK145-review-1207` differs from the console's (`origin/CRSP744-integration`) in 316 files (about +20k/-7k lines).

## Work
1. `git checkout origin/LOOK145-review-1207 -- packages/ui` (the whole package, review build wins), plus any package.json/lockfile entries it needs (regenerate the lockfile with the package manager's normal install).
2. Make the console build again: typecheck, lint, unit tests of `packages/ui` and `apps/controller-console`. Where an existing console page breaks against a changed part, fix the PAGE to the part's new API; never edit the synced part (if a part truly cannot serve a console page, say so in the report).
3. Push early and after each step; push the synced package as its own first commit within 30 min so the port agents' joins can rebase on it.
4. Run the console's touched e2e slices locally where you can (ux-routes on a few pages, design-layout, a11y); write spec fixes to `docs/work/CRSP753/specs.patch` (never commit spec files).
5. Docs: design-system `CHANGES` entry naming the sync, change note on the console look feature.

## Note
Three port agents (CRSP745 Doctor, CRSP746 Analytics, CRSP747 Settings) are running on their own branches and copy individual parts unchanged from the same review build, so their copies match your bytes. Do not touch their page files (`screens/doctor`, `screens/analytics`, `screens/insights`, `screens/savings`, settings screens) except where the sync breaks the build; list any such edit.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup; docs pin db9a623). Report `docs/work/CRSP753/report.md` within 10 min, then after every step. Never stop for size. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never commit spec files, no AI attribution. Final message first line READY or NOT READY.

## Rerun 08 Dec 01:35 — owner answer D395: three-way merge
Your first run stopped NOT READY (report on `CRSP753-ui-sync`). The owner chose option 1: a **three-way merge**, not an overwrite.
- Continue on branch `CRSP753-ui-sync`. Drop your local overwrite commit (it was never pushed). Merge `origin/LOOK145-review-1207` into the branch, limited to `packages/ui`: `git merge --no-commit --no-ff origin/LOOK145-review-1207`, then `git checkout HEAD -- $(git diff --name-only --cached | grep -v '^packages/ui/')` for everything outside packages/ui, so only packages/ui changes.
- Conflicts (about 22 files): the review build's look and API win in a hunk both sides changed. A part or export the console still uses and the review build deleted stays. Keep the console's dependency pins (one react-router-dom).
- Then the console typecheck, lint and unit tests must pass. Fix pages only where a kept part's API changed; never hand-make UI in a page.
- Pre-push gate as before; local e2e slices for the pages touched; docs note. Report READY or NOT READY in the first lines of the report.

## Rerun 3, 08 Dec 09:00: owner answers D396-D400, plus the Bulletin sweep (CRSP758, D401)
Continue on `CRSP753-ui-sync` (draft PR #919 to `CRSP744-integration`). Your last report (f84737be) listed 29 new e2e failures in 5 groups. The owner chose:
1. D396 compact chip: **keep the 28 px look; the touch guard reads the chip's 44 px hit box.** Teach the `ux touch` guard (and any unit guard) to measure the hit area the part declares (the invisible box), not the painted box. Do not grow the chip.
2. D397 chip contrast: **darken the selected compact chip's text slightly** until it reaches at least 4.5:1 in light (and check dark). Token change in packages/ui; the look stays nearly the same.
3. D398 sort control gap: **the sort control takes the normal stack gap** (`.ds-table-sort` aligned to the stack gap). Do not loosen the layout guard.
4. D399 phone cards: **names wrap** onto two lines on phone cards (LOOK219/227) instead of the ellipsis. The cut-text guard stays as it is.
5. D400 folded phone filter bar: **the page's primary action stays visible outside the Filters fold** at 360/393 px. The primary guard stays as it is.
Changes to rules or tokens go to `next-version` with a `CHANGES` entry, as before.

### CRSP758 (same agent, shares packages/ui): Bulletin look readable everywhere (D401)
CRSP757 (on main, in v0.1.75) fixed the Bulletin place bar and Help (`packages/ui/src/layouts/bulletin/bulletin.css`). Merge `origin/main` into your branch first (RELEASE-129 merged as 17196bee9, and the hotfix CRSP759 may land on main too: for `packages/ui/src/layouts/radar/Frame.tsx` keep your merged version; it already draws the prompt line only with a command field). Then, in the Bulletin look, dark and light: open every console route (the ux-routes route list), find every text that uses the primary blue (or another ink) under 4.5:1 on its background (axe colour-contrast, plus large text 3:1), and fix it in the Bulletin layout's tokens/CSS, never per page. Add the Bulletin look to the a11y spec's looks (both themes) so CI guards it from now on.

### Done means
- The 29 failures pass; no new failure against your baseline list; a11y green in Bulletin dark and light on every route.
- Console and packages/ui typecheck, lint, unit tests green; pre-push gate passed; e2e spec changes as before (full text in the PR body, never committed spec files).
- Report Status READY in its first lines; then remove docs/work in the last commit.
A second agent (CRSP767) branches from your branch to port the Overview, Machines, Runners and header screens; push your main merge first (within 20 min) so it can rebase on it, and avoid page files under `apps/controller-console/src/screens/crsp/overview`, `screens/pool`, `screens/runners`, `screens/machines` and `src/shell`.
