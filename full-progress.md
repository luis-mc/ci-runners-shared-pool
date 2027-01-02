# Full Progress
**CI Runners Shared Pool** · last update 02 Jan 2027, 18:07 UTC · generated from `docs/project/registry.json` by luismc-docs 2.52.0

| Needs you | Running | Built | Waiting | To do | Live in 24 h |
|:-:|:-:|:-:|:-:|:-:|:-:|
| <sub>**3**</sub> | <sub>**18**</sub> | <sub>**10**</sub> | <sub>**1**</sub> | <sub>**20**</sub> | <sub>**53**</sub> |

![Needs you](https://img.shields.io/badge/3%20need%20you-cf222e?style=flat-square) `CRSP889` Windows VMs: hand spike (boot, clone, guest socket, LAN block); `OPS152` NUC host: find why it resets (power, heat, firmware); `OPS153` Docker volumes: confirm what fills the disk and clear

## Releases in flight (1)

<details open>
<summary><sub>Show / hide</sub></summary>

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'doneTaskBkgColor': '#DCEFE4', 'doneTaskBorderColor': '#17784A', 'activeTaskBkgColor': '#FBEBC8', 'activeTaskBorderColor': '#B26A00', 'taskBkgColor': '#DDE6FA', 'taskBorderColor': '#2D46C8', 'taskTextColor': '#141A23', 'taskTextDarkColor': '#141A23', 'taskTextOutsideColor': '#141A23', 'taskTextLightColor': '#141A23', 'todayLineColor': '#C0352B', 'gridColor': '#D5DAE1', 'sectionBkgColor': '#3D63DD', 'altSectionBkgColor': '#9A6BE8', 'sectionBkgColor2': '#3D63DD', 'fontSize': '12px'}, 'gantt': {'barHeight': 18, 'fontSize': 12, 'sectionFontSize': 12}}}%%
gantt
  dateFormat YYYY-MM-DDTHH:mm
  axisFormat %H:%M
  section RELEASE-205
  R205 agents :done, r205p0, 2027-01-02T14:30, 2027-01-02T16:30
  R205 join :done, r205p1, 2027-01-02T16:30, 2027-01-02T16:45
  R205 ci :done, r205p2, 2027-01-02T16:45, 2027-01-02T17:15
  R205 merge :done, r205p3, 2027-01-02T17:15, 2027-01-02T17:25
  R205 Live :milestone, r205m, 2027-01-02T17:25, 0m
