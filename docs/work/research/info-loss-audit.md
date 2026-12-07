# Info-loss audit: current console (origin/main) vs LOOK122 prototype

Source: console code at origin/main (extracted read-only to scratchpad/console-main); prototype at scratchpad/look119/wt/apps/ci-run-prototype/src. The live API returned 401 without sign-in, so this audit is from code only.

Already being handled (D214-D216), so listed only briefly: the machine page (Key numbers, Disks, Jobs over time) and the repo page (hosted fallback, image profile, extra packages).

## 1. Page map: what each page drops

| Console page | Prototype page | Dropped useful items | Severity |
|---|---|---|---|
| Doctor | Doctor (doctor6) | The check list comes from the server (about 70 checks: webhook, repo vars, fallback, orphan runners, registrations, logon, crash files, cache/vm/kvm, base image, workflow labels); the prototype has a fixed list of 14. The two runner-removal fixes (GitHub-only runner, crsp-only record) are gone. Each problem loses its detail, target, fix command and "needs admin" mark. Leftovers lose their per-item size, reason and result | high |
| Shell (every page) | Header | The banner "Windows runner service did not start" with a Start button; the "Needs you n" count; the update banner | high |
| Settings > Updates | Settings: 2 rows (window, channel) | Current and available version, notes, progress, Cancel, failure and retry, log, Look and Install now. Also the per-machine version table with "update this machine", Restart service, Import installers (offline) and Remove crsp | high |
| Settings > Access | "Users" text box | Roles (Viewer/Admin), added by and when, last sign-in, Edit role and Remove. The text box is a security regression. Linked trays are also gone | high |
| Settings > Networking (webhooks) | none | Webhook health, public address, last delivery, real webhooks on or off | high |
| Settings > Data, notifications | "Notices" 3-way choice | The channel list (email, webhook, desktop: target, events, lowest severity, last test, Test, Delete) and the SMTP and webhook add form | high |
| Setup > Machines, Setup > Machines > id | Setup > machine | Stop new jobs and Resume, Restart service, Remove from pool, Recovery. The held-drain view (the job, its time, Wait longer). Per-machine limits: mem, CPU, slots, finish time, hook wait, free disk to keep, allowed backends with the untick warning, pool size with .wslconfig, the "when it works" schedule (battery, CPU cap, paused until), Docker disk compact policy | high |
| Setup > Runners, Setup > Runners > id | Runners | Failed, offline and unmanaged states with reasons, and their single fixes (Register again, Start, Remove, Delete registration, Replace) | high |
| Setup > Pool (repositories) | Setup > repo | Turn off, Repair and "why it is off". Rules: runner type, public forks, labels and groups, max parallel, priority. Repo facts: vars status, last webhook, webhook vs polling. Stuck runs "Run again", rollout step, per-job sizes | high / medium |
| Setup > machines > ready (GetReady) | Doctor "Docker not running" (no fix) | The wizard that finds and installs missing dependencies | high |
| Analytics > Suggestions (DoNext, Finding, ActionWizard) | Suggestions | The review step (what, setting, now, after) before Apply. The finding page: what was measured, steps, estimate, first and last seen, Hide 7 days. Confidence and "who decides", repo filter, digest | high / medium |
| Pool > Jobs | none (Now keeps 15 min) | Job history: search, filters, group by, CSV export. Analytics links point into Now and find nothing | high |
| Help | Help (help6) | Wrong facts: timeout (360 min vs real 30 per job / 45 per run with Stop, Cancel, Extend); queue order (oldest first vs real priority, PRs and default branch, fair share, wait); labels (runs-on vs CRSP_RUNS_ON_* variables). Guides on runner types, sizes, admission, reservation, gating, routing, timers | high (wrong) / medium |
| Pool > Queue Analysis | none | Start order, place, expected start, labels, reservation | medium |
| Analytics > Insights | Analytics overview | Waiting now, slow end of the wait with its week-over-week change, pass rate trend, pool busy, busiest repos, failed out of all, waits by runner label, runner timeline | medium |
| Analytics > Insights tabs (Tests, Guardrails) | flaky count only | Slowest, Flaky, Duplicated, No-assert tables; the "formats we read" note; guardrails G1-G7 with sparkline | medium |
| Analytics > Charts | Charts | Forecast vs actual (aim about 80%), CPU per machine today, run time per day; CSV export of daily summaries | medium |
| Settings > Data, backups | "backup daily" text | Back up now, backup list, last restore drill, backup time, keep days | medium |
| Settings > Pool, overflow | "Cloud overflow" choice | Targets (hosted, EC2), caps per repo and total, monthly budget, price, money used this month, where jobs go now | medium (D215) |
| Settings > Pool, Budgets | none | Ask first or Automatic for new machines, drain time, slot sizing, fair share, the no-runner wait | medium |
| Settings, savings rates | none | Prices behind the Savings figures | medium |
| Settings > Networking | "Network ports" | Listening now vs after restart, controller address, sign-in callback step | medium |
| Settings > Access, App key | none | Replace the GitHub App .pem | medium |
| /notices | none | 30-day notice history | medium |
| Setup > Size and backends | Sizes | Demand (wait by label set with 1 to 4 more slots), per-machine slots in use, backend version, "allowed on N of M", cost table | medium |
| Setup > Images and caches | Images (sizes and Clear) | Cache hit rate, shared budget, on or off per kind, warmth per repo. Built images per machine with failed state. Registry (budgets, frees X, pulls, mirror, replace). Downloads (offline files, import) | medium |
| Setup > Machines > add | Add machine (one command) | "Add this PC", SSH with host key, installer download, join-code expiry | medium |
| Setup > Pool (App and orgs) | fixed repo list | Repos not on the pool, App install on more repos, org pools | medium |
| Setup > Summary | Setup header | Pool name and Rename, persistent vs ephemeral counts, pool CPU and GiB, GitHub connected | medium |
| Savings, Compare, Run elsewhere | kept, thinner | Split by system, custom range, rate source, unpriced count; compare against a non-pool repo; runner, labels and result on rows | low |
| Settings, minor | none | Retention extras, insights update period, metrics (Prometheus, OTel), config export and apply, audit search and Result column | low |
| Runner page | none | Created time, listener gate, dependency cache and Clear | low |

