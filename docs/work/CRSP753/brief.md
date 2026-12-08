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
