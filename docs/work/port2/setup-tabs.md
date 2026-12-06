# Setup addendum (06 Dec, LOOK155, owner choice D300: three Setup tabs)

This overrides any Setup address or "no tab row" line in briefs P32-P39.

- The source of truth is the prototype on branch `LOOK145-prototype-review` (`apps/ci-run-prototype`, files `setup6.tsx`, `setup8.tsx`, `machines8.tsx`, `machine7.tsx`, `pages5.tsx`, `ui6.tsx`). Read it before you build.
- Setup has three tabs, drawn with the shared tab row: **Repositories** `/setup/repositories`, **Pool** `/setup/pool`, **Shared services** `/setup/shared`.
- Addresses:
  - Repositories: `/setup/repositories`, `/setup/repositories/add`, `/setup/repositories/:owner/:name` (today's `/setup/repos/...` moves here; P36).
  - Pool: `/setup/pool` (machines, runners and slots, sizes summary), `/setup/pool/machines/add` (P33), `/setup/pool/machines/:id` with its runners nested under it (P32), `/setup/pool/sizes` (P35).
  - Shared services: `/setup/shared`, `/setup/shared/github`, `/setup/shared/images` (P34), `/setup/shared/registry`, `/setup/shared/cloud` (P37; Settings opens it, P39).
- Every page shows one place line with "← Back to <tab>" (shared `Crumbs`, LOOK156), never a trail.
- P38 builds the `/setup` hub as the three tabs (no extra hub page), wires every route above, and makes the old Setup addresses (`/setup/machines`, `/setup/summary`, `/setup/runners`, `/setup/cloud`, `/setup/repos/...`, `/setup/github`) answer Not found. No redirects.
- Keep the e2e specs green: move a spec's address to the new one in the same branch; never rename or move a spec file.