```

### RELEASE-205 — Release: disk and memory first wave, checks page fixes

<details open>
<summary><sub>Show / hide</sub></summary>

| Status | Expected live | Pull request | Basis |
|:--|:--|:--|:--|
| <sub>![To do](https://img.shields.io/badge/To%20do-57606a?style=flat-square)</sub> | <sub>**02 Jan ~17:25**</sub> | <sub>own run (not opened yet)</sub> | <sub>cloud agents ~2 h, then join and CI</sub> |

**RELEASE-205 CI as of 18:07 UTC** · CI 7 workflows: 7 passed

| CI workflow | State | Started | Time | Run |
|:--|:--|:-:|--:|:-:|
| <sub>CI</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 20m 02s</sub> | <sub>[CI run 53331200515 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53331200515 "CI run 53331200515 · pull request on CRSP982-integration")</sub> |
| <sub>dev-standards</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 41s</sub> | <sub>[dev-standards run 53331200415 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53331200415 "dev-standards run 53331200415 · pull request on CRSP982-integration")</sub> |
| <sub>Installer packages</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 5m 18s</sub> | <sub>[Installer packages run 53331200427 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53331200427 "Installer packages run 53331200427 · pull request on CRSP982-integration")</sub> |
| <sub>Package</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 1m 55s</sub> | <sub>[Package run 53331200401 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53331200401 "Package run 53331200401 · pull request on CRSP982-integration")</sub> |
| <sub>Train cleanup</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:45 UTC</sub> | <sub>in 22s</sub> | <sub>[Train cleanup run 53334084734 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53334084734 "Train cleanup run 53334084734 · pull request on CRSP982-integration")</sub> |
| <sub>Tray smoke</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 3m 43s</sub> | <sub>[Tray smoke run 53331200399 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53331200399 "Tray smoke run 53331200399 · pull request on CRSP982-integration")</sub> |
| <sub>website</sub> | <sub>![Live](https://img.shields.io/badge/passed-1a7f37?style=flat-square)</sub> | <sub>17:21 UTC</sub> | <sub>in 1m 04s</sub> | <sub>[website run 53331200406 · pull request on CRSP982-integration](https://github.com/luis-mc/ci-runners-shared-pool/actions/runs/53331200406 "website run 53331200406 · pull request on CRSP982-integration")</sub> |

| Phase | Start | End | State |
|:--|:-:|:-:|:--|
| <sub>Agents</sub> | <sub>14:30</sub> | <sub>16:30</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Join</sub> | <sub>16:30</sub> | <sub>16:45</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Ci</sub> | <sub>16:45</sub> | <sub>17:15</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |
| <sub>Merge</sub> | <sub>17:15</sub> | <sub>17:25</sub> | <sub>![Live](https://img.shields.io/badge/done-1a7f37?style=flat-square)</sub> |

| Task | Status | Work | Expected | PR / CI |
|:--|:--|:--|:--|:--|
| <sub>`CRSP966`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Disk: empty the pool home after the last job, HOME per job</sub> | <sub>02 Jan ~18:45</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP967`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Disk: measure the home, home_full reason, 5 GB stop line</sub> | <sub>02 Jan ~18:45</sub> | <sub>—</sub> |
| <sub>`CRSP968`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Disk: read the right disk on Windows and Linux, disk_unknown</sub> | <sub>02 Jan ~18:45</sub> | <sub>—</sub> |
| <sub>`CRSP970`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Cache lanes: cap at 8 GiB and clear after an untrusted job</sub> | <sub>02 Jan ~19:00</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP971`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Cache service: crsp-cache container, job token, partitions, 12 GiB cap</sub> | <sub>02 Jan ~19:00</sub> | <sub>CI 6 workflows: 6 passed</sub> |
| <sub>`CRSP972`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Cache service: actions/cache on the local service, earlier (owner)</sub> | <sub>02 Jan ~19:00</sub> | <sub>—</sub> |
| <sub>`CRSP974`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>WSL: 7-day peak and the new memory cap formula</sub> | <sub>02 Jan ~19:00</sub> | <sub>CI 6 workflows: 6 passed</sub> |
| <sub>`CRSP976`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>WSL: ask in the console before changing .wslconfig (12b)</sub> | <sub>02 Jan ~19:00</sub> | <sub>—</sub> |
| <sub>`CRSP977`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Pools: remove an idle pool after 30 min, count all tmpfs, default limit</sub> | <sub>02 Jan ~19:00</sub> | <sub>—</sub> |
| <sub>`CRSP978`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Memory: warn at 80 percent host memory, hold new jobs at 90 percent</sub> | <sub>02 Jan ~19:00</sub> | <sub>—</sub> |
| <sub>`CRSP979`</sub> | <sub>![Running](https://img.shields.io/badge/Running-bf8700?style=flat-square)</sub> | <sub>Controller label on pool containers and volumes, machine lock</sub> | <sub>02 Jan ~19:00</sub> | <sub>—</sub> |
| <sub>`CRSP953`</sub> | <sub>![To do](https://img.shields.io/badge/To%20do-57606a?style=flat-square)</sub> | <sub>Plugin config: apply delivery 1.105.0, docs 2.52.0, setup 1.29.3</sub> | <sub>02 Jan ~16:00</sub> | <sub>—</sub> |
| <sub>`CRSP942`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Registry: wire the image push from builds</sub> | <sub>02 Jan</sub> | <sub>—</sub> |
| <sub>`CRSP943`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Activity: say the machine restarted, ignore small memory change</sub> | <sub>02 Jan</sub> | <sub>—</sub> |
| <sub>`CRSP946`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Prune old release images on machines</sub> | <sub>02 Jan</sub> | <sub>—</sub> |
| <sub>`CRSP947`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Registry spec and empty Images page: say builds are not pushed yet</sub> | <sub>02 Jan</sub> | <sub>CI 6 workflows: 6 passed</sub> |
| <sub>`CRSP969`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Health: size per Docker volume in the machine report</sub> | <sub>02 Jan</sub> | <sub>CI 4 workflows: 4 passed</sub> |
| <sub>`CRSP973`</sub> | <sub>![Built](https://img.shields.io/badge/Built-0969da?style=flat-square)</sub> | <sub>Images: remove old base and daemon images, cap the build cache</sub> | <sub>02 Jan</sub> | <sub>—</sub> |
| <sub>`CRSP945`</sub> | <sub>![Live](https://img.shields.io/badge/Live-1a7f37?style=flat-square)</sub> | <sub>Disk warning: one per filesystem, longer sample span</sub> | <sub>02 Jan</sub> | <sub>CI 6 workflows: 6 passed</sub> |
| <sub>`CRSP954`</sub> | <sub>![Live](https://img.shields.io/badge/Live-1a7f37?style=flat-square)</sub> | <sub>Checks page: durations show 1000x too long (seconds read as ms)</sub> | <sub>02 Jan</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 17:20 UTC, 47 min old</sub> |
| <sub>`CRSP955`</sub> | <sub>![Live](https://img.shields.io/badge/Live-1a7f37?style=flat-square)</sub> | <sub>Checks page: Needed to merge shows unknown, list every failed check</sub> | <sub>02 Jan</sub> | <sub>—</sub> |
| <sub>`CRSP965`</sub> | <sub>![Live](https://img.shields.io/badge/Live-1a7f37?style=flat-square)</sub> | <sub>Pool supervisor hangs on one stuck command; bound every tick command</sub> | <sub>02 Jan</sub> | <sub>CI 6 workflows: 6 passed</sub> |
| <sub>`CRSP975`</sub> | <sub>![Live](https://img.shields.io/badge/Live-1a7f37?style=flat-square)</sub> | <sub>WSL: stop writing .wslconfig by itself (12a, now)</sub> | <sub>02 Jan</sub> | <sub>CI 4 workflows: 4 passed · CI stale: as of 17:44 UTC, 23 min old</sub> |

</details>

</details>

## Needs you (3)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP889`</sub> | <sub>Windows VMs: hand spike (boot, clone, guest socket, LAN block)</sub> | <sub>01 Jan ~12:00</sub> | <sub>your answers on the spike plan</sub> |
| <sub>`OPS152`</sub> | <sub>NUC host: find why it resets (power, heat, firmware)</sub> | <sub>03 Jan ~12:00</sub> | <sub>Owner checks the NUC host logs, power and heat; crsp cannot read them</sub> |
| <sub>`OPS153`</sub> | <sub>Docker volumes: confirm what fills the disk and clear</sub> | <sub>03 Jan ~12:00</sub> | <sub>Owner runs docker system df -v on the NUC and decides what to clear</sub> |

