# LOOK146 owner questions (port round 1)

Each question has a recommendation. Briefs follow the recommendation until the owner answers; a task that depends on an answer names it (plan.md). Ids: X cross-cutting, N Now/History/header, R run and job pages, M machines, D Doctor/Settings/Help, A Analytics, S Setup.

## Cross-cutting

- **Q-X1 Prototype pin.** The four prototype PRs (#770 LOOK137, #772 LOOK141, #773 LOOK142, #786 LOOK138) are merged only in `LOOK145-prototype-review`. Recommendation: pin `LOOK145-prototype-review@073bf500` as the one parity source (P2), close the four draft PRs, and change the prototype only through a new LOOK task.
- **Q-X2 Old addresses.** Owner rule: no redirects. But `/` (bookmarks, tray, CLI) and run/job links already posted in GitHub comments and notices (`/pool/runs/:id`, `/pool/jobs/:id`) would break. Recommendation: `/` and `/pool` open Now (index route, not a redirect page); `/pool/runs/:id` and `/pool/jobs/:id` redirect once to the new addresses; every other old address (`/pool/live`, `/pool/queue`, `/pool/jobs`, `/setup/summary`, `/setup/machines`) answers Not found.
- **Q-X3 Overview leftovers.** Overview has parts the prototype does not show: TopFinding, HowCrspWorks, app-gone / device-flow / hosted-fallback / first-run banners, savings tiles, timer alert, untracked-busy notice, best next change, next to start, Routing labels, Jobs over time, empty "No machine in the pool yet". Recommendation: banners stay shell banners on every page; timer alert and untracked-busy become banners on Now; savings and best next change go to Analytics; routing labels become the waiting line on Now plus a Doctor finding; Jobs over time stays in visuals that have it; HowCrspWorks goes to Help; the empty state becomes Now's idle state.
- **Q-X4 Queue analysis.** Owner (04 Dec) made it an Analytics More row; the prototype has no page. Recommendation: keep the page, address `/analytics/queue`, More row "Queue analysis"; `/pool/queue` answers Not found.
- **Q-X5 "Runners" or "slots".** Prototype: "2 of 4 runners busy", "{n} free runners on {m} machines". Console: slots (UX-92, HelpTerm). Recommendation: keep "slots"; parity lists this as an accepted difference, and the prototype words are fixed in a later LOOK task.
- **Q-X6 Live job log.** GitHub serves a job's log only after the job ends; the prototype follows a live tail. Recommendation: (b) first: show the GitHub log after the job ends and "The log is ready when the job ends" while it runs (P6, P21); a live tail from the agent is a later task, because redaction must be proven first.
- **Q-X7 Release size.** Nine releases, 41 tasks. Recommendation: keep one area per release; Releases 2 and 3 overlap (P12-P15 start after Release 1).
- **Q-X8 Templates beyond the six.** `packages/ui/src/layouts/screens/` also has `jobs`, `pool`, `run`, `runner` templates. Recommendation: retire all of them in P41 (one page body in all 16 layouts), not only the six named on 04 Dec.

## Now, History, header

- **Q-N1** Where do the dropped Overview items go (TopFinding, HowCrspWorks, App-gone / Device Flow banners, savings tiles, TimerAlert, untracked-busy notice, BestNextChange, NextToStart, Routing labels table, Jobs over time chart, "No machine in the pool yet" empty state, hosted-fallback banner, first-run banner)? Recommendation: first-run, app-gone, hosted-fallback, paused-live stay as shell banners on every page (they are banners already); TimerAlert and untracked-busy become banners on Now; savings and BestNextChange move to Analytics (other agents); Routing labels and Queue Analysis reasons become the waiting line on Now and a Doctor finding; Jobs over time lives in the visual page of layouts that have it (mission) and in Machines; HowCrspWorks to Help.
- **Q-N2** Is Queue Analysis (Reservation pane, filters Room/Reserved/None, ReservationCharts) dropped? The prototype only keeps a one-line queueLine per waiting job. Recommendation: drop the page, keep reservation and "no runner fits" as a "Needs you" row in the waiting job line and in Doctor; keep `queueWords.ts` words.
- **Q-N3** Bare `/`, `/pool`, `/pool/jobs`, `/pool/live`, `/pool/queue`, `/pool/runs/:id`, `/pool/jobs/:id`: redirect or 404? The console says no redirects (oldPaths.test.ts) but the prototype redirects `/pool/runs/:id`, `/pool/jobs/:id` and `*`. Recommendation: `/` and `/pool` go to `/pool/now` (index), run/job old addresses redirect once (they live in external GitHub comments and the CLI), other old pool tabs 404 via NotFound; update oldPaths.test.ts allow-list.
- **Q-N4** Layout-specific tab name: is the visual tab in the tab row for every layout, with a per-layout name? Recommendation yes as in the prototype, name from the layout registry.
- **Q-N5** Runners or slots in words: prototype "{n} free runners on {m} machines", "2 of 4 runners busy"; console uses slots ("Slots 2 of 4", `HelpTerm slot`). Recommendation: keep "slots" (the console term, UX-92), change the prototype strings.
- **Q-N6** Run title, actor and PR title need controller changes (task 2). If the owner does not want a webhook-field change: show "{workflow} · #{run} · {branch}" instead. Recommendation: implement display_title and actor; they are in the webhook payload already.
- **Q-N7** History paging: Pager with page numbers (prototype, 15 per page) versus the console's "show more" step of 25 with cursor. Recommendation: keep "show more" (cursor API), drop the Pager.
- **Q-N8** Header update line always visible ("v0.1.28, up to date. Updates") versus banner only when needed. Recommendation: follow the prototype; keep the banner only for ready-to-install and failed states with the Update and Not now buttons.
- **Q-N9** Needs you count in the header for all layouts (prototype) versus only layouts with `headerNeeds`. Recommendation: all layouts, as a link to /doctor.
- **Q-N10** History in 90 days with search over server data needs `q` on the controller (task 3). If deferred, keep the console's filters and show the SearchBar as client-side over the loaded page only. Recommendation: do the server work, a client-side search over a partial page misleads (CORE-3).
- **Q-N11** "Failed, last 15 min" on Now: fixed 15 minutes constant or the console's configurable range? Recommendation fixed, as in the prototype.
- **Q-N12** Upcoming (not yet queued) and skipped job rows exist in the prototype data model but the controller never sees upcoming jobs. Recommendation: drop upcoming, hide skipped (as RunBlock already does).

## Run and job pages

- **Q-R1** Where does the live log come from? GitHub's REST log is complete only after the job ends; the proto follows a live tail. Options: (a) agent on the pool machine streams the runner's job output to the controller (new, secret redaction risk, storage), (b) show GitHub's log after the job and "log available when the job ends" while running. Recommend (b) first, (a) as a later task, since only pool-run jobs can be tailed and redaction must be proven.
- **Q-R2** Needs more App permissions: `actions: write` (already optional), plus `checks: read` (annotations, commit checks), `actions: read` (logs, artifacts; probably granted), `administration: read` (required checks), `pull_requests: read` (PR number/title). Recommend asking through the existing optional-permission grant flow, one grant card per feature, and degrading to "not available" text when absent.
- **Q-R3** Job summaries and cache hits per run have no GitHub REST source. Recommend dropping both from the first port (keep the panes out), unless parsing the finished log is accepted.
- **Q-R4** Re-run scope "One job": GitHub re-runs one job plus its dependents. Recommend keeping the proto text "The jobs that need this one run again after it."
- **Q-R5** Prototype paths for the run list/Now links: should `/pool/now/runs/:id` take the GitHub run id (console today) while the prototype demo uses a small crsp id? Recommend GitHub run id for runs and crsp job id for jobs, and `?attempt=` kept.
- **Q-R6** Drop of console features the prototype does not show: attempt Tabs, Forecast, History of this job, Project and code, Savings pane, Mission Control run board, DebugCard. Recommend keeping attempts Tabs (or an "Earlier attempts" line), History and Forecast inside a folded Pane, and DebugCard as is; retire Mission Control board only with the Layout area.
- **Q-R7** Notices screen: the proto keeps it under `/pool/runs7/notices` with design copy ("How crsp decides"). Recommend the real address stays `/notices`, keep the existing table, add the two run notice types, and drop the explanation panes (move the words to Settings > Notices help).
- **Q-R8** Failures page entry: the prototype has no nav item. Recommend a tab "Failures" in Analytics (after Insights) and a link from the Now run-failure message.
- **Q-R9** Run states: proto has `cancelled` and `queued` ("not queued yet") per job while the API has state+result. Recommend deriving in the console (`words.ts`) with no API change.

## Machines

- **Q-M1** Crumbs and tab name: the prototype page lives under "Now" (crumbs "Now > name") while its table lives under tab "Machines". Recommend "Machines > name" (crumbs match the tab); the prototype crumbs read as a leftover.
- **Q-M2** Uptime history: the console shows 24h/7d/30d uptime and "took no job" periods on Setup's machine page; the prototype shows none. Recommend keep it on the Setup page (prototype Setup "Limits" keeps it unspecified) and add one fact row "Uptime (7 days) 99.4%" on the Pool page, linking to Setup.
- **Q-M3** Layout-specific machine screens (`layout.screens.runner`, Bulletin boards): the prototype has one page for every layout. Recommend retire them for this page (big code saving, matches "looks exactly like the prototype").
- **Q-M4** Runners table (Runner, Type, Size, Doing now) vs the prototype's grouped runner lines: recommend the prototype lines plus a link "Manage runners" to Setup; the Job stats runner table already holds per-runner numbers.
- **Q-M5** "Reconnect via another machine" does not exist in prototype, console or API. Recommend drop it; add only "Try to reach it again" (backend task 7).
- **Q-M6** Machine actions on the Pool page: the prototype has none (Setup only, per the console note "To change a machine ... go to Setup"). Recommend keep it so; only "See it in Doctor" and a link "Manage <machine>" to `/setup/machines/:id`.
- **Q-M7** Restart: one button (prototype) vs the console wizard. Recommend the wizard (it waits for running jobs); only copy the words.
- **Q-M8** "Expected back HH:MM" for an offline machine is a demo forecast; the controller cannot know it unless a restart window is planned. Recommend show it only for planned restarts/updates (`state_reason` kind) and omit otherwise.

- Planner note on Q-M5: the controller already has a `reconnect_via_peer` Doctor fix (`internal/doctor/fixes/actions.go`); per the 04 Dec decision it appears as a Doctor "Fix it" row (P23), not on the machine page.

## Doctor, Settings, Audit, Help

- **Q-D1** Disk fix confirm: server marks `clean_disk` destructive (needs `confirm`); proto has no confirm. Recommendation: ask first in the row (text: what goes, "Clean up now" danger-free primary), because it deletes images and build cache.
- **Q-D2** Windows Docker Desktop: agent can never start it from the service. Recommendation: controller shows no button there (manual steps first, open) rather than a button that fails.
- **Q-D3** Flaky-test row ("Re-run the failed job"): needs GitHub App `actions: write` and a `job.flaky` check that does not exist. Recommendation: drop it from T19 and keep "Re-run" on the job page.
- **Q-D4** Webhook "Send a test delivery": no server action. Recommendation: build `send_test_webhook` (small) since the proto and "Fix a problem" rely on it; else show manual only.
- **Q-D5** Update channel row: proto still has it; console removed it (D194). Recommendation: keep removed, delete it from the proto.
- **Q-D6** Join token in Help "Add a machine": proto shows a literal install command with a token. Recommendation: do not port; keep "Follow the steps it shows".
- **Q-D7** Checks pane grouping: proto 6 groups vs console 7 areas by check prefix. Recommendation: keep the console's 7 areas (server owns the check ids), rename the proto groups.
- **Q-D8** Confirm pattern for runner-removal fixes: proto inline Message with danger button; console Ask card. Recommendation: keep the Ask card (console-wide, UX-9/UX-62).
- **Q-D9** Audit sentence for Doctor fixes: server says "on a machine", proto names the machine. Recommendation: include the machine name in `{note}` or the target; change `internal/audit/words.go` in T4.
- **Q-D10** Settings old-address `<Navigate>` redirects vs "the console has no redirects" (serverLinks.ts). Recommendation: confirm the exception for /settings old tabs (already shipped) and say so in sections.ts.
- **Q-D11** Fix all: run in sequence or parallel? Recommendation: sequence, skip confirm ones, stop on the first failure and say which.

## Analytics

- **Q-A1** More rows for Insights, Tests, Guardrails, Finding pages, Queue analysis: the prototype folds Tests and Guardrails into the landing page and has no Insights, Finding or Queue analysis page. Recommendation: landing keeps the folded Tests and Guardrails panes (as prototype) and the More list gets rows "Insights" (the old tiles/timeline page, simplified), "Tests", "Guardrails", "Findings" (list of finding pages, which are the suggestion details), and "Queue analysis" (link to `/pool/queue`, or put it in Pool's More list). Keep the old urls `/analytics/tests`, `/analytics/guardrails`, `/analytics/finding/:id` as redirects or as the real pages.
- **Q-A2** Range ids: prototype "24 h", owner "1 d". Recommendation: send `days=1`, label "24 h" button text but state "1 day" in the sentence; or label "1 day" consistently. Choose "1 day".
- **Q-A3** Where the shared range lives. Recommendation: URL search param `?days=14` so reload and links keep it, default 14 and omitted when 14, one hook; also remember the choice per viewer in localStorage.
- **Q-A4** Repository filter chips on Suggestions: prototype drops them. Recommendation: drop (the lead and the list are short); keep only if the findings list passes ~15 rows.
- **Q-A5** Weekly digest (`listInsightDigests`): prototype has none. Recommendation: move to the "Insights" More row page; do not delete the API.
- **Q-A6** Words: test report formats ("JUnit XML, Go test JSON, Vitest and Playwright JSON reports" vs console "JUnit, Playwright, vitest, go test, nextest and TRX") and guardrail names must be one list in `content`. Recommendation: use the console's longer, true format list and the guardrail names from `insights/words.ts`; update the prototype copy, not the console.
- **Q-A7** "Saves about N minutes in the range" (prototype) vs "Saves a week" (console, API estimate per week). Recommendation: keep the API's per-week figure on Suggestions ("about N minutes a week") because it is an estimate of the future, and use the range only for measured facts; do not scale per week by range as the prototype does (it makes a 90-day list look 6x bigger without being true).
- **Q-A8** Apply flow: prototype applies from the list or page with a Review disclosure; console has a wizard page with the shared wizard rules (steps, lock, Stop, busy). The design-system checklist asks wizards to use the shared wizard part. Recommendation: keep a one-step review plus Apply as in the prototype (it is a single action, not a job that can be stopped), but show the plan state (running/done/failed) from the plan API with a busy button "Applying".
- **Q-A9** Savings rates editor and custom date range: prototype shows neither. Recommendation: move the rates editor to Settings (Cloud/Advanced); drop the custom range (one range rule).
- **Q-A10** Compare auto-load vs run button (API 10/minute/user, reads GitHub). Recommendation: keep an explicit "Compare" button after choosing the repository, or auto-load only on repository change and debounce range clicks; show the rate-limit error plainly.
- **Q-A11** Charts: reservation example chart, per-machine CPU today (console) vs per-day forecast comparison (prototype). Recommendation: follow the prototype; move the reservation example to the Queue analysis page where `QueuePlan.tsx` already uses it; build the per-day forecast figures in the API (T3c) so the "within 20%" sentence stays honest.
- **Q-A12** Run failures page has no range bar and says "last 14 days" in a label. Recommendation: add the shared range bar (owner decision: every Analytics sub-page).
- **Q-A13** Prototype landing does not show Suggestions at all except as a More row, while console had Suggestions as the default tab. Recommendation: accept (owner decided the three-question landing), but add a one-line Message on the landing when open suggestions exist ("N suggestions would save about M minutes a week"), as the More row already does.

## Setup

- **Q-S1** Wizard or plain page for Add a machine, Add a repository, Add runners, Restart, Pool rename? The prototype draws plain panes; the console and AGENTS.md rules need the shared Wizard states (first run, running, paused, stopped, failed, done, done after reload). Recommendation: keep the shared Wizard for Connect GitHub, Add machine, Turn on pool / Add repository (it writes variables and may open a PR), Restart service, Registry replace, Get ready; use the prototype's inline form for Pool rename, Add runners (count + labels, with a real Review inside the pane), Stop / Remove (inline confirm).
- **Q-S2** Cloud overflow: "after N minutes of waiting" (prototype) or "no crsp machine is up, with ordered targets and caps" (console)? Recommendation: keep the console model as the engine, add the wait threshold as the first control on the page, keep AWS EC2 (the prototype's "AWS: Coming later" is wrong), keep caps in a folded pane.
- **Q-S3** "Merge it from here" on the runs-on pull request: the controller never merges (`/runs-on-pr` description). Recommendation: do not add a merge endpoint; the page says "Review it on GitHub" and watches the PR state; if the owner wants it, it is a new permission (`pull_requests: write` is already asked) and a new audit row.
- **Q-S4** First run (Connect GitHub, Pool name, Restore) has no prototype page. Recommendation: keep the console page, align only the frame and the wizard parts; do not redesign.
- **Q-S5** Org pools (`OrgPools.tsx`, `PoolGroups.tsx`) and the repository list with owners/panes have no prototype counterpart. Recommendation: keep them as folded panes on the hub's Repositories pane or on a "Repositories" link, not as a tab.
- **Q-S6** Size and backends: Cost table and per-machine pool-size cards are missing from the prototype. Recommendation: keep the Cost table as a folded pane (the repository page links to `#cost-table`) and move per-machine backends to the machine page; make the pool-wide Backends switches read-only counts until a pool setting exists.
- **Q-S7** Images: one image per system (prototype) vs one per machine (console). Recommendation: per machine in the list as today, grouped by system with the prototype's row words.
- **Q-S8** Setup sub-pages in the shell: the prototype has none (the hub's "More setup" list replaces the six tabs). Recommendation: follow the prototype; keep `/setup/summary` and `/setup/pool` redirecting to `/setup` and `/setup/repos`; `/setup/machines` redirects to `/pool/machines`.
- **Q-S9** Runners: the prototype has no runner page or table (filters, bulk delete, per-runner env/dependencies). Recommendation: keep `RunnerPage` and the table under `/setup/runners` for now, reachable from "Manage runners" on a machine, since they hold features (bulk delete, env sets, dependencies) the prototype did not drop deliberately.


## Owner answers (05 Dec 19:30-20:00)

- D233 db.env: profile service now (CRSP671) + plan a throwaway VM per job with its own engine.
- Q-X1 pin LOOK145-prototype-review@073bf500; #770/#772/#773/#786 closed.
- Q-X2 **no redirects at all**: every old address answers Not found (also overrides Q-N3, Q-S8, Q-D10 recommendations).
- Q-X3 spread as planned (N1 same). Q-X4 keep `/analytics/queue` (N2: keep page). Q-X5 slots (N5 same).
- Q-X6 **live tail now** (R1 same): the agent streams the running job's output, secrets masked, in round 1 (P6, P21 change).
- LOOK150: prototype Setup uses the console's Machines table; Add runners not folded.
- Q-X7 one area per release; X8 retire all templates; N4 per-layout visual tab; N6 build display_title+actor; N7 show more; N8 header line + banner; N9 Needs you all layouts; N10 server search; N11 fixed 15 min; N12 drop upcoming, hide skipped; R2 **ask all permissions at once**; R3 **summaries + cache hits read by the agent in round 1**
- Q-R4 re-run one job text: Keep the text
- Q-R5 run/job ids: GitHub run id, crsp job id
- Q-R6 console run extras: Keep in folds
- Q-R7 notices: Keep /notices + 2 run types
- Q-R8 failures entry: Analytics tab + link from Now
- Q-R9 job states: Add API states
- Q-M1 machine crumbs: Machines > name
- Q-M2 uptime history: Keep + one fact on Pool page
- Q-M3 per-layout machine page: One page for all
- Q-M5 reconnect via peer: Doctor fix row only
- Q-M7 restart: Console wizard
- Q-M8 expected back: Only planned restarts
- Q-D1 disk fix confirm: Ask first in the row
- Q-D2 Windows Docker start: Steps, no button
- Q-D3 flaky row: Drop from Doctor
- Q-D4 webhook test delivery: Build it
- Q-D5 update channel: Keep removed
- Q-D6 join token in Help: Don't port
- Q-D7 Doctor grouping: Wait for LOOK151
- Q-D8 confirm pattern: Shared Ask card
- Q-D9 audit names machine: Name the machine
- Q-D10 settings redirects: Remove them too
- Q-D11 fix all: One by one
- Q-A1 Analytics More rows: Yes, More rows
- Q-A2 range label: 1 day
- Q-A3 range kept: In the address + remembered
- Q-A4 repo chips: Drop; back if >15 rows
- Q-A5 digest: On the Insights page
- Q-A6 formats list: Console's true list
- Q-A7 savings unit: Per week
- Q-A8 apply suggestion: Review + Apply, show progress
- Q-A9 rates and custom range: Rates to Settings, drop custom range
- Q-A10 compare: Compare button
- Q-A11 charts: Prototype charts
- Q-A12 failures range: Add range bar
- Q-A13 suggestions line: One line on landing
- Q-S1 wizards: As recommended
- Q-S2 cloud overflow: Console + wait threshold
- Q-S3 runs-on PR merge: Offer both: Review on GitHub and Merge from crsp
- Q-S4 first run: Keep console page, align frame- Q-S5..S9 (Setup structure) held for the LOOK151 proposal (owner 19:55: Setup = Repositories + Machines/Runners, Doctor issues on their elements). LOOK152: prototype cards in console colours.
