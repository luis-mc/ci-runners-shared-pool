# CRSP412 report (try 2): console UX review

Status: READY (2026-11-29). Branch CRSP412-ux-review.

## What was done
- Mocked the 18 endpoints the e2e mock did not answer (review-fixtures.ts, PR body only).
- Visited 68 routes of App.tsx (tabs, detail pages, wizards) at 360, 393 and 1300 px in Terminal Green dark, Phosphor light and Tokyo Night dark (612 screenshots), with DOM layout guard, ux-guards measures and axe. Looked at every screenshot.
- Final build: 0 layout findings, 0 axe serious/critical, 0 page errors.

## Findings
| # | Route | Width | Theme | Rule | Screenshot | Result |
|---|---|---|---|---|---|---|
| F1 | /analytics/compare | 360, 393, 1300 | all 3 | UX-6, CORE-7 | `analytics_compare__*` | Fixed: before the first run an empty state says what will show, no big blank area |
| F2 | every page (header) | 360, 393 | all 3 | UX-69 | `root__*__360` | Fixed: the Commands key hint hides under 600 px, the header fits one line |
| F3 | /, /setup (Summary), /doctor, /analytics/insights | 1300 | all 3 | CORE-7 | `root__*__1300`, `doctor__*__1300` | Fixed: card and stat grids auto-fit, no empty columns on the right |
| F4 | wizards (/setup/machines/add, /setup/pool/change, ...), /analytics/finding/1 | 360, 393 / 1300 | all 3 | component 4, component 75 | `setup_machines_add__*`, `analytics_finding_1__*` | Fixed: wizard steps wrap on one row at phone width; numbered steps (`ds-numsteps`) are one step to a row at 1300 |
| F5 | /setup/pool (groups) | all | all 3 | UX-6, UX-4 | `setup_pool__*` | Fixed: empty groups say what they mean; an empty group shows no locked Turn off |
| F6 | /setup/machines/1, /setup/machines/add, /settings/themes | 1300 | all 3 | CORE-7, component 43 | `setup_machines_1__*__1300` | Fixed: Mode/CPU, OS/join, Graphs/Text size/Mode side by side in a FieldGrid. Choices inside one list in one row: **proposal UX-100** (next-version) |
| F7 | /setup/pool/change?to=on (nothing chosen) | all | all 3 | UX-4 | `setup_pool_change__*` | Fixed: Turn on is off and says "Tick the repositories in Pool setup first." |
| F8 | /setup/images | all | all 3 | UX-4, UX-38 | `setup_images__*` | Fixed: action bar status says what Add runners uses |
| F9 | /notices | 360, 393 | all 3 | UX-14, UX-10 | `notices__*__360` | Fixed: each summary said once per row, no glued words; a long status word ("Held for the hourly summary") wraps inside the Sent cell |
| F10 | every edit bar (/settings/*) | all | all 3 | UX-38 | `settings_repositories__*` | Fixed: "Nothing has changed" said once (Cancel has no reason), bar shorter at phone width |
| F11 | /settings/audit | all | all 3 | UX-71, component 29 | `settings_audit__*` | Fixed: Export is a quiet toolbar button, not a primary outside the action bar |
| F12 | /settings/networking (Overflow), /settings/data (Metrics), /analytics/compare | all | all 3 | component 43 (field-row) | `settings_networking__*`, `settings_data__*` | Fixed: no FieldGrid row mixes widths (Label above the number grid, Collector/Push every stacked, Compare one field per row) |
| F13 | /settings/data | 1300 | all 3 | component 43 | `settings_data__*__1300` | Fixed: the number box no longer stretches to the choice list height |
| F14 | /settings/themes | 360, 393 | all 3 | UX-10 | `settings_themes__*__360` | Fixed: theme previews span the card at phone width, sample button stays inside |
| N1 | /settings/updates | all | all 3 | UX-71 | `settings_updates__*` | Not changed: "Look for updates" primary inline; UpdatesCard is owned by CRSP411 (PR #517) |
| N2 | /settings/evidence, /settings/backups | 1300 | all 3 | CORE-7 | `settings_evidence__*__1300` | Not changed: sparse two-column tables; no current rule breached |
| N3 | /analytics charts | 360 | all 3 | UX-51 | `analytics_charts__*__360` | Not changed: two-line card title is accepted by UX-51 |

Axe: no serious or critical violations on any route. Page errors: none. Layout measures (scroll, edges, overlap, cut text, glued words, ...) on the final build: 0.
