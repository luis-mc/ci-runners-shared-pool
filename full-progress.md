# Full Progress
**CI Runners Shared Pool** · last update 10 Dec 2026, 18:55 UTC · generated from `docs/project/registry.json` by luismc-docs 2.48.0

| Needs you | Running | Built | Waiting | On hold | To do | Live in 24 h |
|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| <sub>**0**</sub> | <sub>**9**</sub> | <sub>**187**</sub> | <sub>**2**</sub> | <sub>**3**</sub> | <sub>**3**</sub> | <sub>**31**</sub> |

![Live](https://img.shields.io/badge/nothing%20needs%20you-1a7f37?style=flat-square)

## Releases in flight (4)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-142
  R142 fix :active, r142p0, 2026-12-10T18:47, 2026-12-10T19:15
  R142 merge :r142p1, 2026-12-10T19:15, 2026-12-10T19:20
  R142 install :r142p2, 2026-12-10T19:20, 2026-12-10T19:40
  R142 Live :milestone, r142m, 2026-12-10T19:40, 0m
  section RELEASE-149
  R149 agents :done, r149p0, 2026-12-10T17:10, 2026-12-10T18:00
  R149 ci :done, r149p1, 2026-12-10T18:00, 2026-12-10T18:50
  R149 merge :done, r149p2, 2026-12-10T18:50, 2026-12-10T18:55
  R149 Live :milestone, r149m, 2026-12-10T18:55, 0m
  section RELEASE-151
  R151 ci :done, r151p0, 2026-12-10T16:56, 2026-12-10T17:46
  R151 merge :done, r151p1, 2026-12-10T17:46, 2026-12-10T17:50
  R151 install :done, r151p2, 2026-12-10T17:50, 2026-12-10T18:10
  R151 Live :milestone, r151m, 2026-12-10T18:10, 0m
  section RELEASE-152
  R152 ci :done, r152p0, 2026-12-10T17:23, 2026-12-10T18:13
  R152 merge :done, r152p1, 2026-12-10T18:13, 2026-12-10T18:17
  R152 install :done, r152p2, 2026-12-10T18:17, 2026-12-10T18:37
  R152 Live :milestone, r152m, 2026-12-10T18:37, 0m
```

### RELEASE-142 — Themes as CSS in the console (LOOK240 port)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**10 Dec ~19:40**</sub> | <sub>[PR #982](https://github.com/luis-mc/ci-runners-shared-pool/pull/982)</sub> | <sub>CI ~50 min from 17:00, merge, tag, install 20</sub> |

**RELEASE-142 CI as of 18:55 UTC** · CI 4 workflows: 1 failed, 3 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Needs you](https://img.shields.io/badge/failed-cf222e?style=flat-square)</sub> | <sub>17:00 UTC</sub> | <sub>in 112m 36s</sub> | <sub>[CI run 48599796364 · pull request on LOOK240-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48599796364 "CI run 48599796364 · pull request on LOOK240-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:00 UTC</sub> | <sub>in 22m 07s</sub> | <sub>[dev-standards run 48599796290 · pull request on LOOK240-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48599796290 "dev-standards run 48599796290 · pull request on LOOK240-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:00 UTC</sub> | <sub>in 22m 53s</sub> | <sub>[Package run 48599796202 · pull request on LOOK240-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48599796202 "Package run 48599796202 · pull request on LOOK240-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:00 UTC</sub> | <sub>in 24m 59s</sub> | <sub>[website run 48599796098 · pull request on LOOK240-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48599796098 "website run 48599796098 · pull request on LOOK240-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Fix</sub> | <sub>18:47</sub> | <sub>19:15</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>19:15</sub> | <sub>19:20</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>19:20</sub> | <sub>19:40</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`LOOK260`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Themes port G0: shared contracts, CSS, words, spec, parity</sub> | <sub>10 Dec</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`LOOK261`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Themes as CSS port G1: one frame, top bar, page start, live chip (TSX)</sub> | <sub>10 Dec</sub> | <sub>CI 1 workflows: 1 passed · CI stale: as of 11:31 UTC, 7 h old</sub> |
| <sub>`LOOK262`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Themes port G2a: Terminal, Radar, Bulletin, Phosphor, Neon looks</sub> | <sub>10 Dec</sub> | <sub>CI 1 workflows: 1 passed · CI stale: as of 11:31 UTC, 7 h old</sub> |
| <sub>`LOOK263`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Themes port G2b: Gates, Prompt, Mission, Pixel, Worksheet looks</sub> | <sub>10 Dec</sub> | <sub>CI 1 workflows: 1 passed · CI stale: as of 15:03 UTC, 3 h old</sub> |
| <sub>`LOOK264`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Themes as CSS port G3: 13 shared views on Runs and Jobs</sub> | <sub>10 Dec</sub> | <sub>CI 1 workflows: 1 passed · CI stale: as of 16:06 UTC, 2 h old</sub> |
| <sub>`LOOK265`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Themes as CSS port G4: Layout + Colour scheme pickers, look reset, Go default</sub> | <sub>10 Dec</sub> | <sub>CI 1 workflows: 1 passed · CI stale: as of 16:19 UTC, 2 h old</sub> |

</details>

### RELEASE-149 — Delivery 1.94.1 CI installer applied in full (D481)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**10 Dec ~18:55**</sub> | <sub>[PR #984](https://github.com/luis-mc/ci-runners-shared-pool/pull/984)</sub> | <sub>agent 50 min, CI ~50, merge 5</sub> |

**RELEASE-149 CI as of 18:55 UTC** · CI 4 workflows: 1 running, 3 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Running](https://img.shields.io/badge/running-bf8700?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>elapsed 3m 11s</sub> | <sub>[CI run 48621245936 · pull request on CRSP801-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621245936 "CI run 48621245936 · pull request on CRSP801-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>in 42s</sub> | <sub>[dev-standards run 48621245758 · pull request on CRSP801-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621245758 "dev-standards run 48621245758 · pull request on CRSP801-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>in 1m 00s</sub> | <sub>[Package run 48621245637 · pull request on CRSP801-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621245637 "Package run 48621245637 · pull request on CRSP801-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:48 UTC</sub> | <sub>in 1m 18s</sub> | <sub>[website run 48608648432 · pull request on CRSP801-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48608648432 "website run 48608648432 · pull request on CRSP801-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>17:10</sub> | <sub>18:00</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>18:00</sub> | <sub>18:50</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>18:50</sub> | <sub>18:55</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

</details>

### RELEASE-151 — job result fill-in + Windows profile cleanup

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**10 Dec ~18:10**</sub> | <sub>[PR #988](https://github.com/luis-mc/ci-runners-shared-pool/pull/988)</sub> | <sub>release build ~20 min, install ~10 min</sub> |

**RELEASE-151 CI as of 18:55 UTC** · CI 6 workflows: 1 failed, 5 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Needs you](https://img.shields.io/badge/failed-cf222e?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 17m 29s</sub> | <sub>[CI run 48603002993 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48603002993 "CI run 48603002993 · push on main")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 1m 08s</sub> | <sub>[dev-standards run 48603002701 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48603002701 "dev-standards run 48603002701 · push on main")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 1m 21s</sub> | <sub>[Package run 48603002440 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48603002440 "Package run 48603002440 · push on main")</sub> |
| <sub>Release</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:30 UTC</sub> | <sub>in 8m 19s</sub> | <sub>[Release run 48604957467 · push on v0.1.88](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48604957467 "Release run 48604957467 · push on v0.1.88")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 44s</sub> | <sub>[Train cleanup run 48602972798 · pull request on CRSP804-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48602972798 "Train cleanup run 48602972798 · pull request on CRSP804-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>16:56 UTC</sub> | <sub>in 2m 08s</sub> | <sub>[website run 48599032358 · pull request on CRSP804-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48599032358 "website run 48599032358 · pull request on CRSP804-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Ci</sub> | <sub>16:56</sub> | <sub>17:46</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>17:46</sub> | <sub>17:50</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>17:50</sub> | <sub>18:10</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP804`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Done job with no result shows failed, 0 s; GitHub result never filled in</sub> | <sub>10 Dec</sub> | <sub>CI 5 workflows: 5 passed</sub> |
| <sub>`CRSP805`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Removed Windows runner accounts leave their C:\Users profile folders</sub> | <sub>10 Dec</sub> | <sub>—</sub> |

</details>

### RELEASE-152 — pool runner repairs after VM crashes, Windows list right

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**10 Dec ~18:37**</sub> | <sub>[PR #989](https://github.com/luis-mc/ci-runners-shared-pool/pull/989)</sub> | <sub>full CI ~50 min, then tag and install</sub> |

**RELEASE-152 CI as of 18:55 UTC** · CI 4 workflows: 1 running, 3 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Running](https://img.shields.io/badge/running-bf8700?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>elapsed 3m 24s</sub> | <sub>[CI run 48621203719 · pull request on CRSP803-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621203719 "CI run 48621203719 · pull request on CRSP803-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>in 49s</sub> | <sub>[dev-standards run 48621203432 · pull request on CRSP803-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621203432 "dev-standards run 48621203432 · pull request on CRSP803-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>in 1m 01s</sub> | <sub>[Package run 48621203477 · pull request on CRSP803-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621203477 "Package run 48621203477 · pull request on CRSP803-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>18:51 UTC</sub> | <sub>in 3m 38s</sub> | <sub>[website run 48621203456 · pull request on CRSP803-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/48621203456 "website run 48621203456 · pull request on CRSP803-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Ci</sub> | <sub>17:23</sub> | <sub>18:13</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>18:13</sub> | <sub>18:17</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>18:17</sub> | <sub>18:37</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP808`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Pool runner repairs: sync, damaged runner set aside, Windows RX list right</sub> | <sub>10 Dec ~18:37</sub> | <sub>—</sub> |

</details>

</details>

## Running outside a release (5)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`LOOK240`</sub> | <sub>Themes as CSS prototype: layout + colour scheme = Theme, same content</sub> | <sub>10 Dec ~19:40</sub> | <sub>RELEASE-142 rerun ~25 min from 18:47, merge, tag v0.1.89, install ~20 min</sub> |
| <sub>`LOOK270`</sub> | <sub>Prototype data baseline + adapter: prototype sample data served to Themes as CSS</sub> | <sub>10 Dec ~21:14</sub> | <sub>19:05 + baseline 30 + adapter 110 min</sub> |
| <sub>`LOOK271`</sub> | <sub>Themes as CSS Runs: LOOK268 timeline in shared RowTimeline, D507 tabs</sub> | <sub>10 Dec ~20:24</sub> | <sub>19:05 + RowTimeline 40 + screens 50 min</sub> |
| <sub>`LOOK272`</sub> | <sub>Review app: Themes as CSS becomes Prototype; delete old + Examples + 7 layouts</sub> | <sub>10 Dec ~20:14</sub> | <sub>waits baseline ~19:35, then swap 45 min</sub> |
| <sub>`OPS102`</sub> | <sub>Comics-organizer CI on the pool until all Linux and Windows jobs pass</sub> | <sub>10 Dec ~19:10</sub> | <sub>waits RELEASE-152 install ~18:37, then comics CI rerun ~30 min</sub> |

</details>

## Waiting and on hold (5)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP280`</sub> | <sub>Row L: code signing (deferred)</sub> | <sub>31 Jan</sub> | <sub>deferred by owner to 31 Jan</sub> |
| <sub>`CRSP305`</sub> | <sub>PARKED: remote web app via tunnel</sub> | <sub>31 Dec; parked, no date</sub> | <sub>waits on lan-link and Comiclex migration</sub> |
| <sub>`CRSP662`</sub> | <sub>Real-use sweep after v0.1.66: all repos' CI, gh, console as a user</sub> | <sub>on hold</sub> | <sub>Owner D330: rerun sweep after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP678`</sub> | <sub>Apply luismc plugin update config (delivery 1.80, docs 2.38, setup 1.26)</sub> | <sub>on hold</sub> | <sub>Owner D330-332: starts after RELEASE-129 is approved Live</sub> |
| <sub>`CRSP705`</sub> | <sub>Pool setup: CI_RUNS_ON labels + Linux runner via console</sub> | <sub>on hold</sub> | <sub>Owner D330-332: starts after RELEASE-129 is approved Live</sub> |

</details>

## To do (3)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP226`</sub> | <sub>Switch 4 repos from dead pool-main to crsp-home</sub> | <sub>06 Dec ~12:00</sub> | <sub>after the owner restarts Docker and v0.1.69 installs</sub> |
| <sub>`CRSP697`</sub> | <sub>Repair corrupt git objects in main clone</sub> | <sub>06 Dec ~15:45</sub> | <sub>after RELEASE-118 merge ~15:15 + repair 30 min</sub> |
| <sub>`LOOK267`</sub> | <sub>Console frame parity with prototype in every layout (audit, fix, guard)</sub> | <sub>—</sub> | <sub>—</sub> |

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

## Shipped in the last 48 hours (56)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`LOOK269`</sub> | <sub>Plan: Themes as CSS becomes the Prototype, keeping its sample data and changes</sub> | <sub>—</sub> | <sub>10 Dec 17:33</sub> |
| <sub>`CRSP803`</sub> | <sub>Pool container restart killed comics jobs; stale runner restart loop</sub> | <sub>—</sub> | <sub>10 Dec 17:28</sub> |
| <sub>`LOOK268`</sub> | <sub>One run timeline on Run page and Runs > Timeline (prototype)</sub> | <sub>—</sub> | <sub>10 Dec 16:37</sub> |
| <sub>`CRSP800`</sub> | <sub>Four flaky console e2e tests pass every time, with the same strictness</sub> | <sub>RELEASE-148</sub> | <sub>10 Dec 14:48</sub> |
| <sub>`CRSP802`</sub> | <sub>Pool supervisor never spins: stale listeners stopped, loops backed off</sub> | <sub>RELEASE-150</sub> | <sub>10 Dec 13:15</sub> |
| <sub>`CRSP798`</sub> | <sub>Clean up now ends: done or failed with a reason, never 'Cleaning up' forever</sub> | <sub>RELEASE-146</sub> | <sub>10 Dec 08:08</sub> |
| <sub>`CRSP799`</sub> | <sub>Starting a mirror wipe answers 'wiping', never a stale 'ready'</sub> | <sub>CRSP798</sub> | <sub>10 Dec 08:08</sub> |
| <sub>`CRSP794`</sub> | <sub>CI: mark narrowed Go reruns with CI_RERUN_FAILED_ONLY for ci-run-times</sub> | <sub>RELEASE-147</sub> | <sub>10 Dec 07:33</sub> |
| <sub>`CRSP797`</sub> | <sub>Removing an idle pool runner finishes: no endless 'finishing jobs'</sub> | <sub>RELEASE-145</sub> | <sub>10 Dec 05:16</sub> |
| <sub>`CRSP796`</sub> | <sub>Runner page answers in time: live checks run side by side under one deadline</sub> | <sub>RELEASE-144</sub> | <sub>10 Dec 03:59</sub> |
| <sub>`CRSP795`</sub> | <sub>Runner removal finishes when the pool container is stopped</sub> | <sub>RELEASE-143</sub> | <sub>10 Dec 03:20</sub> |
| <sub>`CRSP790`</sub> | <sub>RELEASE-140: CI shard balance fix (CRSP789 plan P0-P2)</sub> | <sub>RELEASE-140</sub> | <sub>10 Dec 01:28</sub> |
| <sub>`CRSP791`</sub> | <sub>Shard balance fix: K/N names, ci_run_times, planned Bulletin specs, CI weights</sub> | <sub>CRSP790</sub> | <sub>10 Dec 01:28</sub> |
| <sub>`CRSP792`</sub> | <sub>Layout headers broken: version left, aligned buttons, readable title</sub> | <sub>CRSP790</sub> | <sub>10 Dec 01:28</sub> |
| <sub>`CRSP793`</sub> | <sub>Plugin config: delivery 1.93.0, docs 2.46.3, project-setup 1.29.0</sub> | <sub>RELEASE-141</sub> | <sub>10 Dec 00:59</sub> |
| <sub>`LOOK259`</sub> | <sub>LOOK240 port plan: Themes as CSS into the console</sub> | <sub>—</sub> | <sub>10 Dec 00:38</sub> |
| <sub>`LOOK246`</sub> | <sub>CI speed-up G2: Go store: one migrated DB template per test process (OPT-3)</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK249`</sub> | <sub>CI speed-up G5: e2e specs: no networkidle, load once per mode, fake clock (O</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK250`</sub> | <sub>CI speed-up G7: vitest: isolate false for web and ui, fake timers (OPT-9, 28</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK251`</sub> | <sub>CI speed-up G8: build workflow: targets and upload inputs (OPT-21)</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK252`</sub> | <sub>CI speed-up G9: Windows MSI: parallel builds, WiX set up once (OPT-6)</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK253`</sub> | <sub>CI speed-up G10: small workflows: tray-smoke map, no-op workflows, website du</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK254`</sub> | <sub>CI speed-up G11: Go guard tests: cheap pre-filters, shorter deadline (OPT-20,</sub> | <sub>LOOK244</sub> | <sub>10 Dec 00:12</sub> |
| <sub>`LOOK244`</sub> | <sub>RELEASE-137: CI speed-ups from the LOOK243 audit</sub> | <sub>RELEASE-137</sub> | <sub>09 Dec 19:32</sub> |
| <sub>`CRSP777`</sub> | <sub>Plugin config update (merged into RELEASE-134, D434)</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`CRSP788`</sub> | <sub>Loading bar draws nothing in the Terminal look (0 px cells)</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`LOOK245`</sub> | <sub>CI speed-up G1a: CI pipeline shape: release e2e and base image start at once,</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`LOOK247`</sub> | <sub>CI speed-up G3: Go CI script: build chunked test binaries once, no -race chu</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`LOOK248`</sub> | <sub>CI speed-up G4: Go and pnpm caches: per-family keys with a time bucket (OPT-</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`LOOK255`</sub> | <sub>CI speed-up G13: release workflow speed-up (OPT-34)</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`LOOK256`</sub> | <sub>Web unit tests share workers: fix 4 race tests, isolate:false for web (OPT-9)</sub> | <sub>LOOK244</sub> | <sub>09 Dec 19:31</sub> |
| <sub>`LOOK258`</sub> | <sub>Themes as CSS: creative topbars for the other 7 layouts</sub> | <sub>—</sub> | <sub>09 Dec 18:09</sub> |
| <sub>`LOOK257`</sub> | <sub>Themes as CSS: own topbar per layout (Bulletin, Pixel, Radar first)</sub> | <sub>—</sub> | <sub>09 Dec 17:37</sub> |
| <sub>`CRSP785`</sub> | <sub>RELEASE-138: Linux pool repair from the console (OPS102 D1-D5)</sub> | <sub>RELEASE-138</sub> | <sub>09 Dec 17:15</sub> |
| <sub>`CRSP786`</sub> | <sub>Runner repair: container Start, Remove of stopped container, Clean up result</sub> | <sub>CRSP785</sub> | <sub>09 Dec 17:15</sub> |
| <sub>`LOOK241`</sub> | <sub>Doctor: 'Allow Actions read' fix for a missing GitHub App permission</sub> | <sub>CRSP785</sub> | <sub>09 Dec 17:15</sub> |
| <sub>`CRSP789`</sub> | <sub>Shard balance study: what fails shard_balance.py check (ratio>1.25), fix plan</sub> | <sub>—</sub> | <sub>09 Dec 15:45</sub> |
| <sub>`CRSP782`</sub> | <sub>Help Settings loading state scrolls sideways 4 px at 360 px</sub> | <sub>—</sub> | <sub>09 Dec 15:34</sub> |
| <sub>`CRSP760`</sub> | <sub>Doctor API: crsp saw field, cause links to repositories, 3 new checks (D409)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP761`</sub> | <sub>Analytics API: Move to the pool PR, re-run data, hourly stats (D404, D405)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP762`</sub> | <sub>Find why /settings/console reloads and fix it (D413)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP763`</sub> | <sub>Doctor and Analytics UI for the extras (D409, D410, D404, D405)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP772`</sub> | <sub>Console parity after RELEASE-131 (merged into RELEASE-134, D433)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP773`</sub> | <sub>Retire console screens the port replaced (redo of stale #894 on RELEASE-131)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP783`</sub> | <sub>Join RELEASE-134 branches onto main after RELEASE-131 squash (conflicts)</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP784`</sub> | <sub>RELEASE-134 CI fix: phone section tab rows scroll sideways, ~100 e2e</sub> | <sub>CRSP764</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK232`</sub> | <sub>Job log 401 signs the console out: run and job pages jump to Sign in</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK233`</sub> | <sub>Repository detail page as in prototype LOOK122 (tabs, jobs go, rollout)</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK234`</sub> | <sub>Machines Issues tab as in prototype: one Problem table, one row per issue</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK236`</sub> | <sub>Images Profiles: per-repository image profile grid as in prototype</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK237`</sub> | <sub>Doctor To fix: action per row, grouped rows, Passing groups, Fix all</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK238`</sub> | <sub>No breadcrumb on area top pages (Setup tabs, Doctor, Analytics, Settings)</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`LOOK239`</sub> | <sub>e2e time: a11y and action-bar open each page once per screen</sub> | <sub>LOOK235</sub> | <sub>09 Dec 10:51</sub> |
| <sub>`CRSP764`</sub> | <sub>RELEASE-134: Doctor and Analytics extras, settings reload fix</sub> | <sub>RELEASE-134</sub> | <sub>09 Dec 10:50</sub> |
| <sub>`LOOK235`</sub> | <sub>RELEASE-135: job log sign-out fix, repository and machine issues parity</sub> | <sub>RELEASE-135</sub> | <sub>09 Dec 10:50</sub> |
| <sub>`LOOK243`</sub> | <sub>CI test-time audit: every test suite, ranked optimizations</sub> | <sub>—</sub> | <sub>09 Dec 08:29</sub> |

</details>

## All tasks by feature (1294)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>10</sub> | <sub>134</sub> | <sub>639</sub> | <sub>834</sub> | <sub>82%</sub> |
| <sub>look</sub> | <sub>6</sub> | <sub>53</sub> | <sub>207</sub> | <sub>271</sub> | <sub>78%</sub> |
| <sub>operations</sub> | <sub>1</sub> | <sub>0</sub> | <sub>96</sub> | <sub>103</sub> | <sub>99%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>20</sub> | <sub>22</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
