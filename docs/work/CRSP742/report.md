# CRSP742 report: finish RELEASE-129 (CRSP738 + Help port), owner decisions D368-D371

Branch `CRSP742-r129-finish` (from CRSP738-r129-e2e, merged CRSP740-help-port). Status: in progress.

## Step zero
- Setup done (Node 24, gitleaks 8.30.1, pnpm install, hooksPath, docs scripts).
- Merged CRSP740-help-port. Conflicts: Help.tsx/Help.test.tsx (took the port, then moved its links to today's addresses through `screens/crsp/common/paths.ts`); components.md/content.md (kept both); Docs layout renumbered 129 -> 137 (129-136 are the CRSP724 parts), its CHANGES entries C11/C12 -> C25/C26; generated docs rebuilt.

## Steps
(updated after every step)
