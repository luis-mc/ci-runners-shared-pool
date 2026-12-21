# Report: compare 112, analytics and settings (branch LOOK-compare112-analytics-settings)

Status: in progress (code and tests done locally; gate and parity screens pending).

## Per slug
- analytics-queue (P): Queue and Insights are tabs of the Analytics row (Overview ... Run failures, Queue, Insights, Legacy). "Reservation" and the other queue gaps are demo data; QueuePlan is the same code as the prototype.
- analytics-insights (F): reachable from the section (tab). The prototype-side steps (its "No such job" error) are listed below.
- analytics-suggestions, analytics-savings (F/K-like): code identical to the prototype; Sort, Saves and Details show when the pool has suggestions (the real pool has 0). The detail page /analytics/suggestions/:id already exists in the console.
- analytics-compare (F): cause of "The controller did not answer in time": the comparison read up to 200 workflow runs from GitHub one after the other. It now reads eight at a time, in run order.
- analytics-elsewhere (F): cause of "this operation is not built yet": the Elsewhere reader was never mounted on the insights area (501). Mounted in apps/controller/cmd/crsp/insights_wiring.go, priced at the savings rates; Go test added. Words now say "Where jobs run" and link to it, as in the prototype.
- analytics-failures (F): console already has the empty-state words; the console-only re-run pane stays (prototype to take it).
- settings-look (P): Layout, Colour scheme, Display are three tabs (shared LookSettings part, tab in the address ?tab=).
- settings (F), settings-tab-access/updates: the Look row names layout, colour scheme and mode. Other gaps are demo data.
- settings-users, settings-metrics, settings-webhooks, settings-notices, settings-audit: the component code is identical to the prototype; the gaps (Sort, Edit, Remove, port, key, address, Export) appear only with data (users, channels, metrics on). Nothing to port.
- settings-budgets (P): memory and CPU share fields removed from Defaults for new machines, with the prototype note that a new machine's budget is set on its page.
- /settings/github: opens GitHub App key. /settings/scan-network: new Scan the local network setting (switch saved at once, ignored machines with Remove), listed under Network and jobs.
- settings-cli-tokens: already listed under Access (People and access) with the row "CLI tokens, Open"; page unchanged.
- Help article aws-two-ways ported. Overview "Pool busy" tile no longer links to /runs (now Timeline). No console link leads to /overview.

## Tests changed
Legacy, Elsewhere, Budgets, Help, SettingsList, Settings (Look tests open their tab), LookSettings (ui); new tests for the scan setting, /settings/github, the unknown-setting heading, the AWS topic, Elsewhere reader wiring.

## Prototype-side steps (not done, prototype is read-only here)
- analytics-insights: fix "Could not load the repositories. No such job".
- analytics-compare / elsewhere: take "Try again" and, for elsewhere, the Cloud overflow filter from the console (it is now removed in the console, so nothing to take).
- analytics-failures: take "Passed on a re-run" pane.
- settings: take "Stay signed in" real-data value line; settings-users take "setup" role label.
- settings-notices: take "Nowhere (I look here)".
- settings-metrics: take "Off" state.

## Gaps and notes
- Local gate cannot run the e2e step on this PC (its command uses a shell that Windows lacks); the gate is run with --skip e2e.
- docs_check G1 (generated docs/features/index.md stale) is left for the release rebuild.
