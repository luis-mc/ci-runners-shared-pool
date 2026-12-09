# Full Progress
**CI Runners Shared Pool** · updated 09 Dec 2026, 08:58 UTC · generated from `docs/project/registry.json` by luismc-docs 2.44.0

| Running | Waiting | On hold | To do | Built | Live | Dropped |
|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| <sub>**15**</sub> | <sub>**3**</sub> | <sub>**4**</sub> | <sub>**4**</sub> | <sub>**194**</sub> | <sub>**967**</sub> | <sub>**66**</sub> |

![Live](https://img.shields.io/badge/nothing%20needs%20you-1a7f37?style=flat-square)

## Releases in flight (4)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-134
  R134 merge :done, r134p0, 2026-12-09T08:28, 2026-12-09T08:29
  R134 install :done, r134p1, 2026-12-09T08:35, 2026-12-09T08:55
  R134 Live :milestone, r134m, 2026-12-09T08:55, 0m
  section RELEASE-135
  R135 join :active, r135p0, 2026-12-09T08:55, 2026-12-09T09:10
  R135 ci :r135p1, 2026-12-09T09:10, 2026-12-09T09:45
  R135 merge :r135p2, 2026-12-09T09:45, 2026-12-09T09:50
  R135 install :r135p3, 2026-12-09T09:50, 2026-12-09T10:00
  R135 Live :milestone, r135m, 2026-12-09T10:00, 0m
  section RELEASE-136
  R136 join :r136p0, 2026-12-09T10:40, 2026-12-09T10:55
  R136 ci :r136p1, 2026-12-09T10:55, 2026-12-09T11:30
  R136 merge :r136p2, 2026-12-09T11:30, 2026-12-09T11:35
  R136 install :r136p3, 2026-12-09T11:35, 2026-12-09T11:45
  R136 Live :milestone, r136m, 2026-12-09T11:45, 0m
  section RELEASE-137
  R137 agents :active, r137p0, 2026-12-09T08:58, 2026-12-09T10:20
  R137 join :r137p1, 2026-12-09T10:20, 2026-12-09T10:40
  R137 ci :r137p2, 2026-12-09T11:35, 2026-12-09T12:10
  R137 merge :r137p3, 2026-12-09T12:10, 2026-12-09T12:15
  R137 install :r137p4, 2026-12-09T12:15, 2026-12-09T12:25
  R137 Live :milestone, r137m, 2026-12-09T12:25, 0m
```

### RELEASE-134 — Doctor and Analytics extras, settings reload fix

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**09 Dec ~08:55**</sub> | <sub>own run (not opened yet)</sub> | <sub>PC restart; merged 08:28; tag v0.1.78 + install ~20 min</sub> |

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>01:24 UTC</sub> | <sub>22m 41s</sub> | <sub>[CI run 48204520612 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48204520612 "CI run 48204520612 · pull request on CRSP764-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>01:24 UTC</sub> | <sub>0m 47s</sub> | <sub>[dev-standards run 48204520400 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48204520400 "dev-standards run 48204520400 · pull request on CRSP764-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>01:24 UTC</sub> | <sub>1m 09s</sub> | <sub>[Package run 48204520378 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48204520378 "Package run 48204520378 · pull request on CRSP764-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>08:28 UTC</sub> | <sub>0m 27s</sub> | <sub>[Train cleanup run 48261210513 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48261210513 "Train cleanup run 48261210513 · pull request on CRSP764-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>01:24 UTC</sub> | <sub>1m 19s</sub> | <sub>[website run 48204520456 · pull request on CRSP764-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48204520456 "website run 48204520456 · pull request on CRSP764-integration")</sub> |

<sub>CI as of 09 Dec 08:29 UTC · CI 5 workflows: 5 passed</sub>

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Merge</sub> | <sub>08:28</sub> | <sub>08:29</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>08:35</sub> | <sub>08:55</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP777`</sub> | <sub>![Waiting](https://img.shields.io/badge/Waiting-8250df?style=flat-square)</sub> | <sub>Plugin config update (merged into RELEASE-134, D434)</sub> | <sub>09 Dec ~10:30</sub> | <sub>—</sub> |
| <sub>`CRSP760`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Doctor API: crsp saw field, cause links to repositories, 3 new checks (D409)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP761`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Analytics API: Move to the pool PR, re-run data, hourly stats (D404, D405)</sub> | <sub>08 Dec</sub> | <sub>CI 2 workflows: 2 passed</sub> |
| <sub>`CRSP762`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Find why /settings/console reloads and fix it (D413)</sub> | <sub>08 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`CRSP763`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Doctor and Analytics UI for the extras (D409, D410, D404, D405)</sub> | <sub>08 Dec</sub> | <sub>CI 1 workflows: 1 passed</sub> |
| <sub>`CRSP772`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Console parity after RELEASE-131 (merged into RELEASE-134, D433)</sub> | <sub>08 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP773`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Retire console screens the port replaced (redo of stale #894 on RELEASE-131)</sub> | <sub>08 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`CRSP783`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Join RELEASE-134 branches onto main after RELEASE-131 squash (conflicts)</sub> | <sub>08 Dec</sub> | <sub>CI 5 workflows: 5 passed</sub> |
| <sub>`CRSP784`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>RELEASE-134 CI fix: phone section tab rows scroll sideways, ~100 e2e</sub> | <sub>09 Dec</sub> | <sub>CI 5 workflows: 4 passed, 1 cancelled</sub> |

</details>

### RELEASE-135 — job log sign-out fix, repository and machine issues parity

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**09 Dec ~10:00**</sub> | <sub>own run (not opened yet)</sub> | <sub>PC restart; join 15, CI 35, merge 5, tag+install 10</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Join</sub> | <sub>08:55</sub> | <sub>09:10</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>09:10</sub> | <sub>09:45</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>09:45</sub> | <sub>09:50</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>09:50</sub> | <sub>10:00</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`LOOK232`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Job log 401 signs the console out: run and job pages jump to Sign in</sub> | <sub>09 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`LOOK233`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Repository detail page as in prototype LOOK122 (tabs, jobs go, rollout)</sub> | <sub>09 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`LOOK234`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Machines Issues tab as in prototype: one Problem table, one row per issue</sub> | <sub>09 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`LOOK236`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Images Profiles: per-repository image profile grid as in prototype</sub> | <sub>09 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`LOOK237`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Doctor To fix: action per row, grouped rows, Passing groups, Fix all</sub> | <sub>09 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK238`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>No breadcrumb on area top pages (Setup tabs, Doctor, Analytics, Settings)</sub> | <sub>09 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`LOOK239`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>e2e time: a11y and action-bar open each page once per screen</sub> | <sub>09 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |

</details>

### RELEASE-136 — Allow Actions read fix (LOOK241)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![To do](https://img.shields.io/badge/To%20do-57606a?style=flat-square)</sub> | <sub>**09 Dec ~11:45**</sub> | <sub>own run (not opened yet)</sub> | <sub>after RELEASE-135 Live ~10:00 and plugin release ~10:40</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Join</sub> | <sub>10:40</sub> | <sub>10:55</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>10:55</sub> | <sub>11:30</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>11:30</sub> | <sub>11:35</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>11:35</sub> | <sub>11:45</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`LOOK241`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Doctor: 'Allow Actions read' fix for a missing GitHub App permission</sub> | <sub>09 Dec</sub> | <sub>CI 4 workflows: 4 passed</sub> |

</details>

### RELEASE-137 — CI speed-ups from the LOOK243 audit

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**09 Dec ~12:25**</sub> | <sub>own run (not opened yet)</sub> | <sub>11 group agents ~65-75 min; CI after RELEASE-136 CI ends 11:30</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>08:58</sub> | <sub>10:20</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>10:20</sub> | <sub>10:40</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>11:35</sub> | <sub>12:10</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>12:10</sub> | <sub>12:15</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>12:15</sub> | <sub>12:25</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`LOOK245`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G1a: CI pipeline shape: release e2e and base image start at once,</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK246`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G2: Go store: one migrated DB template per test process (OPT-3)</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK247`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G3: Go CI script: build chunked test binaries once, no -race chu</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK248`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G4: Go and pnpm caches: per-family keys with a time bucket (OPT-</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK249`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G5: e2e specs: no networkidle, load once per mode, fake clock (O</sub> | <sub>09 Dec ~10:15</sub> | <sub>—</sub> |
| <sub>`LOOK250`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G7: vitest: isolate false for web and ui, fake timers (OPT-9, 28</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK251`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G8: build workflow: targets and upload inputs (OPT-21)</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK252`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G9: Windows MSI: parallel builds, WiX set up once (OPT-6)</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK253`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G10: small workflows: tray-smoke map, no-op workflows, website du</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK254`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G11: Go guard tests: cheap pre-filters, shorter deadline (OPT-20,</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |
| <sub>`LOOK255`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>CI speed-up G13: release workflow speed-up (OPT-34)</sub> | <sub>09 Dec ~10:05</sub> | <sub>—</sub> |

</details>

</details>

## Running outside a release (1)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`LOOK240`</sub> | <sub>Themes as CSS prototype: layout + colour scheme = Theme, same content</sub> | <sub>09 Dec ~09:05</sub> | <sub>both parts READY; merge into review build + restart 5291</sub> |

</details>

## Waiting and on hold (6)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP280`</sub> | <sub>Row L: code signing (deferred)</sub> | <sub>31 Jan</sub> | <sub>deferred by owner to 31 Jan</sub> |
| <sub>`CRSP305`</sub> | <sub>PARKED: remote web app via tunnel</sub> | <sub>31 Dec; parked, no date</sub> | <sub>waits on lan-link and Comiclex migration</sub> |
| <sub>`CRSP662`</sub> | <sub>Real-use sweep after v0.1.66: all repos' CI, gh, console as a user</sub> | <sub>06 Dec ~10:00</sub> | <sub>Owner D330: rerun sweep after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP678`</sub> | <sub>Apply luismc plugin update config (delivery 1.80, docs 2.38, setup 1.26)</sub> | <sub>07 Dec</sub> | <sub>Owner D330-332: starts after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP705`</sub> | <sub>Pool setup: CI_RUNS_ON labels + Linux runner via console</sub> | <sub>07 Dec; waits on owner</sub> | <sub>Owner D330-332: starts after RELEASE-129 is approved Live</sub> |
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

## Built, not released (178)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP248`</sub> | <sub>Build dependency setup M1 (CRSP243 study)</sub> | <sub>25 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP256`</sub> | <sub>Plan row F: minutes and money saved on screen</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP259`</sub> | <sub>Plan row I: config as code</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP272`</sub> | <sub>Row V: caches, cache receiver and mirrors (M7, G5)</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP275`</sub> | <sub>Row Z: Windows and Linux VM per job (M4, G10), spec</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP276`</sub> | <sub>Row AA: macOS VM backend (M5), spec</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP277`</sub> | <sub>Row AB: microVMs, Firecracker or Cloud Hypervisor (M6), spec</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP278`</sub> | <sub>Row P: dependency install for offline machines (M3, DEP15)</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP279`</sub> | <sub>Row X: milestone releases, tag, notes, doctor (M8)</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP281`</sub> | <sub>Row Q2: overflow priority rules, GitHub-hosted and AWS EC2</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP321`</sub> | <sub>Leaner CI S11: local gate runs a smoke only, CI is the full run</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP331`</sub> | <sub>Build debug access to a running job</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP332`</sub> | <sub>Build the public website in apps/web</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP336`</sub> | <sub>Update and restart wizards show real progress</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP339`</sub> | <sub>Build the Runners filter bar (chosen design)</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP340`</sub> | <sub>Build Pool Setup option 5 with terminal view in wizard</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP347`</sub> | <sub>Console step and crsp command to import agent installers offline</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP348`</sub> | <sub>Native agent packages (MSI, pkg, deb)</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP349`</sub> | <sub>PR CI carries green results: a fix push reruns only failed and touched jobs</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP352`</sub> | <sub>CI: drop paths-ignore so verify always reports</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP353`</sub> | <sub>Apply plugin updates: luismc-docs 2.30.1, project-setup 1.20.0</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP354`</sub> | <sub>Release notes in console and tray (row K option 3)</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP358`</sub> | <sub>Settings: Terminal palettes become themes; drop Look and Palette</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP359`</sub> | <sub>Pool setup: main button in the action bar</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP360`</sub> | <sub>Overflow caps: a total per target plus an optional per-repository cap</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP361`</sub> | <sub>crsp starts and stops AWS EC2 runners for overflow</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP362`</sub> | <sub>Dots graph style draws the real charts</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP363`</sub> | <sub>Debug access: owner answers Q10-Q13</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP364`</sub> | <sub>Update progress in one place, bar not inside a note</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP365`</sub> | <sub>Settings: Networking tab, Console tab renamed Themes</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP366`</sub> | <sub>Debug extension up to the highest repo limit</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP367`</sub> | <sub>Overflow money budget per target</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP368`</sub> | <sub>Updates: drop Update history, show last check and its kind</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP369`</sub> | <sub>Every bar uses the Terminal blocks</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP370`</sub> | <sub>Dotted charts as filled dots, like the original theme page</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP371`</sub> | <sub>Light versions of the Terminal themes</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP372`</sub> | <sub>Overflow price per target and real runner OS</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP373`</sub> | <sub>393 px top bar: machines status overlaps Commands</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP374`</sub> | <sub>Dotted charts keep the standard chart's shape (dot grid in bar footprint)</sub> | <sub>27 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP375`</sub> | <sub>Leaner CI S16+S19: test what will merge and retry infra errors</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP376`</sub> | <sub>Leaner CI S21+S2: pass records skip unchanged MSI, image, OS lanes</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP377`</sub> | <sub>Leaner CI rest: pre-push web+Windows lint, e2e weights, Go quarantine</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP378`</sub> | <sub>Live job events and background refresh of groups/stats</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP387`</sub> | <sub>Windows runner stays stopped after register-again</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP391`</sub> | <sub>Pool > Queue: running pane fits, compact queue rows, true waiting reason</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP392`</sub> | <sub>Jobs finished on GitHub do not stay running in crsp</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP395`</sub> | <sub>Design rule: labels, values and bars line up</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP396`</sub> | <sub>Console type scale at about 85%</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP397`</sub> | <sub>Ship Terminal btop, Dracula and Mocha themes</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP398`</sub> | <sub>Graphs choice (Blocks/Dots) in every theme</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP399`</sub> | <sub>Text size setting in Settings > Appearance</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP400`</sub> | <sub>Pool name at first setup, rename wizard in Setup</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP401`</sub> | <sub>Gate runs the e2e step for UI changes</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP402`</sub> | <sub>Runs-on pull request routes CI_RUNS_ON workflows</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP403`</sub> | <sub>Windows runner services stay up</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP405`</sub> | <sub>Pool setup on/off: card clear of the bar, progress that moves</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP445`</sub> | <sub>Sec P1: sign-in handoff sends the session to an address from the Host header</sub> | <sub>29 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP446`</sub> | <sub>Sec P1: any local OS account can bind the owner to itself via the tray channel</sub> | <sub>29 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP447`</sub> | <sub>Sec P2: tray channel lets any local account act without a console role</sub> | <sub>29 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP448`</sub> | <sub>Sec P3: no Host allow-list on the console listener (DNS rebinding)</sub> | <sub>29 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP449`</sub> | <sub>Sec P3: sessions have no idle or absolute lifetime</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP450`</sub> | <sub>Sec P3: unauthenticated callers can read App identity, owner login, version</sub> | <sub>29 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP451`</sub> | <sub>Sec P3: a viewer can make the controller probe LAN hosts via an email test</sub> | <sub>29 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP465`</sub> | <sub>Layouts A1: themes as data, text-on-state keys</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP466`</sub> | <sub>Layouts A2: shapes move into the Terminal layout CSS</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP467`</sub> | <sub>Layouts A3: layout contract and registry in @crsp/ui</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP468`</sub> | <sub>Layouts A4: per-user preferences API and storage</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP469`</sub> | <sub>Layouts A5: browser applies the saved look, defaults signed out</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP470`</sub> | <sub>Layouts A6: Settings > Look, components 94-96 and 105</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP471`</sub> | <sub>Layouts B1: Live mark, Step board, Pool tree, Detail pane (97-99, 104)</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP472`</sub> | <sub>Layouts B2: Needs-you list, Status line, Command echo, Slot row, rail menu</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP473`</sub> | <sub>Layouts B3: extend Pane, Stat tile, meters, Spark, Action bar</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP474`</sub> | <sub>Layouts B4: extend Wizard, Timeline, Command palette</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP475`</sub> | <sub>Layouts C: port the Terminal (current, default) layout</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP476`</sub> | <sub>Layouts C: port the Frames layout</sub> | <sub>30 Nov</sub> | <sub>—</sub> |
| <sub>`CRSP477`</sub> | <sub>Layouts C: port the Neon layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP478`</sub> | <sub>Layouts C: port the Gate Board layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP479`</sub> | <sub>Layouts C: port the Prompt layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP480`</sub> | <sub>Layouts C: port the Tree layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP481`</sub> | <sub>Layouts C: port the Bulletin layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP482`</sub> | <sub>Layouts C: port the Phosphor layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP483`</sub> | <sub>Layouts C: port the Mission Control layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP484`</sub> | <sub>Layouts C: port the Pulse layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP485`</sub> | <sub>Layouts C: port the Pixel layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP486`</sub> | <sub>Layouts C: port the Sheet layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP487`</sub> | <sub>Layouts C: port the Ledger layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP488`</sub> | <sub>Layouts C: port the Greenhouse layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP489`</sub> | <sub>Layouts C: port the Radar layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP490`</sub> | <sub>Layouts C: port the Pool Map layout</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP491`</sub> | <sub>Layouts D1: layout matrix e2e, release gate for all 16</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP492`</sub> | <sub>Layouts D2: feature spec, change notes, component Source paths</sub> | <sub>01 Dec ~00:20</sub> | <sub>—</sub> |
| <sub>`CRSP493`</sub> | <sub>Layouts D3: join, one release, production smoke</sub> | <sub>01 Dec ~01:50</sub> | <sub>—</sub> |
| <sub>`CRSP505`</sub> | <sub>Console: turning a repo on fixes its CI labels (stale CI_RUNS_ON, runs-on)</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP513`</sub> | <sub>Sign-in without GitHub App settings: no Device Flow hunt</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP514`</sub> | <sub>Turn on / Turn off: one guided flow with outcome and what-next</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP517`</sub> | <sub>Release for wizard redesign (CRSP514)</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP518`</sub> | <sub>Design system: choice chips and label-over-value facts</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP519`</sub> | <sub>Release: sign-in guide, Turn on/off redesign, rerun after fix</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP520`</sub> | <sub>Pool image: Chromium system libraries so Playwright launches</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP521`</sub> | <sub>Pool Jobs list: when it ran and its result, clearer Why</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP557`</sub> | <sub>RELEASE-93 CI fixes: e2e specs and one unit test</sub> | <sub>03 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP613`</sub> | <sub>Live 'audit row added' event, no 5 s refresh (D204)</sub> | <sub>05 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP651`</sub> | <sub>Pool DB: services: on Linux runners + Switch PR rewrites db.env use</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP652`</sub> | <sub>Pool DB sidecar per job for jobs that can't move (Windows)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP671`</sub> | <sub>Pool DB: services: on Linux + Switch PR rewrite, then per-job sidecar</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP675`</sub> | <sub>RELEASE-115: port round 1, contract, shared parts, parity (P1-P3)</sub> | <sub>05 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP681`</sub> | <sub>ImageProfile test waits for the enabled button (flaky in CI)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP690`</sub> | <sub>Fix RELEASE-116 CI: macOS socket path, repo rule test, lancache</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP691`</sub> | <sub>Store list p95 test flakes on Windows CI (230 ms over 200 ms)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP692`</sub> | <sub>RELEASE-118 join 1: main + R116 + R117 + port waves A, B + LOOK175</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP693`</sub> | <sub>RELEASE-118 branch CI fix: 11 e2e + hooks timeout</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP694`</sub> | <sub>RELEASE-118 join 2: wave C LOOK176-190 + e2e patches + parity</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP695`</sub> | <sub>RELEASE-118 e2e: stale routes + page defects after wave C</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP696`</sub> | <sub>RELEASE-118 final join: wave D+E, e2e patches, v5 promote, gate</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP744`</sub> | <sub>RELEASE-131: Doctor, Analytics and Settings ported to the console</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP745`</sub> | <sub>Port the prototype's Doctor area into the console</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP746`</sub> | <sub>Port the prototype's Analytics area into the console</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP749`</sub> | <sub>Controller Doctor checks and per-fix fields (D382)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP752`</sub> | <sub>Analytics endpoints: suggestions with state, run elsewhere, failure causes</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP753`</sub> | <sub>Sync console packages/ui with the review build (D393)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP754`</sub> | <sub>Analytics Legacy tab for console-only pages (D394)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP755`</sub> | <sub>Pool image swap keeps its CPU and memory caps (CRSP743 finding)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP758`</sub> | <sub>Bulletin look: text colour readable on every page, dark and light (D401)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP767`</sub> | <sub>Console overview, header, Machines, Runners, pool pages match the prototype</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP768`</sub> | <sub>Console Images page matches the prototype; registry folded in (D414)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP769`</sub> | <sub>Audit log page and phone time picker taken from the Settings port</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP770`</sub> | <sub>Pool Repositories, Runs and Jobs pages match the prototype</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP776`</sub> | <sub>Join RELEASE-131 branches that conflict (Frame, Suggestions, CHANGES)</sub> | <sub>08 Dec ~18:16</sub> | <sub>—</sub> |
| <sub>`CRSP779`</sub> | <sub>RELEASE-131 CI fix (codegen drift, docs T2, 13 e2e)</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP780`</sub> | <sub>RELEASE-131 CI fix 2: two primary buttons outside the action bar</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP781`</sub> | <sub>RELEASE-131 CI fix 3: /help/settings scrolls sideways 4 px at 360 px</sub> | <sub>08 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK69`</sub> | <sub>Setup section header above tabs</sub> | <sub>25 Nov</sub> | <sub>—</sub> |
| <sub>`LOOK70`</sub> | <sub>Pool Overview and Queue Analysis match LOOK54</sub> | <sub>25 Nov</sub> | <sub>—</sub> |
| <sub>`LOOK71`</sub> | <sub>Runners list: tags, grouped filters, resize</sub> | <sub>25 Nov ~07:00</sub> | <sub>—</sub> |
| <sub>`LOOK72`</sub> | <sub>Update window uses the time picker</sub> | <sub>28 Nov</sub> | <sub>—</sub> |
| <sub>`LOOK133`</sub> | <sub>Promote design-system next-version to v5 (D192)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK147`</sub> | <sub>Port contract for the whole port + 501 stubs (P1)</sub> | <sub>05 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK148`</sub> | <sub>Parity harness pinned to the LOOK145 prototype (P2)</sub> | <sub>05 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK149`</sub> | <sub>Shared UI parts for the port (P3)</sub> | <sub>05 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK154`</sub> | <sub>Port P4: layout visuals for the Pool visual page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK157`</sub> | <sub>Port P5: runs and jobs data, History search</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK158`</sub> | <sub>Port P6: job log service</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK159`</sub> | <sub>Port P7: run actions, commit checks, run notices</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK160`</sub> | <sub>Port P8: machine list fields and machine actions</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK161`</sub> | <sub>Port P9: Analytics data</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK162`</sub> | <sub>Port P10: Doctor gaps</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK163`</sub> | <sub>Port P11: Setup data</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK164`</sub> | <sub>Port P12: Now page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK165`</sub> | <sub>Port P13: History page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK166`</sub> | <sub>Port P15: commit checks page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK167`</sub> | <sub>Port P14: visual page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK168`</sub> | <sub>Port P17: Machines table</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK169`</sub> | <sub>Port P19: Re-run and Stop dialogs</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK170`</sub> | <sub>Port P22: run notices</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK171`</sub> | <sub>Port P23: Doctor Fix it first</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK172`</sub> | <sub>Port P25: Get ready wizard words and entry</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK173`</sub> | <sub>Port P26: Analytics range and page frame</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK175`</sub> | <sub>Remove six layouts: Frames, Tree, Pulse, Ledger, Greenhouse, Pool Map</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK176`</sub> | <sub>Port P16: Nav, header and Now switch</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK177`</sub> | <sub>Port P18: Machine page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK178`</sub> | <sub>Port P20: Run page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK179`</sub> | <sub>Port P21: Job page and log viewer</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK180`</sub> | <sub>Port P24: Leftovers pane</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK181`</sub> | <sub>Port P27: Analytics suggestions and Apply</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK182`</sub> | <sub>Port P28: Savings, Compare, Run elsewhere</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK183`</sub> | <sub>Port P29: Charts and Run failures</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK184`</sub> | <sub>Port P30: Tests and Guardrails</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK185`</sub> | <sub>Port P32: Machine setup page and runners</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK186`</sub> | <sub>Port P33: Add a machine</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK187`</sub> | <sub>Port P34: Images and caches</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK188`</sub> | <sub>Port P35: Size and backends</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK189`</sub> | <sub>Port P36: Repositories add and repository page</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK190`</sub> | <sub>Port P37: Cloud overflow</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK191`</sub> | <sub>Analytics landing and switch (port P31)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK192`</sub> | <sub>Setup hub and switch (port P38)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK193`</sub> | <sub>Settings values (port P39)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK194`</sub> | <sub>Audit lead and Help words (port P40)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK195`</sub> | <sub>Retire per-layout templates (port P41)</sub> | <sub>06 Dec</sub> | <sub>—</sub> |

</details>

## Shipped in the last 48 hours (76)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`LOOK243`</sub> | <sub>CI test-time audit: every test suite, ranked optimizations</sub> | <sub>—</sub> | <sub>09 Dec 08:29</sub> |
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

</details>

## All tasks by feature (1253)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>10</sub> | <sub>139</sub> | <sub>611</sub> | <sub>810</sub> | <sub>81%</sub> |
| <sub>look</sub> | <sub>15</sub> | <sub>55</sub> | <sub>180</sub> | <sub>254</sub> | <sub>72%</sub> |
| <sub>operations</sub> | <sub>1</sub> | <sub>0</sub> | <sub>96</sub> | <sub>103</sub> | <sub>99%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>20</sub> | <sub>22</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