</details>

## Running outside a release (7)

<details open>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP956`</sub> | <sub>Checks page: permission banner below the result, one line (UX prototype first)</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |
| <sub>`CRSP957`</sub> | <sub>Runs on identity: GitHub-hosted runs not shown as crsp (UX prototype first)</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |
| <sub>`CRSP958`</sub> | <sub>Run and job detail: author, attempt, re-run, failure excerpt, queue reason</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |
| <sub>`CRSP959`</sub> | <sub>Consistency: titles, counts, button hierarchy, clocks across run pages</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |
| <sub>`CRSP960`</sub> | <sub>Speed: run, job and checks pages load under 1 s (cache and prefetch)</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |
| <sub>`CRSP961`</sub> | <sub>Checks: as a tab on the Run page, latest run per workflow, PR headline</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |
| <sub>`CRSP962`</sub> | <sub>GitHub App permissions: ask once, fill What happened from the jobs API</sub> | <sub>02 Jan ~19:15</sub> | <sub>cloud agent still pushing; 18:05 check</sub> |

</details>

## Waiting and on hold (1)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP916`</sub> | <sub>Main goes red on docs freshness after each release</sub> | <sub>02 Jan ~19:00</sub> | <sub>needs dev-standards change; message drafted</sub> |

</details>

## To do (18)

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
| <sub>`CRSP980`</sub> | <sub>Measure disk and memory on both machines before and after</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP983`</sub> | <sub>Docker disk compact must not run wsl --shutdown by itself</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP984`</sub> | <sub>Supervisor test flaky: busy check can lose to the script rewrite</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP986`</sub> | <sub>Port one runners list (CRSP985 prototype) to the console</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP987`</sub> | <sub>Port CRSP944/964 prototype: WSL approval, disk block, DB offer</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP988`</sub> | <sub>S3 cache pane: stop saying machines copy caches until built</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP989`</sub> | <sub>CI: one run per PR push (merge dev-standards, website, Package into CI)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP990`</sub> | <sub>Where page: order list and table disagree; AWS says cannot start, no way forward</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP991`</sub> | <sub>AWS page: one flow, OS and runner kinds clear (UX prototype first)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`CRSP992`</sub> | <sub>Checkbox: checked state clear in every theme (UX prototype first)</sub> | <sub>—</sub> | <sub>—</sub> |
| <sub>`OPS135`</sub> | <sub>Windows job VMs: fresh Hyper-V VM per job, per-repo cache disk</sub> | <sub>—</sub> | <sub>—</sub> |

