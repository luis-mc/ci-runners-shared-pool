# Full Progress
**CI Runners Shared Pool** · last update 01 Jan 2027, 23:59 UTC · generated from `docs/project/registry.json` by luismc-docs 2.50.3

| Needs you | Running | Built | To do | Live in 24 h |
|:-:|:-:|:-:|:-:|:-:|
| <sub>**4**</sub> | <sub>**1**</sub> | <sub>**8**</sub> | <sub>**12**</sub> | <sub>**56**</sub> |

![Needs you](https://img.shields.io/badge/4%20need%20you-cf222e?style=flat-square) `CRSP889` Windows VMs: hand spike (boot, clone, guest socket, LAN block); `CRSP926` RELEASE-197: runner clean-up, cache folder, WSL probe fixes; `OPS102` Comics-organizer CI on the pool until all Linux and Windows jobs pass; `OPS144` comics-organizer: secret scan step times out after 2 min on Windows

## Releases in flight (2)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-197
  R197 agents :done, r197p0, 2027-01-01T19:50, 2027-01-01T22:20
  R197 join :done, r197p1, 2027-01-01T22:20, 2027-01-01T22:50
  R197 ci :done, r197p2, 2027-01-01T22:50, 2027-01-01T23:30
  R197 merge :done, r197p3, 2027-01-01T23:30, 2027-01-01T23:40
  R197 Live :milestone, r197m, 2027-01-01T23:40, 0m
  section RELEASE-198
  R198 agents :done, r198p0, 2027-01-01T19:50, 2027-01-01T23:59
  R198 join :active, r198p1, 2027-01-01T23:59, 2027-01-02T00:30
  R198 ci :r198p2, 2027-01-02T00:30, 2027-01-02T01:10
  R198 merge :r198p3, 2027-01-02T01:10, 2027-01-02T01:20
  R198 Live :milestone, r198m, 2027-01-02T01:20, 0m
```

### RELEASE-197 — runner clean-up, cache folder, WSL probe fixes

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>**01 Jan ~23:40**</sub> | <sub>own run (not opened yet)</sub> | <sub>join 30 min, CI 40 min</sub> |

**RELEASE-197 CI as of 23:59 UTC** · CI 7 workflows: 7 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:21 UTC</sub> | <sub>in 15m 29s</sub> | <sub>[CI run 53215574055 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53215574055 "CI run 53215574055 · pull request on CRSP926-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:21 UTC</sub> | <sub>in 44s</sub> | <sub>[dev-standards run 53215573948 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53215573948 "dev-standards run 53215573948 · pull request on CRSP926-integration")</sub> |
| <sub>Installer packages</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:21 UTC</sub> | <sub>in 4m 03s</sub> | <sub>[Installer packages run 53215573942 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53215573942 "Installer packages run 53215573942 · pull request on CRSP926-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:21 UTC</sub> | <sub>in 2m 15s</sub> | <sub>[Package run 53215573970 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53215573970 "Package run 53215573970 · pull request on CRSP926-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:42 UTC</sub> | <sub>in 21s</sub> | <sub>[Train cleanup run 53217944987 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53217944987 "Train cleanup run 53217944987 · pull request on CRSP926-integration")</sub> |
| <sub>Tray smoke</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:21 UTC</sub> | <sub>in 3m 28s</sub> | <sub>[Tray smoke run 53215573958 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53215573958 "Tray smoke run 53215573958 · pull request on CRSP926-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>23:21 UTC</sub> | <sub>in 1m 16s</sub> | <sub>[website run 53215573929 · pull request on CRSP926-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53215573929 "website run 53215573929 · pull request on CRSP926-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>19:50</sub> | <sub>22:20</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>22:20</sub> | <sub>22:50</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>22:50</sub> | <sub>23:30</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>23:30</sub> | <sub>23:40</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`OPS145`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Runner marked not clean after a failed job takes no job until cleaned</sub> | <sub>01 Jan ~23:40</sub> | <sub>CI 5 workflows: 5 passed</sub> |
| <sub>`OPS146`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Linux pool container: Access is denied on crsp cache folder</sub> | <sub>01 Jan ~23:40</sub> | <sub>—</sub> |
| <sub>`OPS147`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>WSL hangs and crsp piles up wsl.exe probes</sub> | <sub>01 Jan ~23:40</sub> | <sub>CI 7 workflows: 6 passed, 1 cancelled</sub> |

</details>

### RELEASE-198 — console ports of LOOK510/511/512 and CRSP863

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>**02 Jan ~01:20**</sub> | <sub>own run (not opened yet)</sub> | <sub>agent ~1 h more, join 30 min, CI 40 min</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>19:50</sub> | <sub>23:59</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>23:59</sub> | <sub>00:30</sub> | <sub>![Running](https://img.shields.io/badge/in%20progress-bf8700?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>00:30</sub> | <sub>01:10</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>01:10</sub> | <sub>01:20</sub> | <sub>![To do](https://img.shields.io/badge/next-57606a?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP918`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Port LOOK511 + LOOK512 to the console (Linux switch, Apply changes)</sub> | <sub>02 Jan ~01:20</sub> | <sub>CI 5 workflows: 5 passed</sub> |
| <sub>`CRSP920`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Port LOOK510 + CRSP863 to the console (removal flow, Terminal card)</sub> | <sub>02 Jan ~01:20</sub> | <sub>—</sub> |

</details>

</details>

## Needs you (3)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP889`</sub> | <sub>Windows VMs: hand spike (boot, clone, guest socket, LAN block)</sub> | <sub>01 Jan ~12:00</sub> | <sub>your answers on the spike plan</sub> |
| <sub>`OPS102`</sub> | <sub>Comics-organizer CI on the pool until all Linux and Windows jobs pass</sub> | <sub>31 Dec ~09:00</sub> | <sub>owner picks fix for two runner gaps</sub> |
| <sub>`OPS144`</sub> | <sub>comics-organizer: secret scan step times out after 2 min on Windows</sub> | <sub>01 Jan ~21:30</sub> | <sub>comics PR 2026 is a draft; you merge it (2025 is the older copy)</sub> |

</details>

## To do (12)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP886`</sub> | <sub>AWS machine: end-to-end smoke on a real AWS account</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP890`</sub> | <sub>Windows VMs: detection and consented Hyper-V setup</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP891`</sub> | <sub>Windows VMs: image build (ISO check, sysprep, golden VHDX)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP898`</sub> | <sub>Windows VMs: console image, VM jobs, sizes and reasons</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP900`</sub> | <sub>Windows VMs: failure and security tests, uninstall</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP902`</sub> | <sub>Windows VMs: measure 20 cold, waiting and checkpoint starts</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP904`</sub> | <sub>Windows VMs: roll-out (Help, guide, site, defaults)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP916`</sub> | <sub>Main goes red on docs freshness after each release</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP923`</sub> | <sub>Plugin config update 1.102.0 / 2.50.3 (own release)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP928`</sub> | <sub>Port VM start stages (machine page, CRSP921 prototype)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP929`</sub> | <sub>Port S3 cache switch in AWS setup (CRSP906 prototype)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`OPS135`</sub> | <sub>Windows job VMs: fresh Hyper-V VM per job, per-repo cache disk</sub> | <sub>—</sub> | <sub>—</sub> |

</details>

## Built, not released (3)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP861`</sub> | <sub>Jobs with services: containers fail in the pool (no docker)</sub> | <sub>30 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP922`</sub> | <sub>Linux job containers killed at git checkout (exit 137)</sub> | <sub>01 Jan ~23:00</sub> | <sub>—</sub> |
| <sub>`LOOK464`</sub> | <sub>Console port 2: prototype LOOK446-LOOK461</sub> | <sub>18 Dec</sub> | <sub>—</sub> |

</details>

## Shipped in the last 48 hours (56)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`CRSP925`</sub> | <sub>RELEASE-196: job folder on disk, flaky web test</sub> | <sub>RELEASE-196</sub> | <sub>01 Jan 23:05</sub> |
| <sub>`CRSP924`</sub> | <sub>Flaky web test: Runner proposal Applying button</sub> | <sub>CRSP925</sub> | <sub>01 Jan 23:04</sub> |
| <sub>`CRSP906`</sub> | <sub>AWS setup: optional S3 cache for AWS machines (off by default)</sub> | <sub>—</sub> | <sub>01 Jan 20:28</sub> |
| <sub>`CRSP921`</sub> | <sub>VM start stages and median on the runner page</sub> | <sub>—</sub> | <sub>01 Jan 20:28</sub> |
| <sub>`CRSP896`</sub> | <sub>Windows VMs: cache quota, list and wipe</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:15</sub> |
| <sub>`CRSP897`</sub> | <sub>Windows VMs: trust rule for cache writes</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:15</sub> |
| <sub>`CRSP899`</sub> | <sub>Windows VMs: image refresh and expiry</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:15</sub> |
| <sub>`CRSP901`</sub> | <sub>Windows VMs: time each start stage</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:15</sub> |
| <sub>`CRSP919`</sub> | <sub>RELEASE-195: AWS machine and Windows VM code (fakes, off by default)</sub> | <sub>RELEASE-195</sub> | <sub>01 Jan 19:15</sub> |
| <sub>`CRSP892`</sub> | <sub>Windows VMs: Hyper-V core and guest service</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:14</sub> |
| <sub>`CRSP893`</sub> | <sub>Windows VMs: job size, budget and disk floor</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:14</sub> |
| <sub>`CRSP894`</sub> | <sub>Windows VMs: route one repository to a VM per job</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:14</sub> |
| <sub>`CRSP895`</sub> | <sub>Windows VMs: per-repo cache disk lanes</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:14</sub> |
| <sub>`CRSP883`</sub> | <sub>AWS machine: cloud machine backend and cost</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:13</sub> |
| <sub>`CRSP884`</sub> | <sub>AWS machine: Add a machine row and machine page</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:13</sub> |
| <sub>`CRSP885`</sub> | <sub>AWS Help topic: restore full text once built</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:13</sub> |
| <sub>`LOOK479`</sub> | <sub>AWS machines Help topic, once a persistent AWS machine exists</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:13</sub> |
| <sub>`CRSP881`</sub> | <sub>AWS machine: connection backend (internal/aws)</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:12</sub> |
| <sub>`CRSP882`</sub> | <sub>AWS machine: connect wizard and real AWS tab</sub> | <sub>CRSP919</sub> | <sub>01 Jan 19:12</sub> |
| <sub>`CRSP887`</sub> | <sub>Windows VMs: decisions, spec reconcile, renumber R5.156/157</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:23</sub> |
| <sub>`CRSP907`</sub> | <sub>Console Repositories and Timeline pages stay on Loading</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:23</sub> |
| <sub>`CRSP908`</sub> | <sub>Start runners again does nothing on the controller PC</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:23</sub> |
| <sub>`CRSP909`</sub> | <sub>A fix lock never frees: another fix is running, wait</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:23</sub> |
| <sub>`CRSP911`</sub> | <sub>Runner list shows busy while removing</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:23</sub> |
| <sub>`CRSP917`</sub> | <sub>RELEASE-194: to do wave 1 (doctor, runners, fix lock, console, AWS, VM specs)</sub> | <sub>RELEASE-194</sub> | <sub>01 Jan 14:23</sub> |
| <sub>`CRSP867`</sub> | <sub>Auto-restart runner services stuck in an old Job Object</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:22</sub> |
| <sub>`CRSP868`</sub> | <sub>Stuck-job check reads the job limit, not any foreign job</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:22</sub> |
| <sub>`CRSP869`</sub> | <sub>Doctor times git as the runner account</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:22</sub> |
| <sub>`CRSP870`</sub> | <sub>Doctor checks the runner account uses the git mirror</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:22</sub> |
| <sub>`CRSP871`</sub> | <sub>Add missing CRSP831 change note</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:22</sub> |
| <sub>`CRSP880`</sub> | <sub>AWS machine: contract routes and generated clients</sub> | <sub>CRSP917</sub> | <sub>01 Jan 14:22</sub> |
| <sub>`CRSP863`</sub> | <sub>Prototype: Terminal layout card shows the real default console</sub> | <sub>—</sub> | <sub>01 Jan 10:14</sub> |
| <sub>`LOOK510`</sub> | <sub>Prototype: runner removal says what it does, one run at a time</sub> | <sub>—</sub> | <sub>01 Jan 10:14</sub> |
| <sub>`LOOK512`</sub> | <sub>Runners pane: a chosen count has no visible Apply, message points to itself</sub> | <sub>—</sub> | <sub>01 Jan 09:40</sub> |
| <sub>`LOOK511`</sub> | <sub>Linux ephemeral How many: automatic from machine resources, no count to set</sub> | <sub>—</sub> | <sub>01 Jan 09:39</sub> |
| <sub>`CRSP834`</sub> | <sub>Fix Dependabot go-minor-patch PR #1133 (red CI)</sub> | <sub>—</sub> | <sub>01 Jan 09:29</sub> |
| <sub>`CRSP835`</sub> | <sub>Fix Dependabot npm-minor-patch PR #1134 (red CI)</sub> | <sub>—</sub> | <sub>01 Jan 09:29</sub> |
| <sub>`CRSP910`</sub> | <sub>Study: why crsp-nuc8-linux goes offline under CRSP load</sub> | <sub>—</sub> | <sub>01 Jan 09:29</sub> |
| <sub>`CRSP888`</sub> | <sub>Windows VMs: stop offering windows-vm that cannot run</sub> | <sub>CRSP905</sub> | <sub>01 Jan 01:40</sub> |
| <sub>`CRSP905`</sub> | <sub>RELEASE-193: AWS Help words, Windows VM suggestion fix, AWS decision</sub> | <sub>RELEASE-193</sub> | <sub>01 Jan 01:40</sub> |
| <sub>`CRSP913`</sub> | <sub>Join RELEASE-193: PRs 1161 and 1162 rebased on main</sub> | <sub>CRSP905</sub> | <sub>01 Jan 01:40</sub> |
| <sub>`CRSP914`</sub> | <sub>Rebase Dependabot npm PR 1134 on main</sub> | <sub>—</sub> | <sub>01 Jan 01:40</sub> |
| <sub>`CRSP878`</sub> | <sub>AWS Help topic: reword to what exists today</sub> | <sub>CRSP905</sub> | <sub>01 Jan 01:39</sub> |
| <sub>`CRSP879`</sub> | <sub>AWS machine: decision record and spec section</sub> | <sub>CRSP905</sub> | <sub>01 Jan 01:39</sub> |
| <sub>`CRSP856`</sub> | <sub>RELEASE-191: Linux Containers switch and Runners pane Apply (console port)</sub> | <sub>RELEASE-191</sub> | <sub>01 Jan 01:00</sub> |
| <sub>`CRSP859`</sub> | <sub>Port LOOK511 and LOOK512 to the console</sub> | <sub>CRSP856</sub> | <sub>01 Jan 01:00</sub> |
| <sub>`CRSP862`</sub> | <sub>RELEASE-192: pool tools from the job's CI needs, services jobs with own Docker</sub> | <sub>RELEASE-192</sub> | <sub>01 Jan 01:00</sub> |
| <sub>`CRSP877`</sub> | <sub>Docker jobs: real-engine CI test and live check</sub> | <sub>CRSP862</sub> | <sub>01 Jan 01:00</sub> |
| <sub>`CRSP912`</sub> | <sub>Join RELEASE-192: PRs 1159 and 1160 rebased on main</sub> | <sub>CRSP862</sub> | <sub>01 Jan 01:00</sub> |
| <sub>`CRSP915`</sub> | <sub>Guards for UX-102 to UX-111 (none-yet limit hit)</sub> | <sub>CRSP862</sub> | <sub>01 Jan 01:00</sub> |
| <sub>`CRSP872`</sub> | <sub>Docker jobs: need and routing</sub> | <sub>CRSP862</sub> | <sub>01 Jan 00:59</sub> |
| <sub>`CRSP873`</sub> | <sub>Docker jobs: images (docker CLI, dockerd image)</sub> | <sub>CRSP862</sub> | <sub>01 Jan 00:59</sub> |
| <sub>`CRSP874`</sub> | <sub>Docker jobs: job and rootless daemon pair</sub> | <sub>CRSP862</sub> | <sub>01 Jan 00:59</sub> |
| <sub>`CRSP875`</sub> | <sub>Docker jobs: CPU budget, sweep and adopt</sub> | <sub>CRSP862</sub> | <sub>01 Jan 00:59</sub> |
| <sub>`CRSP876`</sub> | <sub>Docker jobs: probe and Doctor check</sub> | <sub>CRSP862</sub> | <sub>01 Jan 00:59</sub> |
| <sub>`CRSP860`</sub> | <sub>Pool image lacks packaging tools for comics Linux package job</sub> | <sub>CRSP862</sub> | <sub>01 Jan 00:54</sub> |

</details>

## All tasks by feature (1704)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>14</sub> | <sub>4</sub> | <sub>877</sub> | <sub>955</sub> | <sub>98%</sub> |
| <sub>look</sub> | <sub>0</sub> | <sub>1</sub> | <sub>499</sub> | <sub>511</sub> | <sub>99%</sub> |
| <sub>operations</sub> | <sub>3</sub> | <sub>3</sub> | <sub>133</sub> | <sub>148</sub> | <sub>95%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>24</sub> | <sub>26</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
