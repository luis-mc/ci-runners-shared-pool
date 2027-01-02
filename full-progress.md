# Full Progress
**CI Runners Shared Pool** · last update 02 Jan 2027, 10:28 UTC · generated from `docs/project/registry.json` by luismc-docs 2.51.0

| Needs you | Running | Built | To do | Live in 24 h |
|:-:|:-:|:-:|:-:|:-:|
| <sub>**11**</sub> | <sub>**1**</sub> | <sub>**5**</sub> | <sub>**12**</sub> | <sub>**41**</sub> |

![Needs you](https://img.shields.io/badge/11%20need%20you-cf222e?style=flat-square) `CRSP889` Windows VMs: hand spike (boot, clone, guest socket, LAN block); `CRSP929` Port S3 cache switch in AWS setup (CRSP906 prototype); `CRSP931` RELEASE-200: VM start stages + S3 cache switch ports (CRSP928, CRSP929); `CRSP932` RELEASE-201: plugin config update 1.102.0 / 2.50.3 (CRSP923); `CRSP934` Pool Repositories and Timeline load slowly (2027-01-02); `CRSP935` Runner page: merge Overview and About into one screen; size wording; `CRSP936` Repositories: TURN OFF and opt-out for every repo using the pool; `CRSP937` Components: Git update on Debian shows the real error; `OPS102` Comics-organizer CI on the pool until all Linux and Windows jobs pass; `OPS144` comics-organizer: secret scan step times out after 2 min on Windows; `OPS150` A runner for a cancelled job must not hold a slot or show in use

## Releases in flight (3)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-200
  R200 agents :done, r200p0, 2027-01-02T02:00, 2027-01-02T04:30
  R200 join :done, r200p1, 2027-01-02T04:30, 2027-01-02T05:00
  R200 ci :done, r200p2, 2027-01-02T05:00, 2027-01-02T05:40
  R200 merge :done, r200p3, 2027-01-02T05:40, 2027-01-02T05:50
  R200 Live :milestone, r200m, 2027-01-02T05:50, 0m
  section RELEASE-201
  R201 agents :done, r201p0, 2027-01-02T02:00, 2027-01-02T03:30
  R201 join :done, r201p1, 2027-01-02T06:00, 2027-01-02T06:15
  R201 ci :done, r201p2, 2027-01-02T06:15, 2027-01-02T06:55
  R201 merge :done, r201p3, 2027-01-02T06:55, 2027-01-02T07:05
  R201 Live :milestone, r201m, 2027-01-02T07:05, 0m
  section RELEASE-202
  R202 agents :done, r202p0, 2027-01-02T02:30, 2027-01-02T05:00
  R202 join :done, r202p1, 2027-01-02T07:05, 2027-01-02T07:30
  R202 ci :done, r202p2, 2027-01-02T07:30, 2027-01-02T08:10
  R202 merge :done, r202p3, 2027-01-02T08:10, 2027-01-02T08:20
  R202 Live :milestone, r202m, 2027-01-02T08:20, 0m
```

### RELEASE-200 — VM start stages + S3 cache switch ports (CRSP928, CRSP929)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>**02 Jan ~05:50**</sub> | <sub>own run (not opened yet)</sub> | <sub>2 local agents ~2.5 h, join 30 min, CI 40 min</sub> |

**RELEASE-200 CI as of 10:28 UTC** · CI 7 workflows: 7 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>04:55 UTC</sub> | <sub>in 16m 47s</sub> | <sub>[CI run 53250923702 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53250923702 "CI run 53250923702 · pull request on CRSP931-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>04:55 UTC</sub> | <sub>in 44s</sub> | <sub>[dev-standards run 53250923661 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53250923661 "dev-standards run 53250923661 · pull request on CRSP931-integration")</sub> |
| <sub>Installer packages</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>04:55 UTC</sub> | <sub>in 4m 38s</sub> | <sub>[Installer packages run 53250923720 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53250923720 "Installer packages run 53250923720 · pull request on CRSP931-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>04:55 UTC</sub> | <sub>in 1m 48s</sub> | <sub>[Package run 53250923803 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53250923803 "Package run 53250923803 · pull request on CRSP931-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>08:30 UTC</sub> | <sub>in 29s</sub> | <sub>[Train cleanup run 53272565197 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53272565197 "Train cleanup run 53272565197 · pull request on CRSP931-integration")</sub> |
| <sub>Tray smoke</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>04:55 UTC</sub> | <sub>in 3m 41s</sub> | <sub>[Tray smoke run 53250923660 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53250923660 "Tray smoke run 53250923660 · pull request on CRSP931-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>04:55 UTC</sub> | <sub>in 1m 09s</sub> | <sub>[website run 53250923655 · pull request on CRSP931-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53250923655 "website run 53250923655 · pull request on CRSP931-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>02:00</sub> | <sub>04:30</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>04:30</sub> | <sub>05:00</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>05:00</sub> | <sub>05:40</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>05:40</sub> | <sub>05:50</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP929`</sub> | <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>Port S3 cache switch in AWS setup (CRSP906 prototype)</sub> | <sub>02 Jan ~04:30</sub> | <sub>—</sub> |
| <sub>`CRSP928`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Port VM start stages (machine page, CRSP921 prototype)</sub> | <sub>02 Jan</sub> | <sub>CI 6 workflows: 6 passed</sub> |

</details>

### RELEASE-201 — plugin config update 1.102.0 / 2.50.3 (CRSP923)

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>**02 Jan ~07:05**</sub> | <sub>own run (not opened yet)</sub> | <sub>agent ~1.5 h, then waits for R200 CI, CI 40 min</sub> |

**RELEASE-201 CI as of 10:28 UTC** · CI 4 workflows: 4 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>08:54 UTC</sub> | <sub>in 14m 35s</sub> | <sub>[CI run 53274947218 · pull request on CRSP932-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53274947218 "CI run 53274947218 · pull request on CRSP932-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>08:54 UTC</sub> | <sub>in 53s</sub> | <sub>[dev-standards run 53274947163 · pull request on CRSP932-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53274947163 "dev-standards run 53274947163 · pull request on CRSP932-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>09:10 UTC</sub> | <sub>in 17s</sub> | <sub>[Train cleanup run 53276622156 · pull request on CRSP932-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53276622156 "Train cleanup run 53276622156 · pull request on CRSP932-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>08:54 UTC</sub> | <sub>in 1m 18s</sub> | <sub>[website run 53274947200 · pull request on CRSP932-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53274947200 "website run 53274947200 · pull request on CRSP932-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>02:00</sub> | <sub>03:30</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>06:00</sub> | <sub>06:15</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>06:15</sub> | <sub>06:55</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>06:55</sub> | <sub>07:05</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP923`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Plugin config update 1.102.0 / 2.50.3 (own release)</sub> | <sub>02 Jan</sub> | <sub>CI 3 workflows: 3 passed · CI stale: as of 09:14 UTC, 1 h old</sub> |

</details>

### RELEASE-202 — fast pool pages, runner page, stale runners, Git, repo opt-out

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![To do](https://img.shields.io/badge/To%20do-57606a?style=flat-square)</sub> | <sub>**02 Jan ~08:20**</sub> | <sub>own run (not opened yet)</sub> | <sub>after RELEASE-201 merge ~07:05, join+CI ~75 min</sub> |

**RELEASE-202 CI as of 10:28 UTC** · CI 5 workflows: 1 running, 4 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>09:54 UTC</sub> | <sub>in 30m 59s</sub> | <sub>[CI run 53281145054 · pull request on CRSP933-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53281145054 "CI run 53281145054 · pull request on CRSP933-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>09:54 UTC</sub> | <sub>in 40s</sub> | <sub>[dev-standards run 53281144839 · pull request on CRSP933-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53281144839 "dev-standards run 53281144839 · pull request on CRSP933-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>09:54 UTC</sub> | <sub>in 1m 47s</sub> | <sub>[Package run 53281144841 · pull request on CRSP933-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53281144841 "Package run 53281144841 · pull request on CRSP933-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Running](https://img.shields.io/badge/running-bf8700?style=flat-square)</sub> | <sub>10:28 UTC</sub> | <sub>elapsed 0s</sub> | <sub>[Train cleanup run 53284704632 · pull request on CRSP933-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53284704632 "Train cleanup run 53284704632 · pull request on CRSP933-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>09:54 UTC</sub> | <sub>in 1m 07s</sub> | <sub>[website run 53281144863 · pull request on CRSP933-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53281144863 "website run 53281144863 · pull request on CRSP933-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>02:30</sub> | <sub>05:00</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>07:05</sub> | <sub>07:30</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>07:30</sub> | <sub>08:10</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>08:10</sub> | <sub>08:20</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP934`</sub> | <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>Pool Repositories and Timeline load slowly (2027-01-02)</sub> | <sub>02 Jan ~04:30</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`CRSP935`</sub> | <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>Runner page: merge Overview and About into one screen; size wording</sub> | <sub>02 Jan ~04:30</sub> | <sub>CI 3 workflows: 3 passed</sub> |
| <sub>`CRSP936`</sub> | <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>Repositories: TURN OFF and opt-out for every repo using the pool</sub> | <sub>02 Jan ~04:30</sub> | <sub>—</sub> |
| <sub>`CRSP937`</sub> | <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>Components: Git update on Debian shows the real error</sub> | <sub>02 Jan ~04:30</sub> | <sub>—</sub> |
| <sub>`OPS150`</sub> | <sub>![Needs you](https://img.shields.io/badge/Needs%20you-cf222e?style=flat-square)</sub> | <sub>A runner for a cancelled job must not hold a slot or show in use</sub> | <sub>02 Jan ~04:30</sub> | <sub>CI 4 workflows: 4 passed</sub> |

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

## Running outside a release (1)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP940`</sub> | <sub>CLAUDE.md rules: merge+tag on green, cloud-first agents</sub> | <sub>02 Jan ~11:30</sub> | <sub>PR CI ~30 min</sub> |

</details>

## To do (11)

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
| <sub>`CRSP939`</sub> | <sub>Fix flaky update test: TempDir cleanup not empty</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`OPS135`</sub> | <sub>Windows job VMs: fresh Hyper-V VM per job, per-repo cache disk</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`OPS151`</sub> | <sub>NUC drops offline often; its 3 disks fill in a day</sub> | <sub>—</sub> | <sub>—</sub> |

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

## Shipped in the last 48 hours (66)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`CRSP938`</sub> | <sub>Images page: Windows base row (ISO source, hash, expiry) prototype</sub> | <sub>—</sub> | <sub>02 Jan 10:25</sub> |
| <sub>`CRSP930`</sub> | <sub>RELEASE-199: Windows runner job-object fix (OPS149)</sub> | <sub>RELEASE-199</sub> | <sub>02 Jan 04:44</sub> |
| <sub>`OPS149`</sub> | <sub>Windows jobs fail at git.exe: AssignProcessToJobObject (50)</sub> | <sub>CRSP930</sub> | <sub>02 Jan 04:44</sub> |
| <sub>`CRSP918`</sub> | <sub>Port LOOK511 + LOOK512 to the console (Linux switch, Apply changes)</sub> | <sub>CRSP927</sub> | <sub>02 Jan 01:36</sub> |
| <sub>`CRSP920`</sub> | <sub>Port LOOK510 + CRSP863 to the console (removal flow, Terminal card)</sub> | <sub>CRSP927</sub> | <sub>02 Jan 01:36</sub> |
| <sub>`CRSP927`</sub> | <sub>RELEASE-198: console ports of LOOK510/511/512 and CRSP863</sub> | <sub>RELEASE-198</sub> | <sub>02 Jan 01:36</sub> |
| <sub>`OPS146`</sub> | <sub>Linux pool container: Access is denied on crsp cache folder</sub> | <sub>CRSP926</sub> | <sub>02 Jan 00:02</sub> |
| <sub>`OPS147`</sub> | <sub>WSL hangs and crsp piles up wsl.exe probes</sub> | <sub>CRSP926</sub> | <sub>02 Jan 00:02</sub> |
| <sub>`CRSP926`</sub> | <sub>RELEASE-197: runner clean-up, cache folder, WSL probe fixes</sub> | <sub>RELEASE-197</sub> | <sub>02 Jan 00:01</sub> |
| <sub>`OPS145`</sub> | <sub>Runner marked not clean after a failed job takes no job until cleaned</sub> | <sub>CRSP926</sub> | <sub>02 Jan 00:01</sub> |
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

## All tasks by feature (1718)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>19</sub> | <sub>4</sub> | <sub>883</sub> | <sub>966</sub> | <sub>97%</sub> |
| <sub>look</sub> | <sub>0</sub> | <sub>1</sub> | <sub>499</sub> | <sub>511</sub> | <sub>99%</sub> |
| <sub>operations</sub> | <sub>5</sub> | <sub>0</sub> | <sub>137</sub> | <sub>151</sub> | <sub>96%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>24</sub> | <sub>26</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