</details>

## Built, not released (4)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Expected | Waiting on |
|:--|:--|:--|:--|
| <sub>`CRSP861`</sub> | <sub>Jobs with services: containers fail in the pool (no docker)</sub> | <sub>30 Dec</sub> | <sub>—</sub> |
| <sub>`CRSP922`</sub> | <sub>Linux job containers killed at git checkout (exit 137)</sub> | <sub>01 Jan ~23:00</sub> | <sub>—</sub> |
| <sub>`CRSP929`</sub> | <sub>Port S3 cache switch in AWS setup (CRSP906 prototype)</sub> | <sub>02 Jan</sub> | <sub>—</sub> |
| <sub>`LOOK464`</sub> | <sub>Console port 2: prototype LOOK446-LOOK461</sub> | <sub>18 Dec</sub> | <sub>—</sub> |

</details>

## Shipped in the last 48 hours (90)

<details>
<summary><sub>Show / hide</sub></summary>

| Task | Work | Release | Live since |
|:--|:--|:--|:--|
| <sub>`CRSP945`</sub> | <sub>Disk warning: one per filesystem, longer sample span</sub> | <sub>CRSP982</sub> | <sub>02 Jan 18:07</sub> |
| <sub>`CRSP954`</sub> | <sub>Checks page: durations show 1000x too long (seconds read as ms)</sub> | <sub>CRSP982</sub> | <sub>02 Jan 18:07</sub> |
| <sub>`CRSP955`</sub> | <sub>Checks page: Needed to merge shows unknown, list every failed check</sub> | <sub>CRSP982</sub> | <sub>02 Jan 18:07</sub> |
| <sub>`CRSP965`</sub> | <sub>Pool supervisor hangs on one stuck command; bound every tick command</sub> | <sub>CRSP982</sub> | <sub>02 Jan 18:07</sub> |
| <sub>`CRSP975`</sub> | <sub>WSL: stop writing .wslconfig by itself (12a, now)</sub> | <sub>CRSP982</sub> | <sub>02 Jan 18:07</sub> |
| <sub>`CRSP944`</sub> | <sub>Machine page: Docker split, VM fact, last boot</sub> | <sub>—</sub> | <sub>02 Jan 17:54</sub> |
| <sub>`CRSP964`</sub> | <sub>New project needing a database in CI works with no setup (UX prototype first)</sub> | <sub>—</sub> | <sub>02 Jan 17:54</sub> |
| <sub>`CRSP985`</sub> | <sub>Runners on a machine: one list for ephemeral and persistent (UX prototype first)</sub> | <sub>—</sub> | <sub>02 Jan 17:33</sub> |
| <sub>`CRSP963`</sub> | <sub>Investigate moobable artifact-prune runs cancelled 23-29 Dec with no runner</sub> | <sub>—</sub> | <sub>02 Jan 15:32</sub> |
| <sub>`CRSP950`</sub> | <sub>Design: disk and memory budget per machine, cache service for pool jobs</sub> | <sub>—</sub> | <sub>02 Jan 14:34</sub> |
| <sub>`CRSP939`</sub> | <sub>Fix flaky update test: TempDir cleanup not empty</sub> | <sub>CRSP948</sub> | <sub>02 Jan 13:27</sub> |
| <sub>`CRSP948`</sub> | <sub>Release: flaky update test fix (CRSP939)</sub> | <sub>RELEASE-203</sub> | <sub>02 Jan 13:27</sub> |
| <sub>`OPS151`</sub> | <sub>NUC drops offline often; its 3 disks fill in a day</sub> | <sub>—</sub> | <sub>02 Jan 13:27</sub> |
| <sub>`CRSP937`</sub> | <sub>Components: Git update on Debian shows the real error</sub> | <sub>CRSP933</sub> | <sub>02 Jan 11:10</sub> |
| <sub>`OPS150`</sub> | <sub>A runner for a cancelled job must not hold a slot or show in use</sub> | <sub>CRSP933</sub> | <sub>02 Jan 11:10</sub> |
| <sub>`CRSP936`</sub> | <sub>Repositories: TURN OFF and opt-out for every repo using the pool</sub> | <sub>CRSP933</sub> | <sub>02 Jan 11:05</sub> |
| <sub>`CRSP934`</sub> | <sub>Pool Repositories and Timeline load slowly (2027-01-02)</sub> | <sub>CRSP933</sub> | <sub>02 Jan 11:04</sub> |
| <sub>`CRSP935`</sub> | <sub>Runner page: merge Overview and About into one screen; size wording</sub> | <sub>CRSP933</sub> | <sub>02 Jan 11:04</sub> |
| <sub>`CRSP933`</sub> | <sub>RELEASE-202: fast pool pages, runner page, stale runners, Git, repo opt-out</sub> | <sub>RELEASE-202</sub> | <sub>02 Jan 11:03</sub> |
| <sub>`CRSP940`</sub> | <sub>CLAUDE.md rules: merge+tag on green, cloud-first agents</sub> | <sub>—</sub> | <sub>02 Jan 10:50</sub> |
| <sub>`CRSP931`</sub> | <sub>RELEASE-200: VM start stages + S3 cache switch ports (CRSP928, CRSP929)</sub> | <sub>RELEASE-200</sub> | <sub>02 Jan 10:35</sub> |
| <sub>`CRSP932`</sub> | <sub>RELEASE-201: plugin config update 1.102.0 / 2.50.3 (CRSP923)</sub> | <sub>RELEASE-201</sub> | <sub>02 Jan 10:35</sub> |
| <sub>`CRSP923`</sub> | <sub>Plugin config update 1.102.0 / 2.50.3 (own release)</sub> | <sub>CRSP932</sub> | <sub>02 Jan 10:34</sub> |
| <sub>`CRSP928`</sub> | <sub>Port VM start stages (machine page, CRSP921 prototype)</sub> | <sub>CRSP931</sub> | <sub>02 Jan 10:34</sub> |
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

