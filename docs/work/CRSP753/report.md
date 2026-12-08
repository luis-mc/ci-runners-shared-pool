# CRSP753 report: shared UI package synced with the review build (D393, RELEASE-131)

Status: in progress. Branch `CRSP753-ui-sync` from `origin/CRSP744-integration`.

## Steps
- [x] Setup (Node 24.23.0, pnpm 10.34.5, gitleaks 8.30.1, golangci-lint 2.15.0, docs scripts db9a623).
- [ ] 1. `packages/ui` from `origin/LOOK145-review-1207` (own first commit).
- [ ] 2. Console builds: typecheck, lint, unit tests (`packages/ui`, `apps/controller-console`).
- [ ] 3. Local e2e slices (ux-routes, design-layout, a11y); spec fixes in `docs/work/CRSP753/specs.patch`.
- [ ] 4. Docs: design-system `CHANGES` entry, change note on the console look feature.

## Findings for the owner
- The review build forked from the console at RELEASE-101 (merge base 3f750d9d). Since then the console made 31 commits to `packages/ui` (RELEASE-118 design system v5 port, CRSP724, CRSP737, CRSP738, CRSP740, CRSP742 fixes); the review build made 49. Taking the whole package from the review build undoes the console's 31 in `packages/ui` and deletes 50 files, among them `src/layouts/visuals.ts` (the `@crsp/ui/visuals` export used by the console's Now, Jobs live and Runs live pages), `LogViewer`, `Jobs`, `StepList`, `RowList`, `InlineConfirm`, `HeaderParts`, `Freshness`, `RangeControl`.
- `packages/ui/package.json` on the review build pins older versions (react-router-dom 7.18.5, vitest 5.1.0, @types/react 19.3.0, @vitejs/plugin-react 6.3.0, user-event 14.6.12) than the console and `apps/web` (react-router-dom 7.18.7). Two react-router-dom copies would give the package and the app different router contexts. Kept the console's newer pins; took the review build's `exports`.
