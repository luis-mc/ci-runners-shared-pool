# Full Progress
**CI Runners Shared Pool** · updated 09 Dec 2026, 00:32 UTC · generated from `docs/project/registry.json` by luismc-docs 2.43.0

| Running | Waiting | On hold | To do | Built | Live | Dropped |
|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| <sub>**9**</sub> | <sub>**3**</sub> | <sub>**4**</sub> | <sub>**3**</sub> | <sub>**187**</sub> | <sub>**966**</sub> | <sub>**66**</sub> |

![Live](https://img.shields.io/badge/nothing%20needs%20you-1a7f37?style=flat-square)

## Releases in flight (2)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-134
  R134 fix :done, r134p0, 2026-12-08T23:24, 2026-12-09T00:24
  R134 ci2 :active, r134p1, 2026-12-09T00:24, 2026-12-09T00:59
  R134 merge :r134p2, 2026-12-09T00:59, 2026-12-09T01:04
  R134 Live :milestone, r134m, 2026-12-09T01:04, 0m
  section RELEASE-135
  R135 agents :active, r135p0, 2026-12-08T23:55, 2026-12-09T01:32
  R135 join :r135p1, 2026-12-09T01:32, 2026-12-09T01:45
  R135 ci :r135p2, 2026-12-09T01:45, 2026-12-09T02:20
  R135 merge :r135p3, 2026-12-09T02:20, 2026-12-09T02:25
  R135 Live :milestone, r135m, 2026-12-09T02:25, 0m
```

### RELEASE-134 — Doctor and Analytics extras, settings reload fix

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**09 Dec ~01:04**</sub> | <sub>own run (not opened yet)</sub> | <sub>CI red 23:15 (~100 e2e, phone tab rows); CRSP784 ~60m, CI ~35m</sub> |

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Needs you](https://img.shields.io/badge/failed-cf222e?style=flat-square)</sub> | <sub>22:54 UTC</sub> | <sub>24m 25s</sub> | <sub>[CI run 48181370918 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48181370918 "CI run 48181370918 · pull request on CRSP764-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>22:54 UTC</sub> | <sub>0m 47s</sub> | <sub>[dev-standards run 48181370959 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48181370959 "dev-standards run 48181370959 · pull request on CRSP764-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>22:54 UTC</sub> | <sub>1m 02s</sub> | <sub>[Package run 48181370759 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48181370759 "Package run 48181370759 · pull request on CRSP764-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>22:54 UTC</sub> | <sub>1m 24s</sub> | <sub>[website run 48181370730 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48181370730 "website run 48181370730 · pull request on CRSP764-integration")</sub> |

<sub>CI as of 08 Dec 23:37 UTC · CI 4 workflows: 1 failed, 3 passed</sub>

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Fix</sub> | <sub>23:24</sub> | <sub>00:24</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci2</sub> | <sub>00:24</sub> | <sub>00:59</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>00:59</sub> | <sub>01:04</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP760`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Doctor API: crsp saw field, cause links to repositories, 3 new checks (D409)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP761`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Analytics API: Move to the pool PR, re-run data, hourly stats (D404, D405)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP762`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Find why /settings/console reloads and fix it (D413)</sub> | <sub>08 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`CRSP763`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Doctor and Analytics UI for the extras (D409, D410, D404, D405)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP772`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Console parity after RELEASE-131 (merged into RELEASE-134, D433)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP773`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Retire console screens the port replaced (redo of stale #894 on RELEASE-131)</sub> | <sub>08 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`CRSP777`</sub> | <sub>![Waiting](https://img.shields.io/badge/Waiting-8250df?style=flat-square)</sub> | <sub>Plugin config update (merged into RELEASE-134, D434)</sub> | <sub>09 Dec ~01:30</sub> | <sub>—</sub> |
| <sub>`CRSP783`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Join RELEASE-134 branches onto main after RELEASE-131 squash (conflicts)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP784`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>RELEASE-134 CI fix: phone section tab rows scroll sideways, ~100 e2e</sub> | <sub>09 Dec ~00:24</sub> | <sub>CI 4 workflows: 4 passed</sub> |

</details>

### RELEASE-135 — job log sign-out fix, repository and machine issues parity

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**09 Dec ~02:25**</sub> | <sub>own run (not opened yet)</sub> | <sub>last agent 01:32, join 13, CI 35, merge 5 min</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>23:55</sub> | <sub>01:32</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>01:32</sub> | <sub>01:45</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>01:45</sub> | <sub>02:20</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>02:20</sub> | <sub>02:25</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`LOOK232`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Job log 401 signs the console out: run and job pages jump to Sign in</sub> | <sub>09 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK233`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Repository detail page as in prototype LOOK122 (tabs, jobs go, rollout)</sub> | <sub>09 Dec ~01:22</sub> | <sub>—</sub> |
| <sub>`LOOK234`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Machines Issues tab as in prototype: one Problem table, one row per issue</sub> | <sub>09 Dec ~01:32</sub> | <sub>—</sub> |
| <sub>`LOOK236`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Images Profiles: per-repository image profile grid as in prototype</sub> | <sub>09 Dec ~00:57</sub> | <sub>—</sub> |
| <sub>`LOOK237`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Doctor To fix: action per row, grouped rows, Passing groups, Fix all</sub> | <sub>09 Dec ~01:32</sub> | <sub>—</sub> |
| <sub>`LOOK238`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>No breadcrumb on area top pages (Setup tabs, Doctor, Analytics, Settings)</sub> | <sub>09 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK239`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>e2e time: a11y and action-bar open each page once per screen</sub> | <sub>09 Dec ~01:24</sub> | <sub>—</sub> |

</details>

</details>

## Running outside a release (1)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`LOOK240`</sub> | <sub>Themes as CSS prototype: layout + colour scheme = Theme, same content</sub> | <sub>09 Dec ~03:00</sub> | <sub>Opus agent from 00:34: setup 5+read 20+build 90+checks 25; merge to review 5</sub> |

</details>

## Waiting and on hold (7)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP280`</sub> | <sub>Row L: code signing (deferred)</sub> | <sub>31 Jan</sub> | <sub>deferred by owner to 31 Jan</sub> |
| <sub>`CRSP305`</sub> | <sub>PARKED: remote web app via tunnel</sub> | <sub>31 Dec; parked, no date</sub> | <sub>waits on lan-link and Comiclex migration</sub> |
| <sub>`CRSP662`</sub> | <sub>Real-use sweep after v0.1.66: all repos' CI, gh, console as a user</sub> | <sub>06 Dec ~10:00</sub> | <sub>Owner D330: rerun sweep after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP678`</sub> | <sub>Apply luismc plugin update config (delivery 1.80, docs 2.38, setup 1.26)</sub> | <sub>07 Dec</sub> | <sub>Owner D330-332: starts after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP705`</sub> | <sub>Pool setup: CI_RUNS_ON labels + Linux runner via console</sub> | <sub>07 Dec; waits on owner</sub> | <sub>Owner D330-332: starts after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP777`</sub> | <sub>Plugin config update (merged into RELEASE-134, D434)</sub> | <sub>09 Dec ~01:30</sub> | <sub>after RELEASE-134 merge ~01:04 (kept out of red CI), setup ~25m</sub> |
| <sub>`OPS102`</sub> | <sub>Comics-organizer CI on the pool until all Linux and Windows jobs pass</sub> | <sub>09 Dec ~03:00</sub> | <sub>Owner 09 Dec: starts once R131, R134, R135 are Live (R135 ~02:25)</sub> |

</details>

## To do (3)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP226`</sub> | <sub>Switch 4 repos from dead pool-main to crsp-home</sub> | <sub>06 Dec ~12:00</sub> | <sub>after the owner restarts Docker and v0.1.69 installs</sub> |
| <sub>`CRSP697`</sub> | <sub>Repair corrupt git objects in main clone</sub> | <sub>06 Dec ~15:45</sub> | <sub>after RELEASE-118 merge ~15:15 + repair 30 min</sub> |
| <sub>`CRSP782`</sub> | <sub>Help Settings loading state scrolls sideways 4 px at 360 px</sub> | <sub>—</sub> | <sub>—</sub> |

</details>

## Shipped in the last 48 hours (84)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`CRSP778`</sub> | <sub>Full Progress published by code (no model turn)</sub> | <sub>—</sub> | <sub>08 Dec 18:14</sub> |
| <sub>`CRSP740`</sub> | <sub>Port Help from the review prototype to the console</sub> | <sub>CRSP724</sub> | <sub>08 Dec 15:00</sub> |
| <sub>`CRSP765`</sub> | <sub>Check PRs #888 #894 #905 against main, close superseded (D402)</sub> | <sub>CRSP744</sub> | <sub>08 Dec 15:00</sub> |
| <sub>`CRSP759`</sub> | <sub>CRSP overview: panes load (limit 200 over API max 100) and match the prototype</sub> | <sub>CRSP766</sub> | <sub>08 Dec 13:20</sub> |
| <sub>`CRSP766`</sub> | <sub>RELEASE-133: CRSP overview loads and matches the prototype (hotfix on main)</sub> | <sub>RELEASE-133</sub> | <sub>08 Dec 13:20</sub> |
| <sub>`CRSP771`</sub> | <sub>Owner review: every console page vs the prototype, differences report</sub> | <sub>—</sub> | <sub>08 Dec 13:19</sub> |
| <sub>`CRSP724`</sub> | <sub>Console: port prototype CRSP, Pool, Setup onto main (prototype UI as-is)</sub> | <sub>RELEASE-129</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP734`</sub> | <sub>Console port WP-C1: Setup repositories, add/remove wizards, pool config</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP735`</sub> | <sub>Console port WP-C2: Setup machines, runners, Shared services tab</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP737`</sub> | <sub>Fix RELEASE-129 e2e: 138 failing specs (a11y, layout, stale routes)</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP738`</sub> | <sub>Finish RELEASE-129 e2e: 272 Linux failures after CRSP737</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP741`</sub> | <sub>Finish the Help port: bundle target 400 KB, guards skip docs body</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP742`</sub> | <sub>Finish RELEASE-129: CRSP738 + Help port, owner decisions D368-D371</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP748`</sub> | <sub>Fix the 26 full-suite e2e failures of RELEASE-129</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP750`</sub> | <sub>Collapse ux-routes e2e matrix (3108 of 3988 tests)</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP756`</sub> | <sub>RELEASE-129 CI fix: codegen, guard, docs, e2e, LC-10</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP757`</sub> | <sub>RELEASE-129: a11y look leak in CI shard 1</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`OPS103`</sub> | <sub>Pre-push runs golangci-lint only when Go files change</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:37</sub> |
| <sub>`CRSP708`</sub> | <sub>Top bar: drop live-updates line, app version in right corner</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`CRSP725`</sub> | <sub>Fix forward: 3 e2e reds from RELEASE-128 (mock version, Remove word, select all)</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`CRSP728`</sub> | <sub>Controller APIs for prototype facts (activity, filters, log search, usage)</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`CRSP729`</sub> | <sub>API: run-wide log search (split from CRSP728)</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`CRSP731`</sub> | <sub>Controller, tray, Doctor send the new console addresses</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`CRSP732`</sub> | <sub>Console port WP-A: CRSP overview and Pool lists (repos, runs, jobs)</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`CRSP733`</sub> | <sub>Console port WP-B: run page and job page</sub> | <sub>CRSP724</sub> | <sub>08 Dec 06:36</sub> |
| <sub>`LOOK230`</sub> | <sub>Wizard part: failed label prop, stopped stays on its step (D386)</sub> | <sub>—</sub> | <sub>08 Dec 01:22</sub> |
| <sub>`LOOK231`</sub> | <sub>Prototype page remounts 0.5 s after load (D387)</sub> | <sub>—</sub> | <sub>08 Dec 01:19</sub> |
| <sub>`CRSP743`</sub> | <sub>Idle pool listeners burn ~20 cores (WSL timer storm)</sub> | <sub>—</sub> | <sub>08 Dec 01:10</sub> |
| <sub>`LOOK229`</sub> | <sub>Remove runner and Remove machine wizards</sub> | <sub>—</sub> | <sub>08 Dec 00:10</sub> |
| <sub>`LOOK228`</sub> | <sub>Runner page: actions replace Change this runner</sub> | <sub>—</sub> | <sub>07 Dec 23:40</sub> |
| <sub>`LOOK223`</sub> | <sub>Sortable columns always show arrows, unsorted ones faded</sub> | <sub>—</sub> | <sub>07 Dec 21:34</sub> |
| <sub>`LOOK225`</sub> | <sub>Inner-tab look for view switches (D372)</sub> | <sub>—</sub> | <sub>07 Dec 21:34</sub> |
| <sub>`LOOK226`</sub> | <sub>Compact chips (D373)</sub> | <sub>—</sub> | <sub>07 Dec 21:14</sub> |
| <sub>`LOOK224`</sub> | <sub>Phone menu as a bottom tab bar (CRSP, Pool, Setup, Doctor, More)</sub> | <sub>—</sub> | <sub>07 Dec 20:57</sub> |
| <sub>`LOOK227`</sub> | <sub>Review build: radar views, Live/History tabs, flat run/job lists, Reset</sub> | <sub>—</sub> | <sub>07 Dec 20:57</sub> |
| <sub>`LOOK220`</sub> | <sub>Jobs and Runs grouped by run, Repository own column, phone 2 lines</sub> | <sub>—</sub> | <sub>07 Dec 20:56</sub> |
| <sub>`LOOK222`</sub> | <sub>Compact page top: one title line + one control row on every Pool page</sub> | <sub>—</sub> | <sub>07 Dec 20:56</sub> |
| <sub>`LOOK221`</sub> | <sub>Filters collapsible on phones in the shared filter part</sub> | <sub>—</sub> | <sub>07 Dec 20:17</sub> |
| <sub>`LOOK219`</sub> | <sub>Phone list rows, phone menu, repository tabs, Add runners, name suggestions</sub> | <sub>—</sub> | <sub>07 Dec 18:36</sub> |
| <sub>`LOOK218`</sub> | <sub>Prototype: one Images page, read-only GitHub App repos, no beta channel</sub> | <sub>—</sub> | <sub>07 Dec 17:12</sub> |
| <sub>`LOOK214`</sub> | <sub>Prototype: Doctor, Analytics, Settings, Help in the shared parts (RELEASE-130)</sub> | <sub>—</sub> | <sub>07 Dec 15:39</sub> |
| <sub>`LOOK215`</sub> | <sub>Prototype: Analytics and Settings in the shared parts</sub> | <sub>—</sub> | <sub>07 Dec 15:39</sub> |
| <sub>`LOOK216`</sub> | <sub>Prototype: Machines and Jobs tabs, no stat cards, no row fill</sub> | <sub>—</sub> | <sub>07 Dec 15:39</sub> |
| <sub>`LOOK217`</sub> | <sub>Prototype: shared service pages under Setup; full Image registry page</sub> | <sub>—</sub> | <sub>07 Dec 15:39</sub> |
| <sub>`LOOK211`</sub> | <sub>Prototype cleanup A: shared parts into packages/ui, one type scale, logs flow</sub> | <sub>—</sub> | <sub>07 Dec 13:34</sub> |
| <sub>`LOOK212`</sub> | <sub>Prototype cleanup B: one data model, states, words, links, facts</sub> | <sub>—</sub> | <sub>07 Dec 13:34</sub> |
| <sub>`LOOK213`</sub> | <sub>Prototype: top bar version only, simpler Setup wizards with logs, services tab</sub> | <sub>CRSP724</sub> | <sub>07 Dec 13:34</sub> |
| <sub>`OPS97`</sub> | <sub>Linux pool runners get a home folder</sub> | <sub>CRSP383</sub> | <sub>07 Dec 12:58</sub> |
| <sub>`LOOK204`</sub> | <sub>Prototype: Live Runs timeline, pick runs, one shared time axis, dense rows</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK205`</sub> | <sub>Prototype: Overview page before Repositories, live status, health, warnings</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK206`</sub> | <sub>Prototype: Expand all / Collapse all for logs, timelines, foldable lists</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK207`</sub> | <sub>Prototype: job page steps as one timeline; run row details fixed</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK208`</sub> | <sub>Prototype: one reusable component per concept, audit + consolidation + guard</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK209`</sub> | <sub>Prototype: States page with real examples of every run and job state</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK210`</sub> | <sub>Prototype menu: Pool holds Repositories, Runs, Jobs, States; old Pool is Setup</sub> | <sub>—</sub> | <sub>07 Dec 12:06</sub> |
| <sub>`LOOK197`</sub> | <sub>Runs as first screen in the prototype (D302)</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`LOOK198`</sub> | <sub>IA rebuild prototype: Repositories, Runs, Jobs first; Pool management order</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`LOOK199`</sub> | <sub>Density pass on LOOK198 screens</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`LOOK200`</sub> | <sub>Prototype: budget per cloud source, GitHub-hosted settings, job step logs</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`LOOK201`</sub> | <sub>Prototype: GitHub-like run page with job list and step log viewer</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`LOOK202`</sub> | <sub>Prototype: machine detail page in tab sections</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`LOOK203`</sub> | <sub>Prototype: tables fit, settings columns, themed last-runs marks</sub> | <sub>—</sub> | <sub>07 Dec 12:05</sub> |
| <sub>`CRSP709`</sub> | <sub>Repo needs stay stale after the switch PR merges</sub> | <sub>CRSP721</sub> | <sub>07 Dec 11:32</sub> |
| <sub>`CRSP712`</sub> | <sub>Remove or pause machines and runners from the console</sub> | <sub>CRSP721</sub> | <sub>07 Dec 11:32</sub> |
| <sub>`CRSP715`</sub> | <sub>One breadcrumb only</sub> | <sub>CRSP721</sub> | <sub>07 Dec 11:32</sub> |
| <sub>`CRSP721`</sub> | <sub>RELEASE-128: pause/remove machines and runners, needs rescan, one breadcrumb</sub> | <sub>RELEASE-128</sub> | <sub>07 Dec 11:32</sub> |
| <sub>`CRSP722`</sub> | <sub>Remove references to the two researched runner services</sub> | <sub>CRSP721</sub> | <sub>07 Dec 11:32</sub> |
| <sub>`CRSP723`</sub> | <sub>Console breaks after an update: old page loads a deleted chunk</sub> | <sub>CRSP721</sub> | <sub>07 Dec 11:32</sub> |
| <sub>`RES22`</sub> | <sub>Feature research: Phoenix and Wolverine vs crsp, pick-and-track report</sub> | <sub>—</sub> | <sub>07 Dec 09:37</sub> |
| <sub>`CRSP714`</sub> | <sub>Memory probe: wsl docker ps calls pile up when WSL hangs</sub> | <sub>CRSP718</sub> | <sub>07 Dec 09:08</sub> |
| <sub>`CRSP716`</sub> | <sub>Windows runner re-register fails: service already exists</sub> | <sub>CRSP718</sub> | <sub>07 Dec 09:08</sub> |
| <sub>`CRSP717`</sub> | <sub>Windows runner clean-up blocked by file in use</sub> | <sub>CRSP718</sub> | <sub>07 Dec 09:08</sub> |
| <sub>`CRSP718`</sub> | <sub>RELEASE-127: Windows runners, pool DNS (CRSP714, 716, 717, 719, 720)</sub> | <sub>RELEASE-127</sub> | <sub>07 Dec 09:08</sub> |
| <sub>`CRSP719`</sub> | <sub>Pool containers: DNS fails for CNAME chains</sub> | <sub>CRSP718</sub> | <sub>07 Dec 09:08</sub> |
| <sub>`CRSP720`</sub> | <sub>Windows job hooks cannot reach agent.sock</sub> | <sub>CRSP718</sub> | <sub>07 Dec 09:08</sub> |
| <sub>`CRSP699`</sub> | <sub>Pre-push blocks stale generated docs</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP701`</sub> | <sub>CI on main skips when tree equals green PR head</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP704`</sub> | <sub>Fix v0.1.71 console issues (CRSP703)</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP706`</sub> | <sub>Setup 'Open Runners' goes to Page not found</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP707`</sub> | <sub>Switch to crsp runners says 'not yours' and Done</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP710`</sub> | <sub>Runners table text overlaps and overflows</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP711`</sub> | <sub>Machine page: Get this machine ready entry</sub> | <sub>CRSP713</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`CRSP713`</sub> | <sub>RELEASE-126: CI only where needed, v0.1.71 console fixes</sub> | <sub>RELEASE-126</sub> | <sub>07 Dec 04:03</sub> |
| <sub>`LOOK196`</sub> | <sub>Prototype: running and past runs timeline lists</sub> | <sub>—</sub> | <sub>07 Dec 00:50</sub> |

</details>

## All tasks by feature (1238)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>11</sub> | <sub>138</sub> | <sub>611</sub> | <sub>810</sub> | <sub>81%</sub> |
| <sub>look</sub> | <sub>7</sub> | <sub>49</sub> | <sub>179</sub> | <sub>239</sub> | <sub>76%</sub> |
| <sub>operations</sub> | <sub>1</sub> | <sub>0</sub> | <sub>96</sub> | <sub>103</sub> | <sub>99%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>20</sub> | <sub>22</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
