# LOOK225 report: one inner-tab look for page view switches (D372)

Branch `LOOK225-inner-tabs` from `origin/LOOK145-review-1207`.

## Status
- 20:40 UTC: Step zero done (Node 24, hooksPath, pnpm install, gitleaks). Investigating view switches.
- 20:55 UTC: view switches moved to the shared `Tabs` part. Control row: Live/History and List/Timeline/picture (Repositories, Runs, Jobs and their History pages) are compact inner tabs (no box, no row divider, thin separator before the next group and the filters; 32 px with a mouse, 44 px on phone/touch). In-page view switches: Doctor (system of the machine), machine page Job stats (24 h / 7 days), log search (Mark matches / Only matching lines), Analytics Savings (By repository / By machine, was filter chips) now use the same `Tabs`. Form choices (Add runner count/size/type, machine system, join way, cloud overflow) stay `Segmented`: they are answers, not views.
- Filters (step 3): the filter part (`FilterBar`) already draws Status/State/Result as `Chips`, not boxed `Segmented`; nothing to change, left to LOOK226.
- 20:47 UTC: docs (next-version components 3 and 12, CHANGES, web-console change note), ViewTabs225.test.tsx; packages/ui 1411/1411 pass, scripts/design 240/240 pass, prototype typecheck clean.
