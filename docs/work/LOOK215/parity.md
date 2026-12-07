# LOOK215 parity: console Analytics and Settings features, and where each lands in the prototype

Source: apps/controller-console/src/screens/{analytics,settings} on origin/CRSP724-integration.
"More" = the folded shared Pane ("More", `fold`) at the end of the page (no `MoreSection` component exists in packages/ui or the prototype; the folded shared Pane is used in its place).

## Analytics (/analytics and sub-pages)

| Console feature | Prototype place |
|---|---|
| One range for all pages (1/7/14/30/90 d, default 14) | FilterBar "Range" on every Analytics page (store.range, 24h/7d/14d/30d/90d) |
| Tiles Pass rate, Pool busy | /analytics StatGrid (with Saved, Could save) |
| Slower? repo trend x% slower/faster | /analytics Table "Slower" (repo, change, median, TrendBars) |
| Waiting why? label table + slow-end chart | /analytics BarList "Waiting why"; label Table in a row detail |
| Runner or code? failed jobs by cause | /analytics BarList "Runner or code" |
| More analytics rows (Suggestions, Savings, Run elsewhere, Queue) | sub-page tabs + More |
| Suggestions ranked, Details, Show, Hide | /analytics top "Suggestions" Table with one action each; /analytics/suggestions full list with FilterBar |
| Suggestion page: measured table, steps, review, Not now/Hide | /analytics/suggestions/:id (FactGrid, Steps, Apply, Hide) |
| Savings tiles (today, saved, minutes, jobs), by repo, by machine, rate notes | /analytics/savings StatGrid + Table with FilterBar (By repository / By machine), rate line folded |
| Compare: repo select, run-time chart, job table, would cost | /analytics/compare FilterBar repo + TrendBars + Table |
| Charts: jobs, run time, wait, CPU/memory, busiest hours, forecast vs actual, Export CSV | /analytics/charts shared TrendChart/Heatmap in CardGrid 2; Export in FilterBar extra |
| Elsewhere: jobs that left, reason, Move/Keep, Change Cloud overflow | /analytics/elsewhere Table with cost, row action Move to the pool / Keep on the pool, link to Setup > Shared services > Cloud |
| Insights: Waiting now, wait p90, Runner timeline | Waiting now in /analytics StatGrid; runner timeline lives on Runs/Jobs (redone); link in More |
| Failures: rate by workflow, flake rate, open latest failed | /analytics/failures (runs7, unchanged, already redone in LOOK142); link in More |
| Tests pane (slowest, flaky, duplicated, check nothing) | /analytics More (TestsPane, unchanged) |
| Guardrails pane (7 rules, 8-week trend) | /analytics More (GuardrailsPane, unchanged) |
| Queue analysis | More: link to Setup > Machines (load bars stay there only, D327) |
| Finding / ActionWizard | Suggestion page Apply (review Now/After) |

## Settings (/settings)

| Console setting | App-wide? | Prototype place |
|---|---|---|
| Look (layout, theme, text size, mode) | yes | Settings > Appearance and sign-in |
| Stay signed in | yes | Settings > Appearance and sign-in |
| Users (login, Viewer/Admin, add/remove) | yes | Settings > Appearance and sign-in |
| Sign-in address | yes | Settings > Appearance and sign-in |
| Update window, look for updates, update review | yes | Settings > Updates (installed version, Update action; top-bar version opens it) |
| Update channel | yes | Settings > Updates |
| Notices (desktop, email, webhook, test send) | yes | Settings > Notices and history |
| Keep job history, insights cadence | yes | Settings > Notices and history |
| Log retention | yes | Settings > Notices and history |
| Audit log | yes | Settings > Notices and history action, /settings/audit (shared Table + FilterBar) |
| Network ports | yes | Settings > Advanced |
| Backups (time, keep N, Back up now) | yes | Settings > Advanced |
| Config export / apply | yes | Settings > Advanced |
| CLI tokens | yes | Settings > Advanced |
| Metrics address | yes | Settings > Advanced |
| Tray links | yes | Settings > Advanced |
| Memory / CPU jobs may use | no | Setup > Machines "Default settings" and the machine page (one place each, removed from Settings) |
| Public repositories | no | Setup > Pool configuration, SettingRow |
| Pool name and Rename | no | Setup > Pool configuration, SettingRow |
| Job timeout, Queue order | no | Setup > Pool configuration, SettingRows |
| Cloud overflow | no | Setup > Shared services > Cloud (unchanged) |
| Budgets, savings rates | no | Setup > Pool configuration (budgets in its panes); savings rates line on /analytics/savings |
| GitHub App key, webhooks | no | Setup > Shared services > GitHub App (/settings/shared/github, its own page now) |
| Agent installers | no | Setup > Machines > Add a machine (unchanged) |
