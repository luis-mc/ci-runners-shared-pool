# CRSP742 report: finish RELEASE-129 (CRSP738 + Help port), owner decisions D368-D371

Branch `CRSP742-r129-finish` (from CRSP738-r129-e2e, merged CRSP740-help-port). Status: in progress.

## Step zero
- Setup done (Node 24, gitleaks 8.30.1, pnpm install, hooksPath, docs scripts).
- Merged CRSP740-help-port. Conflicts: Help.tsx/Help.test.tsx (took the port, then moved its links to today's addresses through `screens/crsp/common/paths.ts`); components.md/content.md (kept both); Docs layout renumbered 129 -> 137 (129-136 are the CRSP724 parts), its CHANGES entries C11/C12 -> C25/C26; generated docs rebuilt.

## Steps
(updated after every step)
- Step zero pushed; draft PR #911 to CRSP724-integration.
- CRSP738's own spec edits (fix table class (b)) never left its sandbox: no branch or patch holds them. They are being redone here against today's pages.
- Specs: r129 patch commit 2 applied with `git apply` (no commit), CRSP741 specs.patch applied 3-way; conflicts in design-layout (tab-row list: /pool/repositories, /pool/configuration, /pool/shared; Help has no tab row now), help.spec (Open Repositories goes to /pool/repositories), ux-guards-selftest (CRSP741 cases kept).
- D370 done: Navigation.tsx, Down from a list search goes to the first row; UX-57, component 38, C28.
- Jobs history autofocus (component 67): FilterBar `search.autoFocus`; C29.
- D371 done: perf.spec live-event test watches the Jobs now card's running count after a `job.started` event: 3/3 perf pass locally.
- Sandbox: Playwright 1.65 wants chromium 1255; a scratch PLAYWRIGHT_BROWSERS_PATH links 1255 to the 1243 build.