## All tasks by feature (1772)

<details>
<summary><sub>Show / hide</sub></summary>

| Feature | Open | Built | Live | Total | Done |
|:--|--:|--:|--:|--:|--:|
| <sub>project</sub> | <sub>39</sub> | <sub>9</sub> | <sub>905</sub> | <sub>1018</sub> | <sub>95%</sub> |
| <sub>look</sub> | <sub>0</sub> | <sub>1</sub> | <sub>499</sub> | <sub>511</sub> | <sub>99%</sub> |
| <sub>operations</sub> | <sub>3</sub> | <sub>0</sub> | <sub>139</sub> | <sub>153</sub> | <sub>98%</sub> |
| <sub>handover</sub> | <sub>0</sub> | <sub>0</sub> | <sub>26</sub> | <sub>28</sub> | <sub>100%</sub> |
| <sub>research</sub> | <sub>0</sub> | <sub>0</sub> | <sub>24</sub> | <sub>26</sub> | <sub>100%</sub> |
| <sub>ci-run-insights</sub> | <sub>0</sub> | <sub>0</sub> | <sub>22</sub> | <sub>24</sub> | <sub>100%</sub> |
| <sub>tray</sub> | <sub>0</sub> | <sub>0</sub> | <sub>12</sub> | <sub>12</sub> | <sub>100%</sub> |

</details>

---
<sub>Written by script on every task change; no model, no tokens. The record is the source; edit it with <code>project_artifacts.py</code>, never this file.</sub>
