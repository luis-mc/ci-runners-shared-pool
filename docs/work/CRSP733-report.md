# CRSP733 report (WP-B, RELEASE-129)

READY (local checks only; no CI by lean-cycle rule).

Routes: `/runs/:runId` (+`?attempt`, `?job`), `/jobs/:id` (+`?line=step:line`), kept `/runs/checks/:sha`.
Kept features: one collapsed "More" section at the end of each page (`RunMore.tsx`, `JobMore.tsx`).
Pending seams (undefined until CRSP728 joins): run-wide log search, disk written, machine load at start, runner prepared.
WP-D: do NOT delete `jobs/RunPanes.tsx`, `WhyItWaits.tsx`, `DebugCard.tsx`, `runWords.ts`, `jobWords.ts`, `words.ts`, `runBasis.ts`, `insights/JobInsights`, `repositories/layerStep`, `runs/*Dialog`. Old `jobs/RunPage` and `jobs/JobPage` can go.
Tests: RunPage 9, JobPage 5, checks 18, design guards (action-bar, no-app-css, raw-controls, native-scrollbars) green; tsc, eslint clean. design-system-follow raw colours and crsp518-parts are WP0's.
