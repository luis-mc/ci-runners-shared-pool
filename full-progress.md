# Full Progress
**CI Runners Shared Pool** · last update 19 Dec 2026, 14:03 UTC · generated from `docs/project/registry.json` by luismc-docs 2.50.2

| Needs you | Running | Built | Waiting | To do | Live in 24 h |
|:-:|:-:|:-:|:-:|:-:|:-:|
| <sub>**3**</sub> | <sub>**1**</sub> | <sub>**200**</sub> | <sub>**2**</sub> | <sub>**3**</sub> | <sub>**52**</sub> |

![Needs you](https://img.shields.io/badge/3%20need%20you-cf222e?style=flat-square) `LOOK419` D781 leftovers on Runners tab + repair walks 389/390/391/408/410; `LOOK447` Prototype: AWS tab shows off like GitHub-hosted when AWS is Off (#415); `OPS124` Doctor's Actions-permission fix leads to the right GitHub page

## Releases in flight (1)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-179
  R179 agents :done, r179p0, 2026-12-19T09:30, 2026-12-19T10:55
  R179 join :done, r179p1, 2026-12-19T10:55, 2026-12-19T12:10
  R179 ci :done, r179p2, 2026-12-19T12:10, 2026-12-19T12:30
  R179 fix :active, r179p3, 2026-12-19T12:45, 2026-12-19T14:15
  R179 merge :r179p4, 2026-12-19T14:15, 2026-12-19T14:25
  R179 install :r179p5, 2026-12-19T14:25, 2026-12-19T15:10
  R179 Live :milestone, r179m, 2026-12-19T15:10, 0m
```

### RELEASE-179 — Join RELEASE-179: OPS143 and LOOK483 on main

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**19 Dec ~15:10**</sub> | <sub>[PR #1106](https://github.com/luis-mc/ci-runners-shared-pool/pull/1106)</sub> | <sub>CI red on one doc guard 12:28; LOOK485 fix about 1 h 25 from 12:45, CI rerun</sub> |

**RELEASE-179 CI as of 14:03 UTC** · CI 8 workflows: 3 running, 1 queued, 4 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>14:02 UTC</sub> | <sub>in 55s</sub> | <sub>[CI run 50496367218 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50496367218 "CI run 50496367218 · push on main")</sub> |
| <sub>dev-standards</sub> | <sub>![Running](https://img.shields.io/badge/running-bf8700?style=flat-square)</sub> | <sub>14:02 UTC</sub> | <sub>elapsed 33s</sub> | <sub>[dev-standards run 50496367104 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50496367104 "dev-standards run 50496367104 · push on main")</sub> |
| <sub>Installer packages</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>13:12 UTC</sub> | <sub>in 4m 47s</sub> | <sub>[Installer packages run 50491613762 · pull request on LOOK484-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50491613762 "Installer packages run 50491613762 · pull request on LOOK484-integration")</sub> |
| <sub>Package</sub> | <sub>![Running](https://img.shields.io/badge/running-bf8700?style=flat-square)</sub> | <sub>14:02 UTC</sub> | <sub>elapsed 33s</sub> | <sub>[Package run 50496367112 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50496367112 "Package run 50496367112 · push on main")</sub> |
| <sub>Release</sub> | <sub>![Waiting](https://img.shields.io/badge/queued-8250df?style=flat-square)</sub> | <sub>14:03 UTC</sub> | <sub>—</sub> | <sub>[Release run 50496467283 · push on v0.1.112](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50496467283 "Release run 50496467283 · push on v0.1.112")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>14:02 UTC</sub> | <sub>in 42s</sub> | <sub>[Train cleanup run 50496366314 · pull request on LOOK484-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50496366314 "Train cleanup run 50496366314 · pull request on LOOK484-integration")</sub> |
| <sub>Tray smoke</sub> | <sub>![Running](https://img.shields.io/badge/running-bf8700?style=flat-square)</sub> | <sub>14:02 UTC</sub> | <sub>elapsed 33s</sub> | <sub>[Tray smoke run 50496367167 · push on main](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50496367167 "Tray smoke run 50496367167 · push on main")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>13:12 UTC</sub> | <sub>in 1m 16s</sub> | <sub>[website run 50491613761 · pull request on LOOK484-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/50491613761 "website run 50491613761 · pull request on LOOK484-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>09:30</sub> | <sub>10:55</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>10:55</sub> | <sub>12:10</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>12:10</sub> | <sub>12:30</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Fix</sub> | <sub>12:45</sub> | <sub>14:15</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>14:15</sub> | <sub>14:25</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>14:25</sub> | <sub>15:10</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`LOOK483`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Port: Issues and Doctor rows, one exact action each</sub> | <sub>19 Dec</sub> | <sub>CI 4 workflows: 3 passed, 1 cancelled</sub> |
| <sub>`OPS143`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Fix OPS102 defects D5, D8, D9: Add runners, WSL error, Job sizes</sub> | <sub>19 Dec</sub> | <sub>CI 7 workflows: 1 running, 6 passed</sub> |

</details>

</details>

## Needs you (3)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`LOOK419`</sub> | <sub>D781 leftovers on Runners tab + repair walks 389/390/391/408/410</sub> | <sub>17 Dec ~00:25</sub> | <sub>default ETA, other: 30 min</sub> |
| <sub>`LOOK447`</sub> | <sub>Prototype: AWS tab shows off like GitHub-hosted when AWS is Off (#415)</sub> | <sub>17 Dec ~08:30</sub> | <sub>—</sub> |
| <sub>`OPS124`</sub> | <sub>Doctor's Actions-permission fix leads to the right GitHub page</sub> | <sub>16 Dec ~23:59</sub> | <sub>waits on owner review of the prototype Doctor App-permission fix</sub> |

</details>

## Waiting and on hold (2)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP280`</sub> | <sub>Row L: code signing (deferred)</sub> | <sub>31 Jan</sub> | <sub>deferred by owner to 31 Jan</sub> |
| <sub>`OPS102`</sub> | <sub>Comics-organizer CI on the pool until all Linux and Windows jobs pass</sub> | <sub>19 Dec ~16:00</sub> | <sub>waits on RELEASE-179 install about 15:10, then rerun</sub> |

</details>

## To do (3)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`LOOK479`</sub> | <sub>AWS machines Help topic, once a persistent AWS machine exists</sub> | <sub>31 Jan; after the AWS machine port</sub> | <sub>needs the AWS page and persistent AWS machine port first</sub> |
| <sub>`OPS132`</sub> | <sub>Public repos on the pool: approved writers, own branches (design B)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`OPS135`</sub> | <sub>Windows job VMs: fresh Hyper-V VM per job, per-repo cache disk</sub> | <sub>—</sub> | <sub>—</sub> |

</details>

## Built, not released (198)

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
| <sub>`LOOK347`</sub> | <sub>Port B1: Pool runs and jobs pages</sub> | <sub>12 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK348`</sub> | <sub>Port B2: overview, repositories, Radar and Pool map pages</sub> | <sub>12 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK349`</sub> | <sub>Port B3: run and job page, checks page</sub> | <sub>12 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK350`</sub> | <sub>Port B4: routes, navigation, old-screen removal</sub> | <sub>13 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK351`</sub> | <sub>Port B5: layouts, themes, leftover part CSS</sub> | <sub>12 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK427`</sub> | <sub>Port T1: shared UI parts, shell, Doctor, Runners</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK428`</sub> | <sub>Port T2: pool settings</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK429`</sub> | <sub>Port T3: repository page</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK431`</sub> | <sub>Port T5: backend background joins and machine state</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK432`</sub> | <sub>Port T6: backend network scan, Proxmox and KVM checks</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK433`</sub> | <sub>Port T7: backend Turn on plan, runners on Ready, interim placement (D808)</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK434`</sub> | <sub>Port T8: backend PR merge with fallback, real test job as a run</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK435`</sub> | <sub>Port T9: backend public repos, forks to hosted, needs layers</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK436`</sub> | <sub>Port T10: backend database and caches per job</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK437`</sub> | <sub>RELEASE-175: console port wave 1 (contract, UI parts, pages, backend)</sub> | <sub>18 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK438`</sub> | <sub>Port T0: contract for joins, scan, checks, test jobs, PR merge, state</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK439`</sub> | <sub>Port T11: Add a machine UI</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK441`</sub> | <sub>Port T13: Turn on, Review and Done UI</sub> | <sub>17 Dec</sub> | <sub>—</sub> |
| <sub>`LOOK464`</sub> | <sub>Console port 2: prototype LOOK446-LOOK461</sub> | <sub>18 Dec</sub> | <sub>—</sub> |
| <sub>`OPS117`</sub> | <sub>Idle Runner.Listener and pool-supervisor spin at ~100% CPU with no jobs</sub> | <sub>13 Dec</sub> | <sub>—</sub> |

</details>

## Shipped in the last 48 hours (52)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`LOOK482`</sub> | <sub>Console vs prototype page-by-page report, full-page shots</sub> | <sub>—</sub> | <sub>19 Dec 10:00</sub> |
| <sub>`LOOK426`</sub> | <sub>Polish B: interim placement on a Ready machine (D808), machine list words (R4.8)</sub> | <sub>—</sub> | <sub>19 Dec 09:46</sub> |
| <sub>`LOOK424`</sub> | <sub>Turn on R4: runners on Ready machines, test jobs as runs, KVM placement</sub> | <sub>—</sub> | <sub>19 Dec 09:45</sub> |
| <sub>`LOOK425`</sub> | <sub>Polish A: win-vm Copy link, honest step 2, one wizard open, labels (R4.8)</sub> | <sub>—</sub> | <sub>19 Dec 09:45</sub> |
| <sub>`LOOK422`</sub> | <sub>LOOK414 round 3 C: Turn on plan uses pool machines, lean Review, merge button</sub> | <sub>—</sub> | <sub>19 Dec 09:43</sub> |
| <sub>`LOOK423`</sub> | <sub>First run R4: background joins, machine table, Turn on after one Ready</sub> | <sub>—</sub> | <sub>19 Dec 09:43</sub> |
| <sub>`LOOK418`</sub> | <sub>LOOK414 round 2 C: repositories, Turn on, first job</sub> | <sub>—</sub> | <sub>19 Dec 09:42</sub> |
| <sub>`LOOK420`</sub> | <sub>LOOK414 round 3 A: first run keeps Add machines open, own world, Done in step 4</sub> | <sub>—</sub> | <sub>19 Dec 09:42</sub> |
| <sub>`LOOK421`</sub> | <sub>LOOK414 round 3 B: Add a machine fixes + shared Wizard at 393 px</sub> | <sub>—</sub> | <sub>19 Dec 09:42</sub> |
| <sub>`LOOK415`</sub> | <sub>Motion setting (On default) + Terminal active tab padding</sub> | <sub>—</sub> | <sub>19 Dec 09:41</sub> |
| <sub>`LOOK416`</sub> | <sub>Fresh-install start in the prototype (LOOK414 F1) + repair stale walks</sub> | <sub>—</sub> | <sub>19 Dec 09:41</sub> |
| <sub>`LOOK417`</sub> | <sub>LOOK414 round 2 A: Add a machine (Proxmox, Mac hint, This PC, review facts)</sub> | <sub>—</sub> | <sub>19 Dec 09:41</sub> |
| <sub>`LOOK411`</sub> | <sub>Repository page: setup steps as lines, no rollout, read-only job sizes</sub> | <sub>—</sub> | <sub>19 Dec 09:40</sub> |
| <sub>`LOOK413`</sub> | <sub>Machine page: CI share slider, auto WSL cap, autosave, 3 tabs</sub> | <sub>—</sub> | <sub>19 Dec 09:40</sub> |
| <sub>`LOOK460`</sub> | <sub>Setup > Pool tab Job sizes: size classes + cost table (#431, #432)</sub> | <sub>—</sub> | <sub>19 Dec 09:26</sub> |
| <sub>`LOOK461`</sub> | <sub>Runner proposals: crsp suggests, user approves; demo has every OS mix</sub> | <sub>—</sub> | <sub>19 Dec 09:26</sub> |
| <sub>`LOOK463`</sub> | <sub>Machine runners: auto ephemeral sizes, capacity simulation, review fixes</sub> | <sub>—</sub> | <sub>19 Dec 09:26</sub> |
| <sub>`LOOK453`</sub> | <sub>Runner type words: persistent/ephemeral everywhere, no 'kept'/'fresh' (#423)</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK454`</sub> | <sub>Machine page and siblings: remove duplicated titles and lines (#424)</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK455`</sub> | <sub>Issues is the last tab of every resource page (#423)</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK456`</sub> | <sub>One tab order on every resource page: Overview, its list, Settings, About, ...</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK457`</sub> | <sub>Repository page: no Activity tab (#428)</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK458`</sub> | <sub>Folded panes stay closed until opened (#429)</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK459`</sub> | <sub>Settings pages never fold (#430)</sub> | <sub>—</sub> | <sub>19 Dec 09:25</sub> |
| <sub>`LOOK440`</sub> | <sub>Port T12: First run UI</sub> | <sub>LOOK465</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK446`</sub> | <sub>Prototype: First run as checklist + guide bar over real pages (#414)</sub> | <sub>—</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK448`</sub> | <sub>Prototype: First job 'Open in Pool' opens that job, not the repo list (#417)</sub> | <sub>—</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK449`</sub> | <sub>Prototype: runs made in first run open as 'No such run' (recording 07:41)</sub> | <sub>—</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK452`</sub> | <sub>Setup steps: a done step is one line, no Show fold (#421, #422)</sub> | <sub>—</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK478`</sub> | <sub>Fix RELEASE-177 e2e: Cloud overflow URL, primary button on machine page</sub> | <sub>—</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK481`</sub> | <sub>Issues and Doctor: one action per row, same on every page</sub> | <sub>—</sub> | <sub>19 Dec 09:24</sub> |
| <sub>`LOOK465`</sub> | <sub>Port: First run checklist and guide bar (LOOK446-447, 451-452)</sub> | <sub>RELEASE-177</sub> | <sub>19 Dec 08:15</sub> |
| <sub>`LOOK468`</sub> | <sub>Port: Runner proposal: crsp suggests, person approves (LOOK461)</sub> | <sub>LOOK470</sub> | <sub>19 Dec 08:15</sub> |
| <sub>`LOOK470`</sub> | <sub>Port: machine runners auto sizes and review fixes (LOOK463)</sub> | <sub>RELEASE-178</sub> | <sub>19 Dec 08:15</sub> |
| <sub>`LOOK475`</sub> | <sub>Machine jobs-model endpoint: jobs and budget-in-use panes, job_limits saved</sub> | <sub>LOOK470</sub> | <sub>19 Dec 08:15</sub> |
| <sub>`LOOK476`</sub> | <sub>Agent writes .wslconfig and restarts WSL when idle (D769)</sub> | <sub>LOOK470</sub> | <sub>19 Dec 08:15</sub> |
| <sub>`LOOK480`</sub> | <sub>Join RELEASE-178: LOOK468, 470, 475, 476 on main</sub> | <sub>LOOK470</sub> | <sub>19 Dec 08:15</sub> |
| <sub>`LOOK430`</sub> | <sub>Port T4: machine page and list, .wslconfig by the agent</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK444`</sub> | <sub>Wire job databases and caches into runner start (T10 follow-up)</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK445`</sub> | <sub>Where jobs run + hosted labels: rows the contract lacks (T2 gaps)</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK466`</sub> | <sub>Port: Resource page tabs and facts once (LOOK453-459)</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK467`</sub> | <sub>Port: Setup Pool: Job sizes tab and off-place Note (LOOK447, LOOK460)</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK471`</sub> | <sub>Parity pass: render LOOK465/467/468 against the prototype at 1300 and 393 px</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK472`</sub> | <sub>Join RELEASE-177 part 1 on Linux: backend + LOOK465/467 ports, e2e gate, push</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK473`</sub> | <sub>Port: Setup tab order Pool first, named Pool (LOOK374 missed the console)</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK477`</sub> | <sub>AWS machines Help topic (LOOK380) once persistent AWS machine is ported</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:14</sub> |
| <sub>`LOOK442`</sub> | <sub>Live dispatch follows the Turn on plan: interim runs and moves (D808)</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:12</sub> |
| <sub>`LOOK443`</sub> | <sub>Mark a second desktop PC in the pool so placement keeps it light</sub> | <sub>LOOK465</sub> | <sub>19 Dec 08:12</sub> |
| <sub>`LOOK462`</sub> | <sub>RELEASE-175 fix: release CI red (lint + 14 e2e)</sub> | <sub>LOOK464</sub> | <sub>18 Dec 20:51</sub> |
| <sub>`LOOK469`</sub> | <sub>Port: First job run pages and Open in Pool (LOOK448-449)</sub> | <sub>LOOK464</sub> | <sub>18 Dec 20:51</sub> |
| <sub>`LOOK450`</sub> | <sub>Port the Motion setting (D793): caret and loops move unless set Off</sub> | <sub>LOOK465</sub> | <sub>18 Dec 19:45</sub> |
| <sub>`LOOK474`</sub> | <sub>Sweep: prototype vs console menus, tabs, titles, words (find unported rows)</sub> | <sub>—</sub> | <sub>18 Dec 19:43</sub> |

</details>

## All tasks by feature (1564)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>1</sub> | <sub>131</sub> | <sub>659</sub> | <sub>848</sub> | <sub>84%</sub> |
| <sub>look</sub> | <sub>4</sub> | <sub>67</sub> | <sub>402</sub> | <sub>483</sub> | <sub>85%</sub> |
| <sub>operations</sub> | <sub>4</sub> | <sub>2</sub> | <sub>131</sub> | <sub>143</sub> | <sub>95%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>24</sub> | <sub>26</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