## 2. Where each high and medium item should live

- **Doctor:** keep the server-driven check list and take only the "problems first" layout. Add the runner-removal fixes as "Fix it" rows with a confirm. Each problem gets a Details fold (target, command, admin). Leftovers get per-item results.
- **Frame:** a "Needs you n" count and the runner-service-start banner with Start in the header. One update status line that opens Updates.
- **Settings > System > Updates:** its own page. A pending, failed or running update first, with Install, Cancel and Retry. Then machines on an old version, with Update. Notes, log, restart, import and remove go in folds.
- **Settings > System > Users:** a list with role, last sign-in, Edit and Remove. Linked trays fold here.
- **Doctor webhook check:** show the last delivery time. Put the address in Advanced.
- **Settings > System > Notices:** opens a channel list with Test and Add. The recent-notice history folds under it.
- **Setup > machine:**
  - Problems first: Recovery, a held drain, an unticked backend, "CPU cap failed".
  - A folded "Machine actions" pane: Stop and Resume, Restart, Remove.
  - A folded "Limits and schedule" pane.
- **Broken runners:** sort first on the machine page, with the reason and one fix button.
- **Setup > repo:**
  - Repair as the fix in "Checked live".
  - Folds for "Rules", "Stop using the pool", job sizes and rollout.
  - Stuck runs only when there are any.
  - Vars, webhook and polling as rows in "Checked live".
- **GetReady wizard:** opened by the Doctor "Docker" fix and by Add machine step 3.
- **Suggestions:** a review fold (now, after) before Apply. A Details fold with the measurement, steps and Hide. Confidence as a word on the row.
- **Now > History:** search, with filters folded and CSV export. The Analytics links land here.
- **Help:** fix the three wrong facts before the port. Fold the guides under "How crsp decides".
- **Queue:** place and expected start on each waiting row in Now.
- **Analytics:**
  - Pass rate and pool busy as top tiles.
  - Waits by label folded under "Waiting why?".
  - Tests and Guardrails as a folded row, or on the repo page.
  - The three charts and CSV export under Charts.
- **Backups:** Settings > System row showing the last backup state, then its own page.
- **Cloud overflow page:** money used against budget first, caps folded (D215).
- **Advanced rows:**
  - Budgets and new machines
  - Savings rates (also linked from Savings)
  - App key replace
  - Metrics
  - Export and apply setup file
  - Insights period
- **Network ports page:** show "listening now" vs "after restart", the controller address and the sign-in callback step.
- **Size and backends:** Demand folded, one line per machine, the cost table.
- **Images and caches:** a failed build as a problem. Folds for cache stats, Registry and Downloads. Registry over budget goes to Doctor.
- **Add machine step 1:** choices for this PC, command, SSH and installer, with the code expiry shown.
- **Repo picker:** every repo the App sees, with "install on more". Org pools under More setup.
- **Setup header:** pool name and counts. Rename goes in Settings > Pool.

## 3. Safe to drop

- Old /settings/<old> redirect addresses and the plan id in the address: navigation only.
- The tab Save bar: replaced by one page per setting.
- Update step weights, "Took" and "Jobs stopped: 0": noise once there is a stage line.
- Layout previews in Look: cosmetic.
- Separate ranges on Charts and Savings: one shared range replaces them.
- Doctor area cards and the Setup Summary's three cards: the new pages show the same.
- The separate turn-on wizard pages: the per-repo add flow replaces them, provided Turn off and Repair come back.
- The Help "Where things are" table: the new menu makes it moot.
- Runner list filters and search: grouping by machine covers a small pool.
- "Last changed by" on a setting: the audit log covers it.

## 4. Could not check

- Live values: the API answered 401 without sign-in. Unknown which features this pool actually uses (registry, org pools, listener gate, EC2 overflow).
- Not opened: the internals of the @crsp/ui lifecycle parts (UpdatesCard, FleetRows); the registry image and replace pages, skimmed only; the WhatNow pane, the public-repos step and the missing-layer step; the insight panes on the job, run and repo pages; Overview's best-next-change line.
- Not routed: pages5.tsx lists network, metrics, webhooks, App key, config as code and backups, but main.tsx does not route it.
