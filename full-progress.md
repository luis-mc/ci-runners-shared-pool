# Full Progress
**CI Runners Shared Pool** · last update 15 Dec 2026, 13:55 UTC · generated from `docs/project/registry.json` by luismc-docs 2.49.0

| Needs you | Running | Built | Waiting | Live in 24 h |
|:-:|:-:|:-:|:-:|:-:|
| <sub>**0**</sub> | <sub>**3**</sub> | <sub>**191**</sub> | <sub>**4**</sub> | <sub>**33**</sub> |

![Live](https://img.shields.io/badge/nothing%20needs%20you-1a7f37?style=flat-square)

## Releases in flight (2)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-166
  R166 fix :done, r166p0, 2026-12-15T10:52, 2026-12-15T12:20
  R166 join :done, r166p1, 2026-12-15T12:20, 2026-12-15T12:25
  R166 ci :done, r166p2, 2026-12-15T12:25, 2026-12-15T13:00
  R166 merge :done, r166p3, 2026-12-15T13:00, 2026-12-15T13:05
  R166 install :done, r166p4, 2026-12-15T13:05, 2026-12-15T13:20
  R166 Live :milestone, r166m, 2026-12-15T13:20, 0m
  section RELEASE-168
  R168 ci :done, r168p0, 2026-12-15T10:31, 2026-12-15T11:00
  R168 merge :done, r168p1, 2026-12-15T11:00, 2026-12-15T11:03
  R168 install :done, r168p2, 2026-12-15T11:03, 2026-12-15T11:25
  R168 Live :milestone, r168m, 2026-12-15T11:25, 0m
```

### RELEASE-166 — Release: LOOK359 fix with LOOK361 (80s Terminal, compact Look)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**15 Dec ~13:20**</sub> | <sub>own run (not opened yet)</sub> | <sub>radio fix + LOOK357 merge from 10:52 ~90 min (2 gates), then CI 35 min</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Fix</sub> | <sub>10:52</sub> | <sub>12:20</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>12:20</sub> | <sub>12:25</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>12:25</sub> | <sub>13:00</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>13:00</sub> | <sub>13:05</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>13:05</sub> | <sub>13:20</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP818`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Join command works on a new PC: never show a bare crsp command</sub> | <sub>15 Dec</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |
| <sub>`LOOK357`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Port C T1: Pool configuration tabs, addresses, Go paths, docs</sub> | <sub>15 Dec</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |
| <sub>`LOOK359`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Console: 80s Terminal, 3 machine schemes, CRT with per-layout defaults</sub> | <sub>14 Dec</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |
| <sub>`LOOK361`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Console: compact Look section (Graphs, Text size, Mode, CRT) per LOOK360</sub> | <sub>14 Dec</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |

</details>

### RELEASE-168 — runner model spec (CRSP820)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**15 Dec ~11:25**</sub> | <sub>own run (not opened yet)</sub> | <sub>merged 11:00 as v0.1.102; release build ~15 min, then install via Settings</sub> |

**RELEASE-168 CI stale: as of 13:55 UTC, 20 min old** · CI 5 workflows: 5 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>10:30 UTC</sub> | <sub>in 21m 46s</sub> | <sub>[CI run 49519188599 · pull request on CRSP821-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/49519188599 "CI run 49519188599 · pull request on CRSP821-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>10:30 UTC</sub> | <sub>in 1m 00s</sub> | <sub>[dev-standards run 49519188241 · pull request on CRSP821-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/49519188241 "dev-standards run 49519188241 · pull request on CRSP821-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>10:30 UTC</sub> | <sub>in 1m 14s</sub> | <sub>[Package run 49519188225 · pull request on CRSP821-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/49519188225 "Package run 49519188225 · pull request on CRSP821-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>10:59 UTC</sub> | <sub>in 25s</sub> | <sub>[Train cleanup run 49524489586 · pull request on CRSP821-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/49524489586 "Train cleanup run 49524489586 · pull request on CRSP821-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>10:30 UTC</sub> | <sub>in 1m 23s</sub> | <sub>[website run 49519188409 · pull request on CRSP821-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/49519188409 "website run 49519188409 · pull request on CRSP821-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Ci</sub> | <sub>10:31</sub> | <sub>11:00</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>11:00</sub> | <sub>11:03</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Install</sub> | <sub>11:03</sub> | <sub>11:25</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP820`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Runner model spec (RES24 P1)</sub> | <sub>15 Dec</sub> | <sub>CI 3 workflows: 3 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |
| <sub>`CRSP822`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>AGENTS.md: tests follow decisions (D693)</sub> | <sub>15 Dec</sub> | <sub>CI 3 workflows: 3 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |
| <sub>`LOOK386`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Remove the controller's PC; agent installers only when missing</sub> | <sub>15 Dec</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 13:55 UTC, 20 min old</sub> |

</details>

</details>

## Running outside a release (1)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`LOOK393`</sub> | <sub>Runners from the machine: prototype D712-D717</sub> | <sub>15 Dec ~12:40</sub> | <sub>local agent from 11:20: 6 screens + walks, LOOK391 pace ~80 min</sub> |

</details>

## Waiting and on hold (4)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP280`</sub> | <sub>Row L: code signing (deferred)</sub> | <sub>31 Jan</sub> | <sub>deferred by owner to 31 Jan</sub> |
| <sub>`LOOK378`</sub> | <sub>Console: plain choice part (no per-option border or tint)</sub> | <sub>15 Dec ~13:15</sub> | <sub>launch when RELEASE-166 merges ~11:40 + ~90 min agent</sub> |
| <sub>`LOOK379`</sub> | <sub>Console: Add machine Joining guidance + install in command</sub> | <sub>15 Dec ~13:15</sub> | <sub>launch when RELEASE-166 merges ~11:40 + ~90 min agent</sub> |
| <sub>`OPS102`</sub> | <sub>Comics-organizer CI on the pool until all Linux and Windows jobs pass</sub> | <sub>15 Dec ~15:00</sub> | <sub>starts when RELEASE-166 is Live ~11:55, CI loop ~3 h</sub> |

</details>

## Built, not released (184)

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
| <sub>`OPS117`</sub> | <sub>Idle Runner.Listener and pool-supervisor spin at ~100% CPU with no jobs</sub> | <sub>13 Dec</sub> | <sub>—</sub> |

</details>

## Shipped in the last 48 hours (53)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`RES26`</sub> | <sub>Runners inside the machine page or a separate tab</sub> | <sub>—</sub> | <sub>15 Dec 11:01</sub> |
| <sub>`LOOK391`</sub> | <sub>Add a machine: scan rows and Sign in form</sub> | <sub>—</sub> | <sub>15 Dec 10:16</sub> |
| <sub>`LOOK392`</sub> | <sub>Add runners wizard: machine given, Linux dead end, stuck Next</sub> | <sub>—</sub> | <sub>15 Dec 10:06</sub> |
| <sub>`LOOK390`</sub> | <sub>Prototype: Add a machine fully from the controller (RES25 decisions)</sub> | <sub>—</sub> | <sub>15 Dec 09:25</sub> |
| <sub>`RES25`</sub> | <sub>Research: automate Add a machine from a found IP and system</sub> | <sub>—</sub> | <sub>15 Dec 08:48</sub> |
| <sub>`LOOK389`</sub> | <sub>Prototype: Add a machine scans the local network</sub> | <sub>—</sub> | <sub>15 Dec 08:10</sub> |
| <sub>`LOOK388`</sub> | <sub>Prototype as one world: one demo data set, every page by navigation</sub> | <sub>—</sub> | <sub>15 Dec 07:51</sub> |
| <sub>`LOOK387`</sub> | <sub>Setup machine page: no machine switch line</sub> | <sub>—</sub> | <sub>15 Dec 00:12</sub> |
| <sub>`LOOK385`</sub> | <sub>Machine page in tabs</sub> | <sub>—</sub> | <sub>15 Dec 00:10</sub> |
| <sub>`RES24`</sub> | <sub>Runner model spec plan from RES23 decisions</sub> | <sub>—</sub> | <sub>14 Dec 23:55</sub> |
| <sub>`LOOK384`</sub> | <sub>Add runners: no Linux dead end</sub> | <sub>—</sub> | <sub>14 Dec 23:53</sub> |
| <sub>`LOOK383`</sub> | <sub>Prototype: Add machine/runners step order (where, system, join)</sub> | <sub>—</sub> | <sub>14 Dec 22:09</sub> |
| <sub>`LOOK382`</sub> | <sub>Prototype: AWS Cloud machine uses System pick + Config step</sub> | <sub>—</sub> | <sub>14 Dec 21:54</sub> |
| <sub>`CRSP813`</sub> | <sub>Console: Add runners count shows room, recommendation and limit</sub> | <sub>CRSP814</sub> | <sub>14 Dec 21:51</sub> |
| <sub>`CRSP814`</sub> | <sub>Release: containers accept size labels</sub> | <sub>RELEASE-165</sub> | <sub>14 Dec 21:51</sub> |
| <sub>`CRSP815`</sub> | <sub>Containers accept cpu=N and ram=N size labels (RES23 F1)</sub> | <sub>CRSP814</sub> | <sub>14 Dec 21:51</sub> |
| <sub>`CRSP817`</sub> | <sub>Plugin config: delivery 1.98.1, docs 2.49.0, project-setup 1.29.0</sub> | <sub>CRSP819</sub> | <sub>14 Dec 21:49</sub> |
| <sub>`CRSP819`</sub> | <sub>RELEASE-167: plugin config + generated docs LF</sub> | <sub>RELEASE-167</sub> | <sub>14 Dec 21:49</sub> |
| <sub>`LOOK380`</sub> | <sub>Prototype: AWS machines, overflow vs Add machine</sub> | <sub>—</sub> | <sub>14 Dec 21:28</sub> |
| <sub>`LOOK381`</sub> | <sub>Prototype: help text mono in Terminal layout</sub> | <sub>—</sub> | <sub>14 Dec 21:16</sub> |
| <sub>`LOOK376`</sub> | <sub>Prototype: Add a machine Done step</sub> | <sub>—</sub> | <sub>14 Dec 21:04</sub> |
| <sub>`LOOK377`</sub> | <sub>Prototype join command installs crsp first</sub> | <sub>—</sub> | <sub>14 Dec 21:04</sub> |
| <sub>`LOOK373`</sub> | <sub>Prototype: LOOK372 follow-ups</sub> | <sub>—</sub> | <sub>14 Dec 20:01</sub> |
| <sub>`LOOK374`</sub> | <sub>Prototype: Setup tab Pool first</sub> | <sub>—</sub> | <sub>14 Dec 20:01</sub> |
| <sub>`LOOK375`</sub> | <sub>Prototype: no Issues 0</sub> | <sub>—</sub> | <sub>14 Dec 20:01</sub> |
| <sub>`CRSP809`</sub> | <sub>Runner page: one problem once, progress not Needs you, fast open, same words</sub> | <sub>LOOK362</sub> | <sub>14 Dec 19:49</sub> |
| <sub>`CRSP816`</sub> | <sub>Rejoin RELEASE-163 without LOOK359, refresh e2e weights</sub> | <sub>LOOK362</sub> | <sub>14 Dec 19:49</sub> |
| <sub>`LOOK362`</sub> | <sub>RELEASE-163: 80s Terminal, machine schemes, CRT and a compact Look settings</sub> | <sub>RELEASE-163</sub> | <sub>14 Dec 19:49</sub> |
| <sub>`LOOK367`</sub> | <sub>Console: Repositories page gets List and Issues N inner tabs (port of LOOK366)</sub> | <sub>LOOK362</sub> | <sub>14 Dec 19:49</sub> |
| <sub>`LOOK372`</sub> | <sub>Prototype: new runner model in every world (D646-D651)</sub> | <sub>—</sub> | <sub>14 Dec 18:31</sub> |
| <sub>`LOOK370`</sub> | <sub>Prototype: Turn on the pool, clear entry and Review</sub> | <sub>—</sub> | <sub>14 Dec 17:03</sub> |
| <sub>`LOOK369`</sub> | <sub>Prototype: Add a machine, fewer words, vertical choices, Review works</sub> | <sub>—</sub> | <sub>14 Dec 16:36</sub> |
| <sub>`LOOK368`</sub> | <sub>Prototype runner model: Add machine, repo Review, wait reasons</sub> | <sub>—</sub> | <sub>14 Dec 15:13</sub> |
| <sub>`RES23`</sub> | <sub>Research: how CRSP creates runners (types, sizes, on demand, fitting machines)</sub> | <sub>—</sub> | <sub>14 Dec 13:59</sub> |
| <sub>`LOOK366`</sub> | <sub>Prototype: Repositories page gets List and Issues N inner tabs like Machines</sub> | <sub>—</sub> | <sub>14 Dec 13:15</sub> |
| <sub>`CRSP810`</sub> | <sub>Runner removal: steady progress count, Windows removal finishes</sub> | <sub>CRSP811</sub> | <sub>14 Dec 12:31</sub> |
| <sub>`CRSP811`</sub> | <sub>RELEASE-164: runner page and runner removal fixes</sub> | <sub>RELEASE-164</sub> | <sub>14 Dec 12:31</sub> |
| <sub>`CRSP812`</sub> | <sub>Add runners: count fits the machine, controller recommends one</sub> | <sub>CRSP811</sub> | <sub>14 Dec 12:31</sub> |
| <sub>`LOOK365`</sub> | <sub>Prototype: Add runners count shows room, recommendation and limit</sub> | <sub>—</sub> | <sub>14 Dec 09:55</sub> |
| <sub>`OPS121`</sub> | <sub>Release: pool wedge detection and Windows runner folder access (OPS120)</sub> | <sub>RELEASE-161</sub> | <sub>14 Dec 09:55</sub> |
| <sub>`LOOK364`</sub> | <sub>Prototype: option groups with descriptions read as one group, room to breathe</sub> | <sub>—</sub> | <sub>14 Dec 08:21</sub> |
| <sub>`LOOK363`</sub> | <sub>Prototype: Remove a runner as a wizard (D626)</sub> | <sub>—</sub> | <sub>14 Dec 08:16</sub> |
| <sub>`LOOK360`</sub> | <sub>Prototype: Graphs, Text size, Mode and CRT in one compact Look section</sub> | <sub>—</sub> | <sub>14 Dec 08:06</sub> |
| <sub>`OPS119`</sub> | <sub>Plugin config: delivery 1.98.1, docs 2.49.0, project-setup 1.29.0 (D593)</sub> | <sub>RELEASE-162</sub> | <sub>14 Dec 05:02</sub> |
| <sub>`OPS120`</sub> | <sub>Pool: wedged container after clean-up; Windows runner reads ProgramData</sub> | <sub>OPS121</sub> | <sub>14 Dec 04:59</sub> |
| <sub>`LOOK352`</sub> | <sub>Port B6: parity check vs reference renders, plus LOOK274 fixes</sub> | <sub>LOOK353</sub> | <sub>14 Dec 03:27</sub> |
| <sub>`LOOK353`</sub> | <sub>Release C: Setup port (LOOK352, LOOK354-LOOK357)</sub> | <sub>RELEASE-160</sub> | <sub>14 Dec 03:27</sub> |
| <sub>`LOOK354`</sub> | <sub>Port C T2: machines list and one-page machine view</sub> | <sub>LOOK353</sub> | <sub>14 Dec 03:27</sub> |
| <sub>`LOOK355`</sub> | <sub>Port C T3: runners list and one-page runner view</sub> | <sub>LOOK353</sub> | <sub>14 Dec 03:27</sub> |
| <sub>`LOOK356`</sub> | <sub>Port C T4: repositories list and one-page repository view</sub> | <sub>LOOK353</sub> | <sub>14 Dec 03:27</sub> |
| <sub>`LOOK358`</sub> | <sub>Port C: Bulletin phone view switch width, Checks page vs prototype</sub> | <sub>LOOK353</sub> | <sub>14 Dec 03:27</sub> |
| <sub>`LOOK346`</sub> | <sub>Port release B: Pool pages, run and job page, layouts</sub> | <sub>RELEASE-157</sub> | <sub>13 Dec 23:56</sub> |
| <sub>`OPS118`</sub> | <sub>Release: idle runner CPU fix</sub> | <sub>RELEASE-159</sub> | <sub>13 Dec 23:56</sub> |

</details>

## All tasks by feature (1451)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>2</sub> | <sub>134</sub> | <sub>655</sub> | <sub>848</sub> | <sub>83%</sub> |
| <sub>look</sub> | <sub>4</sub> | <sub>56</sub> | <sub>322</sub> | <sub>392</sub> | <sub>84%</sub> |
| <sub>operations</sub> | <sub>1</sub> | <sub>1</sub> | <sub>113</sub> | <sub>121</sub> | <sub>98%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>24</sub> | <sub>26</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
