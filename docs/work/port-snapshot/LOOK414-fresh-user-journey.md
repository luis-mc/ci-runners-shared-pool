# LOOK414: Fresh user journey, round 1 (16 Dec)

Status: round 1 DONE (reading only, no code changed). Build tested: rev1204 at `2ffc893fc` (LOOK411 repository page in). LOOK413 (machine page) and LOOK415 (Motion) were still being built and are judged as their decisions say (D768-D771).

**Persona.** Just installed crsp on a Windows 11 mini-PC, read no manual, and wants CI for private and public repositories in under 10 minutes. Hardware: the Windows mini-PC, a Proxmox mini-PC (a Docker LXC plus a Windows VM) and a Mac mini. Repositories: (a) Linux-only CI, (b) a web app deployed to Vercel, (c) desktop installers for Windows, macOS and Linux, (d) a build server, (e) iOS and Android apps. Some are private, some public.

**Method.** The prototype at http://127.0.0.1:5291, driven by Playwright scripts in `scratchpad/look414/` (`w1.mjs` to `w7.mjs`, plus the helper `lib.mjs`). Outputs are `w*.out`; screenshots are in `look414/shots/` at 1300 px and 393 px. One headless browser ran at a time. Note on load: before the walk started the PC was already at 65-85% CPU from WSL (`vmmemWSL`), so every run was short.

**Headline.** The 10-minute goal is missed: about **63 clicks and 24 to 32 minutes**. About 12 minutes of that is inside crsp; 12 to 20 minutes is outside it (Proxmox, the VM console, macOS settings, GitHub pages). The prototype also has no fresh-install state, so step 0 (Connect GitHub) cannot be walked by clicks at all.

## 1. Journey timeline

Times are what the persona spends, measured where the step ran and estimated from the code where it could not (marked *est*).

| # | Step | Clicks | Time | Verdict |
|---|---|---|---|---|
| 0 | Open crsp after install (setup link from the tray) | 0 | 10 s | **Fail.** No first-run state. `/setup` redirects to Setup > Repositories of a full demo world: 5 machines, 11 repositories, "12 need you". The persona lands in someone else's busy pool. None of the 17 entries in "Pick a moment" is first run. |
| 1 | Connect GitHub (create the App, install it on repositories) | about 6 *est* | 2.5 min *est* | Not reachable by clicks: `GET /api/v1/setup` is always done in `demo/fixtures.ts`. From `Setup.tsx`: Account, then new or existing App, then the App name, then GitHub's page, back to crsp, then pick the repositories on GitHub. Then a separate "Name the pool" step (D791 makes the name read-only, so this step should go). |
| 2 | Find Add a machine | 3 (Setup, Machines, Add a machine) | 15 s | OK. The button sits in the action bar under the table. |
| 3 | Add this PC (the controller's own PC) | 5 more (Local machine, Next, Allow scanning, This PC, Add this PC) | 40 s + about 30 s join | **Defect.** The PC crsp runs on should join by itself. **Bug:** Done shows "Name Linux server, Linux x64, EPYC 7443P 24 cores, 128 GB", which is another machine's data, not a Windows 11 mini-PC. Done also says "Recommended: 12 CPUs and 64 GB, from 7 days of measured use" and "Basis: measured" for a machine that joined seconds ago. |
| 4 | Add the Proxmox Docker LXC (scan, then SSH) | 3 + 9 (Local machine, Next, Allow scanning, Pick, Next, User, Password, Next, Connect and install, Next) | 2.5 min in crsp + **5 to 10 min in Proxmox** | **Blocks.** crsp has no notion of Proxmox. The persona must create the LXC, turn on `nesting` and `keyctl` so Docker works inside it, turn on SSH, and find the address. Nothing tells them. The scan list shows a plain "Linux amd64, SSH is open" row. The User field is empty with no hint (root is the usual LXC user). |
| 5 | Add the Proxmox Windows VM (no remote sign-in, so a link) | 3 + 9 (... Pick, Next, Make the link, Install for me, Restart now, then Check and Done) | 2 min in crsp + **3 to 5 min at the VM console** (open the link, download, run, approve the administrator prompt) + about 3 min for WSL and the restart | **Slow.** The Review step still asks "Run Linux jobs in fresh containers?", "Persistent runners (about) 2" and "Largest job" (D776 and D777 remove these). Nothing checks that the VM has nested virtualization, which WSL 2 and the planned VM per job for Windows (OPS133) both need on Proxmox (`cpu: host`). |
| 6 | Add the Mac mini (SSH) | 3 + 10 | 2.5 min + **1 to 2 min in System Settings** | The Mac shows as "SSH is open" only if Remote Login is on. A fresh Mac has it off, so it shows "No remote sign-in" or is missing, and nothing says "turn on Remote Login". **Bug:** the default Largest job is "Medium", which the same screen flags as "above the whole CI budget (2 CPUs, 7 GB)". The default is invalid. |
| 7 | Turn on the repositories, private and public (5 of them) | 5 ticks + Turn on 5 + Turn on 5 repositories = 7; the public ones took 4 clicks (measured) | 40 s in crsp + **1 min per repository on GitHub** to merge the runs-on pull request | Fast inside crsp (the tick-and-"Turn on N" flow is good). But Done says "Your code and workflows are not touched … 8 jobs run on the pool now", while the repository page still has the step "Switch to crsp runners" (a pull request). These two cannot both be true. Public repositories turn on with no word about forks or the organization setting for public repositories (D784). |
| 8 | See the first job run | 2 (Open the pool queue, then look) | 2 to 3 min, on GitHub | **Dead end.** Done says "Push a commit or re-run a job: its jobs … show in Pool, Queue". The persona has to go to GitHub to start a run. "Open the pool queue" opens Pool > Repositories; there is no Queue tab (the tabs are Repositories, Timeline, Board, Radar, Pool map, History). |
| | **Total** | **about 63** | **24 to 32 min** (about 12 in crsp) | Goal: 10 min and about 15 clicks |

What the target journey looks like once the change list below is built: first run asks two consents (use this PC; scan the network). This PC joins by itself while GitHub connects. The scan lists the LXC, the VM and the Mac with a "how to get it ready" line each. Pick, sign in, done. Tick all repositories, then Turn on: one review covering the variables, the pull requests and the public-repository setting. crsp runs one test job and shows it live. About 15 clicks and 8 to 10 minutes, most of it the VM's WSL install and restart.

## 2. Findings, ranked by how much they block the 10-minute goal

| ID | Screen | Problem | Fix proposal |
|---|---|---|---|
| F1 | Whole prototype | No fresh-install moment: "Pick a moment" has 17 entries and none is first run. `/setup` redirects. Connect GitHub and the first-run checklist (`Setup.tsx` Checklist) cannot be walked by clicks, which breaks "one demo world reachable by clicks" for the most important journey. | Add a moment **First run** (`preset=firstrun`): the setup answer has no App and no machines, and the repositories are off. The Setup checklist drives the journey and each step changes the demo world as it is done. |
| F2 | Setup > first run | The controller's own PC is not in the pool by itself; it takes 5 clicks inside Add a machine. | In first run, one consent line: "Use this PC for CI too" (on). It joins while GitHub connects. Add a machine keeps "This PC" only while the PC is not in the pool. |
| F3 | Add a machine > This PC > Done | **Bug:** shows another machine's data (Linux server, EPYC, 128 GB). It also shows a "measured, 7 days" budget for a machine that has just joined. | The demo's This PC join returns the controller PC (Windows 11, the persona's mini-PC). A new machine shows the slider share (D768) with "estimate until 24 h of use". |
| F4 | Add a machine (Proxmox LXC, Proxmox VM) | Proxmox is invisible. Docker in an LXC needs `nesting=1,keyctl=1`. WSL 2 in a VM, and the planned Windows VM per job, need nested virtualization (`cpu: host`). The persona finds out only when Get ready or a job fails. | The scan marks a host as "Proxmox VE" (port 8006) and guests as "Proxmox container" or "Proxmox VM" (MAC prefix `BC:24:11`). Get ready checks for nesting and for virtualization inside the VM. When one is missing it shows the exact Proxmox setting in one line, with a "Check again" button. See owner question Q4 for whether crsp should go further. |
| F5 | Add a machine, all paths | 8 steps (Where, Scanning, Sign in or Open, Review, Joining, Get ready, Check, Done), and the step row changes length after a pick (8 to 4 for This PC). "Allow scanning" is one more click every time. | Merge Where into Scanning: local first, with "AWS machine" as one row. Ask the scan consent once in first run. Review becomes read-only facts plus "What crsp does with admin rights" (D776, D777), shown inside the Sign in or Open step. Target for an SSH machine: Pick, sign in, Connect, then it runs to Done by itself. |
| F6 | Add a machine > Review | Still asks "Run Linux jobs in fresh containers?", "Persistent runners (about)" and "Largest job". On the Mac the default Largest job is invalid ("above the whole CI budget"). | D776 and D777: crsp decides and places. Show "Runs: Windows jobs; Linux jobs in fresh containers (WSL 2)" as a fact. Remove the three inputs. |
| F7 | Add a machine (Mac) | A fresh Mac has Remote Login off, so it never shows "SSH is open", and nothing tells the persona why. | A scanned Mac with no SSH says: "Turn on Remote Login: System Settings > General > Sharing > Remote Login. Then press Rescan. Or open a link on it." |
| F8 | Turn on > Done, repository page | The first job is not seen in crsp. "Push a commit or re-run a job" sends the persona to GitHub, and "Open the pool queue" points to a Queue tab that does not exist. | Done offers **Run a test job now**: crsp re-runs the latest workflow run of each repository it turned on (or its own check workflow) and shows the job live on Done. Fix the link to the real page, Pool > Repositories filtered to these repositories. Owner question Q3 (it writes to the repository's Actions). |
| F9 | Turn on > Review/Done and repository page | Two stories: Done says "Your code and workflows are not touched … 8 jobs run on the pool now", while the repository page keeps a "Switch to crsp runners" pull-request step. moobable reads "Done. crsp runs this repository's Linux jobs. Nothing is left to do", yet the Issues tab and the overview's Warnings both say "moobable: CRSP_RUNS_ON_WINDOWS is missing" and "a runs-on line has no runner". | D782: the pull request is part of Turn on. Review lists it; Done says "Pull request opened: merge it on GitHub" with its state from the webhook. The repository's sentence comes from one source that includes every open issue of that repository, so it can never say "Nothing is left to do" beside an open issue. |
| F10 | Turn on (public repositories) | Public repositories turn on with no word about pull requests from forks, and no organization runner-group setting for public repositories (D784 says crsp changes it and asks once). The Policy tab still has "Run jobs from public forks", off. | One line on Review for any public repository: what happens to fork pull requests (owner question Q1), and "crsp lets its runner group serve public repositories" as an item on the review. |
| F11 | Pool > Pool, Where jobs run, GitHub-hosted, Images | Still show the settings the audit removed: Job timeout, Queue order, clean-up after N jobs or days, the minutes before jobs leave, the up and down arrows, GitHub-hosted on with $15.30 of $20, the editable pool name. Images has 8 sub-tabs (Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings), and its header "4 of 4 images up to date" disagrees with the 8-row table, which has one "newer one found". | Apply D772-D775 and D785-D791 (see change list B). |
| F12 | Repository page > Policy | Labels, Runner groups, Maximum parallel jobs, Priority, "A database for each job" and "Keep caches between jobs" are all still fields on the LOOK411 build. | D779, D780, D781: remove the first two; the next two become row-menu overrides; the last two are automatic. |
| F13 | Turn on > Review | Jargon: "Fresh container per job on GameRoomPC (4 medium), up to 6 at once". Also, GameRoomPC is the machine marked "needs a look" (memory 94%), yet it is the one chosen. | "Linux, 4 jobs: a fresh container each, on GameRoomPC". Pick a healthy machine, or say "GameRoomPC is busy; jobs wait for it or go to Linux server". |
| F14 | Mobile apps (e) | No iOS concept: no Xcode version, no signing (certificates, provisioning profiles, keychain inside the Tart VM). No Android concept: no SDK layer from `build.gradle`, and the emulator needs KVM, which a Proxmox LXC lacks by default. | Image detection adds "Xcode 16" (from the project) and "Android SDK" (from `build.gradle`) layers. The emulator needs `/dev/kvm`: Get ready checks for it and routes emulator jobs to a machine that has it. Signing: see owner question Q2. |
| F15 | Installers (c) | Windows signing jobs ask for a `signing` label that no runner has (in the demo, padevia's "Sign installer"). There is no way to say "this machine holds the code-signing certificate". | Covered by Q2. If the owner keeps signing on a machine: a "Holds the signing certificate" fact on the machine page, and crsp adds the label itself. |
| F16 | Vercel (b) | Nothing to fix in crsp: deploy steps use GitHub secrets, which still work on crsp runners. But the persona worries, because nothing says so. | One line on Turn on > Review: "Secrets stay in GitHub. Jobs get them as they do today." |
| F17 | 393 px, every page | The sticky action bar plus the keyboard-hint bar ("/ search, Enter open, ? keys, j/k Move") take about 200 of 850 px. Key hints are useless on a touch screen. In the header, the "live 07:54" clock overlaps the CRSP logo. | Hide the key-hint bar on narrow or touch screens. Put the live clock on its own line, or drop the time at narrow widths. |
| F18 | Setup > Repositories | "Give crsp access to more repositories" opens GitHub (a needed trip, accepted). The App install list is the only place repositories come from, but first run does not say so. | Connect GitHub ends with "Pick the repositories crsp may see (all is fine)" as part of GitHub's own App install page, so the trip is one, not two. |
| F19 | Setup > Pool | "Pool" is both a top-level tab and a sub-tab of Setup, and the Setup landing is the repository list. The persona clicked "2 Pool" looking for setup and found run dashboards. | Out of scope for this round. Noted for the layout owner: Setup's first sub-tab could be the first-run checklist until it is done. |

## 3. Change list for builders (3 Sonnet agents, disjoint files)

Prototype root: `rev1204/apps/ci-run-prototype/src/themes-css` (below: `snap/` = `snap/console/screens`, `demo/` = `demo`). Do not touch the machine page (`snap/crsp/setup/machines/Machine*.tsx`, LOOK413) or the Motion setting (LOOK415). Every new word goes into `next-version/content.md`. Use only shared parts: `Wizard` (the shared stepper), `Message`, `Table`, `ActionBar`, `Button`, `CheckRow`, `RadioGroup`, `Facts`, `StatusLine`.

### Agent A: Add a machine (files: `snap/machines/AddMachine.tsx`, `JoinSteps.tsx`, `joinWords.ts`, `scanWords.ts`, `scanApi.ts`, `addApi.ts`; `demo/proto/scan.ts`, `added.ts`, `join.ts`, `backends.ts`)

1. **Where merged into Scanning** (F5). The first screen is the scan list with "This PC" (only while not in the pool) and "AWS machine" as rows. The wizard's steps for a local machine: Find, Sign in or Open, Joining, Get ready, Check, Done. The step row never changes length after a pick. Verify: Setup > Machines > Add a machine shows the found machines at once, with no Where step and no Next before Pick.
2. **Scan consent once** (F5). If the scan was allowed in first run, there is no "Allow scanning" here. Otherwise keep the current box. Verify: in the First run moment, after the consent, Add a machine scans with no click.
3. **Review becomes facts** (F6, D776, D777). Remove the containers question, "Persistent runners (about)", "Largest job" and "None for now". Show "Runs" as a fact (for example "Windows jobs; Linux jobs in fresh containers (WSL 2)", or "macOS jobs in Tart VMs, 2 at a time") plus the existing "What crsp does with admin rights" list. Fold Review into the Sign in or Open step: the start button sits under the admin-rights list. Verify: OFFICE-PC and Studio MacBook go from Pick to Joining with no radio and no number field.
4. **Proxmox in the scan** (F4). The demo adds three found rows: `pve` (Proxmox VE host, "Proxmox host: crsp runs in its containers or VMs, not on the host"; Pick is disabled with that reason), `docker-lxc` (Linux amd64, "Proxmox container", SSH is open) and `win-vm` (Windows amd64, "Proxmox VM", no remote sign-in). Verify: the scan shows the three rows with those words.
5. **Proxmox checks in Get ready** (F4). For a Proxmox container: the item "Docker can run in this container", which fails with "Turn on Nesting and keyctl for this container in Proxmox (Options > Features), then press Check again." For a Proxmox VM: "Windows can run virtual machines here", which fails with "Set the VM's processor type to host in Proxmox (Hardware > Processors), restart the VM, then press Check again." Use the existing Get ready item table and its Try again button. Verify: picking `docker-lxc` reaches Get ready, shows the item failed once, then Check again turns it Ready.
6. **Mac without SSH** (F7). A found Mac with `join: 'none'` shows the line "Turn on Remote Login: System Settings > General > Sharing > Remote Login. Then press Rescan." The link path stays as the second way. Verify: the demo adds a "Mac mini (new)" row with no SSH, showing that line.
7. **This PC data** (F3). The This PC join returns the controller's PC: "Mini-PC (this PC)", Windows 11 x64, its CPU and memory. Done shows the D768 share line, "Estimate until 24 h of use". "Basis: measured" appears only after measuring. Verify: Add this PC, then Done shows Windows, not "Linux server".
8. **SSH user hint** (F4). The User field's help gains "On a Proxmox container this is usually root." Verify by reading the Sign in step for `docker-lxc`.
9. **Restart in Get ready** keeps "Restart now" and "Later" (consent is required, since a person may be signed in). No change, but the Done step after a restart goes on by itself. Verify: OFFICE-PC, Restart now, then Check, then Done with no further click.

### Agent B: First run, shell and pool configuration (files: `src/sim.tsx` PRESETS, `themes-css/ThemesPage.tsx`; `snap/setup/Setup.tsx`, `PoolName.tsx`, `GithubPage.tsx`; `snap/shell/Shell.tsx` and the header and key-bar parts; `demo/fixtures.ts` (the `/api/v1/setup` handler only), `demo/proto/world.ts`, `places.ts`, `aws.ts`; `snap/crsp/setup/configuration/*`)

1. **First run moment** (F1). Add the PRESET `firstrun` with the label "First run". It sets `has_app=false` and no machines, and every repository off. The Setup checklist (`Setup.tsx` Checklist) shows: Connect GitHub, Add machines, Turn on repositories, See the first job. Each step done flips the demo state. Verify: Moment > First run, then the page is the checklist, and every step is reachable by clicks to the end, ending on a full pool.
2. **First-run consents** (F2, F5). Under Connect GitHub, one box with two switches, both on: "Use this PC for CI too" and "Look for other computers on my network". The PC joins in the background while the GitHub trip happens. Words: "crsp uses part of this PC for CI. You can change the share on its page." Verify: after Connect GitHub, Add machines already lists "Mini-PC (this PC): joined".
3. **No Name the pool step** (D791). Remove the `name` step from the checklist; the name defaults to crsp-home, with Rename in the pool menu. Verify: the checklist has 4 steps.
4. **App install in one trip** (F18). The Connect GitHub done line says "Pick the repositories crsp may see on GitHub's page. All is fine; you turn each one on here." Verify by reading.
5. **Pool tab** (D772-D775, D790, D791). Remove Job timeout, Queue order and the clean-up fields. Pool name is read-only with Rename in a row menu. The "Public repositories" switch stays. Verify: Setup > Pool > Pool shows the name, the Public switch and nothing else to fill in.
6. **Where jobs run** (D773, D774, D788). Remove "When jobs leave your machines" and its minutes. Order is cheapest first by itself, so remove the arrows. GitHub-hosted is **Off** by default, with "Turn on" and the money limit. Verify: the Places table has no arrows and GitHub-hosted reads Off, $0.
7. **GitHub-hosted tab** (D789, D790). Keep the per-system ticks. Prices come from GitHub's published prices (remove "Savings rates"). Verify by reading.
8. **Images** (D785). One page: a table of images plus one line, "crsp keeps images and caches in X GB of the controller's disk and removes the least used first". Clean up and Wipe go in the row menus. Remove the sub-tabs Builds, Profiles, Caches, Mirror, Retention, Scans and Settings (their facts become row details). The header count matches the table. Verify: Setup > Pool > Images has no sub-tab row.
9. **393 px shell** (F17). Hide the key-hint bar below 600 px or on touch. Move the live clock under the logo at narrow widths. Verify: screenshots at 393 px of the home page and of Add a machine show no key bar and no overlap.

### Agent C: Repositories, Turn on, first job (files: `snap/crsp/setup/repositories/RepositoriesPage.tsx`, `RepoOperationWizard.tsx`, `operation.ts`, `words.ts`, `repoSteps.ts`, `repoWords.ts`, `RepositoryTabs.tsx` (LOOK411 is committed, so free now); `snap/repositories/TurnOnPool.tsx`, `plans.ts`, `fallback.ts`; `demo/proto/repos.ts`, `runnerModel.ts` (repository needs only), `flow.ts`)

1. **One story for runs-on** (F9, D782). Review lists, per repository: the variables set, and "Pull request: changes N runs-on lines to crsp's labels" where it applies. Done shows each pull request with its state ("Opened: merge it on GitHub", or "Merged"), read from the webhook. Drop "Your code and workflows are not touched". Verify: turn on aboutme; Done names its pull request; the repository page's Setup steps show the same.
2. **One source for the repository sentence** (F9). `overviewOf` counts the repository's open issues (the same list as Setup > Repositories > Issues and Doctor). moobable then reads "1 thing needs you: CRSP_RUNS_ON_WINDOWS is missing", with a Fix button. Verify: open moobable; its overview and the Issues tab agree.
3. **Run a test job now** (F8). Done gains the primary button "Run a test job now" (with the owner's answer to Q3). It re-runs the latest workflow run of each repository turned on, then shows each job live (queued, then running on <machine>, then passed) in a `Table` on Done. Fix "Open the pool queue" to open Pool > Repositories filtered to these repositories. Verify: Turn on 2, then Run a test job now; both jobs reach "running on" within the demo clock.
4. **Public repositories on Review** (F10, D784). For a public repository, Review adds "crsp lets its runner group serve public repositories (organization setting)" as a change. The fork line follows Q1. Verify: tick aboutme; Review shows both lines.
5. **Policy tab** (F12, D779-D781). Remove Labels and Runner groups. Maximum parallel jobs and Priority move to the row menu as "Override parallel jobs" and "Override priority". Remove the database and caches switches and show them as facts ("A database for each job: when the workflow asks for one"). Forks follow Q1. Verify: the Policy tab has no text field.
6. **Words on Review** (F13). "Linux, 4 jobs: a fresh container each, on GameRoomPC". No "(4 medium)" and no "up to 6 at once". If the chosen machine needs a look, add one line saying so. Verify by reading Review for aboutme.
7. **Secrets line** (F16). Review's footer: "Secrets stay in GitHub. Jobs get them as they do today." Verify by reading.
8. **Persona repositories in the demo** (F14, F15). Add five repositories off the pool to the First run world, matching the persona: `linux-ci`, `web-vercel`, `desktop-installers` (Windows, macOS and Linux matrix, with a signing job), `build-server`, `mobile-apps` (iOS on macOS, Android on Linux). Their needs show the Xcode and Android SDK layers. The Android emulator job says "needs a machine with KVM" when only the LXC is there. Verify: First run, then Turn on all 5; the review shows each system's row.

## 4. Missing features: prototype fake vs real backend need

| Feature | Prototype (fake) | Real backend need |
|---|---|---|
| First run moment (F1) | New PRESET and demo state | None; the controller has the setup API |
| This PC joins at first run (F2) | Demo join | Small: the controller starts its local agent join on consent |
| Scan consent asked once (F5) | Demo flag | Small: the existing scan setting set from first run |
| Proxmox detection in the scan (F4) | Fake rows | New: port 8006 probe for the host; MAC prefix `BC:24:11` and systemd-detect-virt (`lxc`/`kvm`) after join |
| Proxmox checks in Get ready (F4) | Fake items | New: the agent checks Docker in an LXC (nesting/keyctl) and virtualization inside the VM (`vmx`/`svm` flags, Hyper-V capable) |
| Proxmox API: crsp creates the LXC or VM (Q4) | Not built | New and large: Proxmox API token, templates, network |
| Mac Remote Login hint (F7) | Words | Small: the scan already knows SSH is closed |
| Run a test job now (F8) | Fake live jobs | Small: GitHub `POST /actions/runs/{id}/rerun` or `workflow_dispatch`; the App needs Actions write |
| Pull-request state on Done (F9) | Fake | Small: `pull_request` webhook already received |
| One repository sentence including issues (F9) | UI | None: the issues list exists |
| Runner group allows public repositories (F10, D784) | Fake | Small: `PATCH /orgs/{org}/actions/runner-groups/{id}` with organization admin permission |
| Fork policy for public repositories (Q1) | Fake | Small: routing picks GitHub-hosted for fork pull requests (free on public repositories) |
| Xcode and Android SDK layers (F14) | Fake layers | New: stackscan rules for `*.xcodeproj`/`Package.swift` and `build.gradle`; KVM capability on machines |
| Signing (Q2) | Words | Depends on Q2: (a) none, since GitHub secrets already work; (b) new machine capability and label |
| Share slider and measured budget words (F3, D768) | UI | Measuring (D787, OPS66) |

## 5. Console migration log

| Change | Decision or finding | Console area | Backend need | Suggested order |
|---|---|---|---|---|
| First-run checklist of 4 steps, no Name the pool | F1, D791 | Setup (first run) | none | 1 |
| First-run consents: use this PC, scan the network | F2, F5 | Setup (first run) | small | 2 |
| Add a machine: Find, Sign in or Open, Joining, Get ready, Check, Done; Review as facts | F5, F6, D776, D777 | Machines > Add | none (UI) | 3 |
| This PC joins with its own facts; budget says estimate until measured | F3, D768, D787 | Machines > Add, Done | small | 4 |
| Mac Remote Login hint | F7 | Machines > Add | small | 5 |
| Turn on: one review with variables, pull requests, public-repository setting, secrets line | F9, F10, F16, D782, D784 | Repositories > Turn on | small | 6 |
| Repository sentence from one source including issues | F9 | Repository page | none | 7 |
| Run a test job now on Done; fix the queue link | F8 | Repositories > Turn on > Done | small | 8 |
| Fork pull requests of public repositories | F10, Q1 | Routing, Repository Policy | small | 9 |
| Policy: remove labels and groups; overrides in row menu; db and caches automatic | F12, D779-D781 | Repository page > Policy | new (db and caches automatic) | 10 |
| Pool tab: remove timeout, queue order, clean-up; name read-only | F11, D772-D775, D790, D791 | Setup > Pool | small | 11 |
| Where jobs run: crsp timing, cheapest first, GitHub-hosted off by default, published prices | F11, D773, D774, D788, D790 | Setup > Pool > Where | small | 12 |
| Images: one page, one automatic share | F11, D785 | Setup > Pool > Images | small | 13 |
| Proxmox detection and Get ready checks | F4 | Machines > Add, agent | new | 14 |
| Xcode and Android SDK layers; KVM capability | F14 | Images, routing, agent | new | 15 |
| 393 px: no key bar on touch; clock placement | F17 | Shell | none | 16 |
| Signing on machines (if Q2 is b) | F15, Q2 | Machine page, routing | new | 17 |
| Proxmox API creates guests (if Q4 is b) | Q4 | Machines > Add | new, large | 18 |

## 6. Owner questions

Only money, security or trust, or a real either/or.

**Q1. Pull requests from forks on public repositories (security).** Anyone on GitHub can open a pull request on a public repository, and its jobs would run on your machines.
- (a) Fork pull requests run on GitHub-hosted runners, which are free for public repositories; your machines run only pushes and pull requests from your own branches. (recommended)
- (b) Fork pull requests run on your machines in fresh containers or VMs, after you approve each first-time contributor on GitHub.
- (c) Fork pull requests do not run at all.

**Q2. Code-signing for installers and iOS apps (security).** Windows installers and iOS apps need signing certificates.
- (a) Certificates stay in GitHub secrets; each job gets them in its fresh container or VM, as on GitHub-hosted runners, and crsp keeps nothing. (recommended)
- (b) You install the certificate on one machine; crsp marks that machine "holds the signing certificate" and sends signing jobs only there.

**Q3. Running a test job after Turn on (trust: crsp acts on your repositories).**
- (a) Done offers "Run a test job now", which re-runs the latest workflow run of each repository once, when you press it. (recommended)
- (b) crsp runs it by itself right after Turn on.
- (c) No test run; you push a commit.

**Q4. Proxmox (scope: a real either/or).**
- (a) crsp finds Proxmox containers and VMs you made, and tells you the one Proxmox setting each needs (nesting, processor type host). (recommended for now)
- (b) crsp also connects to Proxmox with an API token and creates the container or VM for you. This is large new work and needs a token with rights on your Proxmox host.

**Q5. This PC at first run (trust).**
- (a) First run asks once with a switch that is on by default, "Use this PC for CI too", and it joins at the recommended share. (recommended)
- (b) This PC joins only if you add it in Add a machine.

---

# Round 2 (17 Dec)

Status: round 2 DONE, 17 Dec (reading only, no code changed, nothing committed). Build tested: rev1204 working tree after `dd31ec023` (LOOK417), `dd93dec7d` (LOOK418) and `36f368664` (LOOK416). LOOK419 (Runners tab cleanup) had not landed a commit when the walk ran. Scripts: `scratchpad/look414/r2/a1.mjs` to `a5.mjs` (helpers `lib.mjs`, `r2/lib2.mjs`), outputs `r2/a*.out`, screenshots `look414/shots/r2/`. One headless browser at a time; CPU was measured before each run (it swung between 0 and 93% from other work, so two runs started above 60%: noted, not repeated).

**Headline.** Big step forward inside crsp: **about 63 clicks and 24 to 32 minutes before, about 26 clicks and 17 to 21 minutes now** (about 6 to 7 minutes in crsp, 11 to 14 outside it). Every machine now joins in 2 to 4 clicks, This PC joins by itself, Proxmox and the Mac are explained, and Turn on tells one story. The 10-minute goal is still missed, for three reasons: the first-run checklist closes Add machines after the **first** machine, so the persona leaves first run to add the other two; the Turn on plan ignores the machines the persona just added (all Linux on This PC, macOS "no machine runs macOS" with a Mac in the pool); and five pull requests must be merged on GitHub one by one.

## R2.1 Minutes and clicks, before -> after

Clicks are presses inside crsp (typing a field counts 1). "Outside" is time on Proxmox, the VM console, the Mac and GitHub, estimated.

| # | Step | Clicks R1 -> R2 | Time R1 -> R2 | R2 note |
|---|---|---|---|---|
| 0 | Open crsp after install | 0 -> 0 | 10 s -> 10 s | First run moment exists (`?preset=firstrun`): a 4-step checklist with two consents, both on. |
| 1 | Connect GitHub | about 6 (not walkable) -> **2** (Next, Create the App) | 2.5 min -> 2 min (about 1.5 min on GitHub's pages, est.) | The GitHub trip is simulated: Create the App lands on Done at once. No Name the pool step. |
| 2 | This PC | 8 -> **0** | 1 min -> 0 | Joins under Connect GitHub; "This PC, Mini-PC (this PC), is in the pool". |
| 3 | Proxmox Docker LXC | 12 -> **4** (Pick, password, Connect and install, Check again) | 2.5 + 5-10 min -> 1.5 + 1-2 min | Get ready names "Options > Features, Nesting and keyctl". User is pre-filled `root`. Scan consent from first run is honoured (no Allow scanning). |
| 4 | Proxmox Windows VM | 12 -> **4** in first run, **8** after it (+ Setup, Machines, Add a machine, then Pick, Make the link, Check again, Restart now) | 2 + 6-8 min -> 1.5 + 5-6 min | Processor type host named in Get ready; restart consent kept; Done by itself after the restart. |
| 5 | Mac mini (Remote Login off) | 13 -> **3** (Add another machine, Pick, Make the link) + 1 wasted (Rescan) | 2.5 + 1-2 min -> 1 + 2 min | The row says "Turn on Remote Login … then press Rescan", but Rescan does not change the row (N7). The link path works. |
| 6 | Turn on 5 repositories | 7 -> **7** (5 ticks, Next, Turn on) | 40 s + 5 min on GitHub -> 2 min (a long Review) + 3-4 min on GitHub | 16 repositories in the list (11 are the demo's, N4), so Select all is not usable. Five pull requests to merge one by one. |
| 7 | First job | 2 (dead end) -> **0 in first run** (not offered), **1** from the repository list | 2-3 min -> 30 s | "Run a test job now" works from Setup > Repositories > Turn on, but the first-run checklist hides Turn on's Done step (N2). |
| | **Total** | **about 63 -> about 26** | **24-32 -> 17-21 min** (crsp about 6-7; outside 11-14) | Goal: 10 min |

## R2.2 Verdict

**Not yet under 10 minutes: about 17 to 21 minutes.** Inside crsp it is now close to target (about 6 to 7 minutes). What is left:

1. Fixable in crsp, about 4 to 5 minutes: N1 (the persona leaves first run after one machine: about 4 extra clicks and the context switch), N3 (the plan ignores the new machines, so the macOS jobs stay on GitHub and the persona goes back to fix it), N2 (no test job in first run), N5 (a Review with four questions and seven "needs" rows to read).
2. Outside crsp, about 3 minutes saveable: five pull-request merges on GitHub (owner question Q2).
3. Floor that crsp cannot remove: the VM console (open link, run installer, approve), the Mac installer, the two Proxmox settings and the WSL restart. About 6 to 8 minutes, partly in parallel with the other machines.

With round 3 built and Q2 answered (b), the estimate is **9 to 12 minutes**: under 10 when the persona joins the VM and the Mac in parallel (start the VM's link, then the Mac's, while WSL restarts).

## R2.3 Round 1 findings, status

| ID | Status | Evidence (R2) |
|---|---|---|
| F1 No first-run moment | **Fixed** | `?preset=firstrun` opens the 4-step checklist; "First run" is 2nd in Pick a moment. Gap: after first run the world turns into the full demo pool (N4). |
| F2 This PC not joined by itself | **Fixed** | Consent "Use this PC for CI too" (on); This PC is in the pool after Connect GitHub. |
| F3 This PC Done shows another machine | **Fixed** | LOOK417 walk: Done shows Mini-PC (this PC), Windows; "An estimate until 24 hours of use". |
| F4 Proxmox invisible | **Fixed** | Rows pve (Not on the host), docker-lxc (Proxmox container), win-vm (Proxmox VM); Get ready names Nesting and keyctl, and processor type host, with Check again. User help says "usually root". |
| F5 8 steps, Where, Allow scanning each time | **Fixed** | 6 fixed steps (Find, Sign in or Open, Joining, Get ready, Check, Done); scan consent asked once and honoured. Gap: an empty row with a Pick button heads the Find table while the scan has not started (N9). |
| F6 Review asks containers, runners, Largest job | **Fixed** | Review is gone; "Runs" is a fact under the sign-in fields; no Medium warning on the Mac. |
| F7 Mac without Remote Login | **Partly fixed** | The row says how to turn on Remote Login. Rescan never turns the row into "SSH is open" (N7), so the advice cannot be followed in the prototype. |
| F8 First job not seen | **Partly fixed** | "Run a test job now" on Turn on's Done shows the job Passed with its machine and "Open in Pool". Not reachable in first run (N2). The job ran "On Linux server", a machine the persona never added (N3, N4). |
| F9 Two stories for runs-on; moobable sentence | **Partly fixed** | Review and Done list each pull request with its state; moobable counts its issue (LOOK418 walk). Still two claims side by side on Done: "4 jobs run on the pool now. 1 pull request is open: merge it on GitHub" (N6). |
| F10 Public repositories | **Fixed** | Review: "crsp changes one organization setting…; pull requests from forks run on GitHub-hosted runners" (D785, D798). Words: "This repository is public" does not name which one (N8). |
| F11 Pool settings the audit removed | **Fixed** | LOOK416 walk: Pool has the name read-only with Rename, the Public switch, nothing to fill in; Where jobs run has no minutes and no arrows; GitHub-hosted off; Images without sub-tabs. |
| F12 Policy fields | **Fixed** | LOOK418 walk: no Labels, no Runner groups, no text field; Override row menus. |
| F13 Jargon "(4 medium), up to 6 at once" | **Fixed** | "A fresh container for each job, on Mini-PC (this PC)". New jargon: "New persistent runner …, largest job up to 4 CPUs, 8 GB" (N5). |
| F14 Mobile apps (Xcode, Android SDK, KVM) | **Fixed** | Review names Xcode 16, the Android SDK 35 layer, KVM for the emulator, the temporary keychain. |
| F15 Signing label | **Fixed** | D799/D803: certificates from GitHub secrets, delivered to each fresh job; no `signing` label left in the demo. Contradiction: the Windows signing line says "a fresh Windows VM" while the plan gives desktop-installers a persistent Windows runner (N5). |
| F16 Vercel worry | **Fixed** | "Vercel deploys this repository from its own GitHub integration. No workflow of it deploys." Secrets line per repository. |
| F17 393 px key bar and clock | see R2.5 | |
| F18 One GitHub trip for repositories | **Fixed (words)** | "Pick the repositories crsp may see on GitHub's page. All is fine; you turn each one on here." |
| F19 Pool vs Setup naming | **Open** (out of scope) | New instance: first run says "add more machines later, in Setup, Pool", but machines live in Setup > Machines (N1). |

## R2.4 New findings, ranked by how much they cost the 10-minute goal

| ID | Kind | Screen | Problem | Fix proposal |
|---|---|---|---|---|
| N1 | Not working | First run > Add machines | The step closes after the **first** machine that joins: `firstrun.ts` sets `first_machine` done when any machine is added, so "That is all my computers" is never reached once a machine joins. The lead says "Pick the other computers" (plural); the done line says "You can add more machines later, in Setup, Pool" (machines are under Setup > Machines). The persona leaves first run, then goes Setup > Machines > Add a machine for the VM and the Mac (+4 clicks, a context switch). The comment in `Setup.tsx` ("CRSP497 D: more machines are added on the machines screen, never between the first-run steps") is the old rule; see Q1. | `first_machine` done only by "That is all my computers". After each Done the step shows the joined machines in a `Table` (name, system, state), "Add another machine" and "That is all my computers". Words: "Setup, Machines". |
| N2 | Not working | First run > Turn on repositories | The checklist reloads on Turn on's apply and replaces its Done step with "All 4 steps are done. Your pool is ready. The pool is on for a repository." The persona never sees the pull requests, their states or "Run a test job now". Also "a repository" for 5. | Keep Turn on's Done (pull requests, Run a test job now, the live job) inside the fourth step; mark the step done when the person leaves Done. A fifth line in the journey ("See the first job") or the test job as the last part of step 4. Plural words. |
| N3 | Not working | Turn on > Review and the test job | The plan ignores the machines the persona added: every Linux job goes to Mini-PC (this PC) although docker-lxc just joined for Linux; with Mac mini (new) in the pool Review still says "No machine runs macOS. Recommended: GitHub-hosted"; the test job ran "On Linux server", a machine not in the persona's pool. The plan is a fixed fixture (`rp-look368-1`). | The demo plan places by the machines in the pool (`runnerModel.ts`): Linux to docker-lxc (and This PC through WSL 2), Windows to win-vm or This PC, macOS to the Mac. The test job runs on the machine the plan names. |
| N4 | Cognitive overload | After first run | "Open the overview" lands in the full demo pool: 7 machines (GameRoomPC "needs a look", Linux server, Mac mini, Raspberry Pi 5, Windows build box), 16 repositories with 14 using the pool, 5 runs active. The scan lists "Mac mini — Already in the pool". The Turn on list holds 16 repositories, 11 of them not the persona's, so Select all is wrong for the persona. The persona cannot tell what they did. | The First run moment is its own world: it holds only This PC, what the person adds and the persona's five repositories. Everything else stays in the other moments. See Q3 (it bends "one demo world"). |
| N5 | Cognitive overload | Turn on > Review (5 repositories) | Seven blocks and about 60 lines: Where the jobs run (9 rows), Pull requests (5, each prefixed "Pull requests"), Public repositories, What these jobs need (count says 3, 7 rows), Secrets (the same long sentence 3 times), Your answers (4 questions, each with GitHub-hosted / Wait / Add a machine). The answers recommend "GitHub-hosted, as today" while D788 makes GitHub-hosted off by default (the two mean different things, and nothing says so). The button reads "Turn on 5 repositories and add 1 persistent runner", though D781 says crsp places and sizes runners. desktop-installers' Windows jobs get a "New persistent runner …, largest job up to 4 CPUs, 8 GB" while its signing line says "a fresh Windows VM". | No "Your answers": jobs the pool cannot run yet keep their runs-on ("stay on GitHub, as today") as a row state with "Add a Mac" / "Add a bigger machine" links. One secrets sentence with the names per repository. Pull requests as one `Table` (repository, lines changed). "Needs" count = rows. The button reads "Turn on 5 repositories". Windows runner words match the signing story. |
| N6 | Words / trust | Turn on > Done | "The pool is on for 1 repository. 4 jobs run on the pool now. 1 pull request is open: merge it on GitHub." Which jobs run before the merge, and which after? "Run a small test job … Nothing else is needed" sits under the open pull request. | Split: "Now on the pool: N jobs (their runs-on already reads crsp's variable). After you merge the pull request: M more." See Q2 for the merge itself. |
| N7 | Not working | Add a machine > Find (Mac with Remote Login off) | Rescan never turns "Mac mini (new)" into "SSH is open", so the advice on the row is a dead end in the demo; the persona falls back to the link (works). | The demo flips the row to SSH after a Rescan (`scan.ts`), so both ways can be walked. |
| N8 | Words | Turn on > Review | "Public repositories 1: This repository is public." with 5 selected: which one? "What these jobs need" rows repeat the repository name on each row and show a bare ⓘ. On Done, the "Where the jobs run" and "Pull requests" titles show twice (section title and table caption). Done has both "Back" and "Back to the repositories". | Name it: "linux-ci is public." Group needs by repository. One title per block. One back button. |
| N9 | Not working | Add a machine > Find | Before the scan list fills, the table's first row is empty with a live "Pick" button. Two icon buttons have no name (after "Show the output", and next to Check again) and the scan row's range field has no label. | Hide the empty row; give the icon buttons and the field names. |
| N10 | Words | Add a machine > Done (win-vm) | "Set up by crsp: A Proxmox VM needs the processor type host for WSL 2 and for Windows VM jobs and WSL 2 and Docker Engine 27.x, installed by crsp" (a check's help line glued to the installed list). | "Set up by crsp: WSL 2, Docker Engine 27.x". The processor-type check shows as "Checked: processor type host". |
| N11 | Words | First run | "Before you connect" shows a bare "2" badge. The checklist "Step 1 of 4 … Next: This PC" though This PC needs no action. The VM restart says "Anna is signed in on it", a name from the demo's other world. | Drop the count badge on a consent box. Journey line counts the steps that need the person (3). Demo VM user is the persona. |
| N12 | Missing feature | Add a machine (LXC, real world) | Many Proxmox LXC templates (Debian, Ubuntu) refuse root password sign-in over SSH (`PermitRootLogin prohibit-password`). The User is pre-filled root and the default is "User and password". | When the SSH sign-in is refused for root on a Proxmox container: "Root sign-in with a password is off in this container. Use a key file, or open a link on it" with the two buttons. |
| N13 | Consistency | Setup > Machines | Mini-PC (this PC) shows System "Windows" and "Windows: no persistent runner yet" right after Turn on added one; Done said it runs "Linux jobs in fresh containers (WSL 2)". GameRoomPC shows "Windows, Linux containers". | One System words source for machines with WSL 2: "Windows, Linux containers". The runner Turn on added shows (or the plan says when it is made). |

## R2.5 393 px pass

The whole journey ran at 393 px by clicks (`r2/a4-393.out`): 26 clicks, the same as at 1300, and the pool ended with This PC, docker-lxc, win-vm and Mac mini (new), plus the demo's own machines (N4).

- **F17 fixed**: no key-hint bar; no horizontal overflow on the first-run page; the live mark no longer covers the logo.
- **N14 (usability, 393 only)**: in the wizards (Connect GitHub, Add a machine) the action bar draws **above** the step content: Next and Back come first, then the form or the scan list, so the person meets "Next" before what it applies to. The step row (Find ... Done) does not show at all. Shots: `shots/r2/w393-a-firstrun.png`, `w393-b-find.png`. Fix: at narrow widths the shared `Wizard` keeps the order step row, content, action bar (sticky at the bottom), in the shared part, not per page.
- **N15 (words, 393)**: the prototype's own control panel (Moment, Layout, Colour scheme, CRT) takes the first 420 px of the phone screen. Prototype-only, no port impact; fold it behind one "Prototype" button at narrow widths.

Builder A takes N14 only if `Wizard` is not in another builder's files: it is a shared UI part (`snap/ui/components/Wizard*`), so it goes to **Builder B** with a `next-version` CHANGES entry.

## R2.6 Builder split for round 3 (3 Sonnet agents, disjoint files)

Prototype root: `rev1204/apps/ci-run-prototype/src/themes-css` (`snap/` = `snap/console/screens`). Shared parts only (`Wizard`, `Table`, `Message`, `ActionBar`, `Button`, `Facts`, `StatusLine`); new words in `next-version/content.md`. Each builder updates its own walk (`look416/417/418-walk.mjs`) where a decision changed what it asserts (for example LOOK416 asserts "ends on a full pool, 5 or more machines").

**Builder A: first run (N1, N2, N4, N11).** Files: `snap/setup/Setup.tsx`, `snap/setup/FirstRunConsents.tsx`, `snap/setup/firstRunWords.ts`, `demo/proto/firstrun.ts`, `demo/proto/world.ts`, `demo/fixtures.ts` (setup handler only), `look416-walk.mjs`.
1. `first_machine` done only by "That is all my computers"; after each join the step lists joined machines, "Add another machine", "That is all my computers"; words "Setup, Machines". Verify: first run, add docker-lxc, then win-vm, then the Mac without leaving `/setup`.
2. Step 4 keeps Turn on's Done (pull requests, Run a test job now) and is done when the person presses "Open the overview" there. Plural words. Verify: first run to the test job passed, in one page.
3. (If Q3 is a) the First run world holds only This PC, what the person adds and the 5 persona repositories. Verify: after first run, the overview shows 4 machines and 5 repositories.
4. Consent box without the count; journey line counts 3 steps that need the person.

**Builder B: Add a machine (N7, N9, N10, N12, N13).** Files: `snap/machines/AddMachine.tsx`, `JoinSteps.tsx`, `joinWords.ts`, `scanWords.ts`, `demo/proto/scan.ts`, `demo/proto/join.ts`, `demo/proto/added.ts`, `snap/crsp/setup/machines/*` list words only, `look417-walk.mjs`.
1. Rescan flips "Mac mini (new)" to SSH open (the persona turned on Remote Login).
2. No empty row before the scan fills; names for the icon buttons and the range field.
3. Done's "Set up by crsp" line lists only what was installed.
4. Root password refused on a Proxmox container: the line and the two buttons (demo: docker-lxc refuses once when "User and password" is used with root? keep it a second demo row, `lxc-debian`, so the main walk stays 4 clicks).
5. This PC's System words "Windows, Linux containers".

**Builder C: Turn on plan and Review (N3, N5, N6, N8).** Files: `demo/proto/runnerModel.ts`, `demo/proto/firstJob.ts`, `demo/proto/personaRepos.ts`, `snap/runnermodel/PoolOnReview.tsx`, `snap/runnermodel/words.ts`, `snap/runnermodel/api.ts`, `snap/repositories/planSummary.ts`, `snap/repositories/poolWizard.ts`, `look418-walk.mjs`.
1. The plan places by the machines in the pool; the test job runs on the plan's machine and shows Queued, Running, Passed.
2. Review without "Your answers": jobs the pool cannot run stay on GitHub as today, as a row state with an Add-a-machine link; GitHub-hosted (the D788 place) is never offered here while it is off.
3. One `Table` of pull requests; one secrets sentence; needs grouped by repository with a true count; "linux-ci is public."; button "Turn on 5 repositories".
4. Done splits "on the pool now" and "after you merge"; one title per block; one back button. Q2 (b) adds "Merge them for me".

Order: A and C touch the Turn on Done (A hosts it, C draws it): A only mounts `TurnOnPoolWizard` and waits for its close; C owns everything inside. No shared file.

## R2.7 Migration log for the console port (every change since LOOK410)

Grouped by console area. Paths are relative to `apps/ci-run-prototype/src/themes-css/` (`snap/` = `snap/console/screens/`).

| Group | Change | Decisions | Prototype files | Backend need |
|---|---|---|---|---|
| **1. First run** | Four-step checklist (Connect GitHub, This PC, Add machines, Turn on repositories), no Name the pool; two consents (Use this PC, Look for other computers) both on; This PC joins during Connect GitHub; GitHub line "Pick the repositories crsp may see…" | D791, D802, F1, F2, F5, F18 | `snap/setup/Setup.tsx`, `FirstRunConsents.tsx`, `firstRunWords.ts`, `demo/proto/firstrun.ts`, `world.ts`, `fixtures.ts`, `src/sim.tsx`, `ThemesPage.tsx` (LOOK416) | Small: local agent join on consent; scan setting from first run; `POST /setup/machines-done` is not in the contract yet |
| **2. Add a machine** | One Find step listing This PC, found machines and AWS; 6 fixed steps; Review removed, facts ("Runs", admin rights) under sign-in; no container question, runner count or Largest job; Proxmox host, container, VM rows; Get ready checks Nesting/keyctl and processor type host with Check again; Mac Remote Login line; Get ready goes on by itself after the restart; This PC joins with its own facts and "estimate until 24 hours of use"; scan permission asked once | D780, D781, D801, D802, D768 | `snap/machines/AddMachine.tsx`, `JoinSteps.tsx`, `JoinReview.tsx`, `joinWords.ts`, `scanWords.ts`, `scanApi.ts`, `addApi.ts`, `demo/proto/scan.ts`, `join.ts`, `added.ts` (LOOK417) | New: Proxmox detection (port 8006, MAC `BC:24:11`, `systemd-detect-virt`), agent checks for LXC nesting and VM virtualization |
| **3. Machine page** | Budget as one share slider with an automatic WSL cap and autosave (SavedUndo); 8 tabs reshaped (Share, Work, Disk, Advanced, Found, row menu) | D768, D769, D770, D771 | `snap/crsp/setup/machines/Machine*.tsx`, `useMachineSave.tsx`, `snap/runnermodel/shareModel.ts`, `MachineJobsPane.tsx`, `snap/machines/Machines.tsx`, `snap/ui/components/Slider.tsx`, `SavedUndo.tsx`, `demo/proto/machinePrefs.ts`, `src/store.ts` (LOOK413) | Small: WSL `.wslconfig` write and `wsl --shutdown` by the agent (D769) |
| **4. Turn on repositories** | Review lists per repository the pull request (runs-on lines), the public-repository organization setting and fork rule, secrets that stay in GitHub, needs (Xcode, Android SDK, KVM, signing from secrets); Done lists each pull request with its state and "Run a test job now" with a live job; no "code and workflows are not touched"; no Queue link | D779, D785, D798, D799, D800, D803, F8-F10, F13-F16 | `snap/runnermodel/PoolOnReview.tsx`, `words.ts`, `api.ts`, `snap/repositories/planSummary.ts`, `poolWizard.ts`, `WhatNow.tsx`, `demo/proto/runnerModel.ts`, `firstJob.ts`, `personaRepos.ts`, `repos.ts`, `build.ts` (LOOK418) | Small: re-run or `workflow_dispatch` (Actions write); `pull_request` webhook state; `PATCH` runner group for public repositories; fork pull requests routed to GitHub-hosted |
| **5. Repository page** | Setup steps one line per done step; needs table on Jobs; rollout removed; Job sizes and Image read-only; repository sentence counts open issues (Fix button); Policy without Labels, Runner groups or switches, Override parallel jobs and priority in the row menu; no Add this runner link | D758-D766, D776-D778, D781, F9, F12 | `snap/crsp/setup/repositories/RepositoryTabs.tsx`, `repoSteps.ts`, `repoWords.ts`, `repoIssues.ts`, `snap/repositories/PolicyTab.tsx`, `check.tsx`, `needs.tsx`, `JobSizes.tsx`, `ImageTab.tsx` (removed `ImageProfile.tsx`, `Rollout.tsx`), `snap/doctor/ElementProblems.tsx`, `snap/ui/components/RowMenu.tsx`, `demo/proto/services.ts` (LOOK411, LOOK418) | Database and caches automatic per job (D778): new |
| **6. Pool settings** | Pool tab: name read-only with Rename, Public switch, no timeout, queue order or clean-up; Where jobs run: no minutes, no arrows, cheapest first, GitHub-hosted off; GitHub-hosted: ticks kept, published prices, no $20; Images: one page, no sub-tabs, one count, one automatic share | D772-D775, D782-D784, D788-D791 | `snap/crsp/setup/configuration/PoolConfigurationPage.tsx`, `PoolSettingsPane.tsx`, `WherePage.tsx`, `whereWords.ts`, `HostedPage.tsx`, `words.ts`, `snap/images/ImagesPage.tsx`, `images/tabs/ImagesTab.tsx`, `demo/proto/places.ts` (LOOK416) | Small: per-job timeout and overflow timing in the scheduler; GitHub price table |
| **7. Doctor and Runners** | Doctor tab "To fix" counts red issues; Kind column "Persistent" vs "Persistent (keeps caches)"; (LOOK419 Runners tab cleanup: not landed when this was written) | D756, D757 | `snap/doctor/Doctor.tsx`, `snap/runners/Runners.tsx`, `snap/runnermodel/words.ts` (LOOK410) | None |
| **8. Shell and look** | Motion setting (On by default, Off, Follow system) instead of the browser's reduce-motion signal; one lit-tab style in Terminal; 393 px: no key-hint bar, live mark off the logo | D792, D793, F17 | `snap/ui/motion.ts`, `LookSettings.tsx`, `Live.tsx`, `components.css`, `snap/settings/Settings.tsx`, `snap/crsp/pool/pictures/radarMotion.ts`, `PoolPicturePage.tsx`, every `snap/ui/layouts/*/*.css`, `themes/motion.css`, `themes/eighties.css`, `snap/shell/Shell.tsx` (LOOK415, LOOK416) | None |
| **9. Round 3 (pending)** | N1-N13 above | Q1-Q3 below | see R2.6 | N12: SSH refusal reason from the agent's join |

## R2.8 Owner questions

**Q1. More than one machine inside first run (UX, reverses CRSP497 D).** The old rule says more machines are added on the machines screen, never between the first-run steps; the persona has three machines to add.
- (a) Add machines stays open: each join adds a row, "Add another machine" and "That is all my computers" finish it. (recommended)
- (b) Keep the old rule: one machine in first run, the rest from Setup > Machines.

**Q2. Pull requests from Turn on (trust: crsp would act on your repositories).** Five repositories means five merges on GitHub, about 3 to 4 minutes.
- (a) Done lists them with "Open on GitHub" each; you merge there.
- (b) Done adds "Merge them for me": one press, crsp merges each pull request it opened, and falls back to (a) for a repository whose branch protection needs a review. (recommended: it is your press, like the test job of D800)
- (c) No pull requests: crsp sets only repository variables and lists the runs-on lines you change yourself.

**Q3. First run in the prototype (scope: bends "one demo world").** After first run the persona lands in the full demo pool with 7 machines and 16 repositories they never added.
- (a) The First run moment is its own world: This PC, what you add and the five persona repositories. The full world stays in the other moments. (recommended)
- (b) Keep one world: first run ends on the full demo pool.

---

# Round 3 (17 Dec)

Status: round 3 DONE, 17 Dec (reading only, no code changed, nothing committed). Build tested: rev1204 working tree after `04f2c8233` (LOOK420), `a166d5455` (LOOK421) and `333e9c508` (LOOK422). Scripts: `scratchpad/look414/r3/b1.mjs` (whole journey at the width in argv) and `b2.mjs` (393 px viewport check), helper `r2/lib2.mjs`; outputs `r3/b1-1300.out`, `r3/b1-393.out`; screenshots `look414/shots/r3/`. One headless browser at a time. CPU before the runs: 90, 96, 97, 91, 77, 69, 82, 97, 88, 82 over 10 minutes of waiting (the owner's WSL), then 91 and 65 at the starts: the runs went ahead as the brief says, logged here. The first 1300 run stopped at the VM (a wait in my script, not the prototype); the rerun is the one counted.

**Headline.** The whole persona journey now runs inside first run, by clicks only, at 1300 and at 393 px: This PC, docker-lxc, win-vm and Mac mini (new), then Select all 5, Turn on 5 repositories, Merge them for me, Run a test job now (5 jobs passed) and Open the overview, which shows exactly 4 machines and 5 repositories. **About 26 clicks and 17 to 21 minutes before, 24 clicks and 14 to 17 minutes now** (about 5.5 to 6 in crsp, 8.5 to 11 outside). The 10-minute goal is still missed, but no longer because of crsp's screens: the Add machines step is **serial**. "Add another machine" appears only on a machine's Done, so the VM's installer, WSL install and restart (3 to 4 minutes of waiting) block the Mac and Turn on, and the first green job comes last, at minute 14 or later.

## R3.1 Minutes and clicks, before -> after

Clicks are presses inside crsp (typing a field counts 1). "Outside" is time on Proxmox, the VM console, the Mac and GitHub, estimated with the round 2 model. Click counts were the same at 1300 and 393 px.

| # | Step | Clicks R2 -> R3 | Time R2 -> R3 (crsp + outside) | R3 note |
|---|---|---|---|---|
| 0 | Open crsp after install | 0 -> 0 | 10 s -> 10 s | "Step 1 of 3"; no count badge on the consent box. |
| 1 | Connect GitHub | 2 -> **2** (Next, Create the App) | 0.5 + 1.5 -> 0.5 + 1.5 | Unchanged. |
| 2 | This PC | 0 -> **0** | 0 -> 0 | "This PC, Mini-PC (this PC), is in the pool." |
| 3 | Proxmox Docker LXC | 4 -> **4** (Pick, password, Connect and install, Check again) | 1.5 + 1-2 -> 1 + 1-2 | Get ready fails once ("Nesting and keyctl"), the persona goes to Proxmox, then Check again. Done: "Set up by crsp: Docker Engine 27.x; Checked: Nesting and keyctl are on". |
| 4 | Proxmox Windows VM | 8 -> **5** (Add another machine, Pick, Make the link, Check again, Restart now) | 1.5 + 5-6 -> 1 + 5-6 | Inside first run now. The wizard waits through the VM's installer, the processor-type fix, WSL and the restart: nothing else can be done meanwhile (R3-1). |
| 5 | Mac mini (Remote Login off) | 3 + 1 wasted -> **6** by SSH (Add another machine, Rescan, Pick, user, password, Connect and install), or 3 by link | 1 + 2 -> 1 + 1 | Rescan now flips the row to "SSH is open" (N7). The User field is empty for the Mac (typed). |
| 6 | Turn on 5 repositories | 7 -> **4** (That is all my computers, Select all 5, Next, Turn on 5 repositories) | 2 + 0 -> 1.5 + 0 | Only the 5 persona repositories, so Select all is right. Review is 51 lines, no questions. |
| 7 | Merge the pull requests | (on GitHub) -> **1** (Merge them for me) | 0 + 3-4 -> 0.25 + 0.5-1 | 4 merged, build-server "Needs a review on GitHub" with Open on GitHub (D805 fallback). |
| 8 | First job | 1 (outside first run) -> **2** (Run a test job now, Open the overview) | 0.5 -> 0.5 | 5 test jobs Running then Passed, on docker-lxc, inside step 3. |
| | **Total** | **about 26 -> 24** | **17-21 -> 14-17 min** (crsp 6-7 -> 5.5-6; outside 11-14 -> 8.5-11) | Goal: 10 min |

## R3.2 Verdict

**Not yet under 10 minutes: about 14 to 17 minutes, 24 clicks** (R2: 17 to 21, about 26). Inside crsp the journey is near its floor (about 6 minutes for 24 clicks and the reading). What is left is outside time that crsp **serializes**:

1. The Add machines step takes one machine at a time and holds the page through each machine's Joining and Get ready (R3-1). The VM's waiting part (installer download, WSL install, restart, agent join: 3 to 4 minutes) could overlap the Mac and Turn on.
2. Turn on opens only after "That is all my computers" (R3-2), so the first green job waits for the slowest machine. The plan already models a machine whose runner is not there yet ("waits for its runner"), so Turn on and the test job can run on This PC or docker-lxc while the VM and the Mac finish.
3. Each Proxmox guest teaches its setting by failing once in Get ready (R3-3): two trips to Proxmox and two Check again instead of one visit before the joins.

Floor crsp cannot remove: GitHub's App pages (about 1.5 min), one Proxmox visit (about 1.5 min), the VM console (open the link, run, approve: about 2.5 min), Remote Login on the Mac (about 0.75 min).

**With the round 4 changes (R3.6):** a green first job at **about 6 to 7 minutes** (Connect GitHub 2, one Proxmox visit 1.5, LXC sign-in 0.75, start the VM's link 0.25, Turn on and test job 2), and the whole persona setup (4 machines, 5 repositories, merges) at **about 10 to 11 minutes**, the remainder being the VM console and the Mac's Remote Login, which are outside crsp. So the goal "install to a green first CI job in under 10 minutes" is met after round 4; the full four-machine setup lands at about 10 to 11, and its last minute is outside the product.

Note: a persona who presses "That is all my computers" after the LXC already gets a green job at about 7 minutes today; the walk follows the persona, who adds every machine first, which is what the checklist asks.

## R3.3 Round 2 findings, status

| ID | Status | Evidence (R3) |
|---|---|---|
| N1 Add machines closes after the first machine | **Fixed** | Stays open: each Done has "Add another machine" and "That is all my computers"; done line "In the pool: This PC, Mini-PC (this PC), and docker-lxc, win-vm, Mac mini (new)" and "Setup > Machines". It is serial, though (R3-1). |
| N2 No test job in first run | **Fixed** | Turn on's Done (pull requests, Merge them for me, Run a test job now) stays in step 3; one "Open the overview" ends first run. |
| N3 Plan ignores the new machines | **Partly fixed** | Linux on docker-lxc, Windows on win-vm, macOS on Mac mini (new); the test job runs on the plan's machine. Open: the Windows and macOS rows "wait for its runner" after both machines passed their check, and Setup > Machines says "Windows: no persistent runner yet" / "macOS: no persistent runner yet" (R3-4); the Android emulator goes to docker-lxc, which has no KVM (R3-6); "size large needs 8 CPUs and 16 GB, more than any machine here has" while the Mac has 10 CPUs and 16 GB (R3-8). |
| N4 First run ends in the full demo pool | **Fixed** | Overview: 4 machines online, 5 repositories using the pool, 0 runs; Turn on lists only the 5 persona repositories. Gap: the overview says "Passed, last 24 h: no run yet" after 5 passed test jobs (R3-5). |
| N5 Review overload | **Fixed** | No "Your answers"; one row per repository ("Jobs by system"); one pull request table; one secrets sentence naming each repository's secrets; needs by repository; button "Turn on 5 repositories". 51 lines. |
| N6 Done tense | **Partly fixed** | "15 jobs run on the pool now. 1 pull request is open. After it is merged, 3 jobs run on the pool." is clear. Open: the macOS sentence appears twice for the same machine, "2 jobs keep its runs-on line", the First job lead still says "before the pull requests are merged" after they are merged, and the command log shows "$ Save the setting: luis-mc/mobile-apps" (R3-8). |
| N7 Rescan does not flip the Mac | **Fixed** | "Turn on Remote Login … Then press Rescan" -> after Rescan "SSH is open". |
| N8 Words on Review and Done | **Partly fixed** | "linux-ci is public." Open: Done still has Back beside Open the overview; each table keeps its section title plus a caption ("Where the jobs run" / "Jobs by system"). |
| N9 Empty Pick row, unnamed controls | **Partly fixed** | No empty row; the AWS row waits for the scan. Open: the "Scan another range" field has no label (only `aria-describedby`); the "Other ways" radios (ssh, link, copy, download) have no accessible name; the SSH port renders as a button "22" (R3-9). |
| N10 Done's "Set up by crsp" glued line | **Fixed** | win-vm: "Set up by crsp: WSL 2, Docker Engine 27.x"; "Checked: processor type host". |
| N11 Badge, step count, Anna | **Fixed** | No badge; "Step 1 of 3"; the VM user is from the persona per LOOK421 (not re-read in the dump). |
| N12 Root password refused on an LXC | **Fixed (code read)** | `lxc-debian` row and `root_password_refused` in `scan.ts`/`join.ts`; not on the main walk by design. |
| N13 System words, runner not shown | **Partly fixed** | "Windows, Linux containers" for Mini-PC and win-vm. The runner Turn on promises never shows (R3-4). |
| N14 393 px wizard bar above content | **Fixed** | Viewport check (`b2.mjs`): step row visible at the top; Next 738-782 and Back 794-838 stick to the bottom of the 850 px screen, under the content. |
| N15 Prototype panel at 393 | **Open** (prototype only) | Still the first ~430 px of the phone screen. No port impact. |
| F1-F6, F10-F14, F16, F18 | **Fixed** (as R2) | No regression seen. |
| F7 Mac Remote Login | **Fixed** | via N7. |
| F8 First job not seen | **Fixed** | Test job in first run, on the persona's machine. |
| F9 Two stories for runs-on | **Fixed** | One story on Review and Done; pull requests merged by one press. |
| F15 Signing | **Fixed** | "Windows signing: the certificate is a GitHub secret"; no signing label. |
| F17 393 key bar and clock | **Fixed** | No key bar; no overflow (scrollWidth within the viewport on every step). |
| F19 Pool vs Setup naming | **Open** (out of scope) | The Setup link opens `/pool/machines`, titled Pool, with tabs Pool, Repositories, Machines, Runners. |

## R3.4 New findings, ranked by minutes they cost the 10-minute goal

| ID | Minutes | Kind | Screen | Problem | Fix proposal |
|---|---|---|---|---|---|
| R3-1 | 3-4 | Flow | First run > Add machines | One machine at a time: "Add another machine" shows only on Done, so the persona watches the VM's Joining, Get ready (processor type, WSL) and restart before the Mac can start. Joining also said "Agent connected, about 16 min left" for the LXC, which finished in seconds (seen in the first 1300 run): a persona reads that as 16 minutes. | After Sign in or Make the link, the machine goes on in the background and the step shows a `Table` of machines (name, state: Joining / Needs you: Check again / Restart now / Ready) with "Add another machine" always there. A row that needs the person has its button in the row. No "min left" estimate until it is measured. |
| R3-2 | 1-2 | Flow | First run > Turn on repositories | Turn on waits for "That is all my computers", which waits for every machine. The first green job comes last. | Turn on opens as soon as one machine is Ready (This PC is Ready from step 1). Machines still joining stay in the step-2 table; the plan places their systems' jobs as "waits for <machine> to finish joining" (the state exists). The test job runs on the first Ready machine the plan picked. "That is all my computers" is no longer a gate; the step closes itself when every machine is Ready. |
| R3-3 | about 1 | Flow | Add a machine > Find (Proxmox guests) | The Proxmox setting is learned by a failed Get ready, once per guest: two Proxmox trips and two Check again. | The scan row of a Proxmox guest names its setting before Pick ("In Proxmox: Options > Features, Nesting and keyctl" / "Hardware > Processors, type host, then restart the VM"); when two or more guests are found, one line above the table: "Set these in Proxmox first, in one visit". Get ready keeps its check. |
| R3-4 | 0.5-1 (trust) | Not working | Turn on > Done, Setup > Machines, overview | The Windows and macOS rows "wait for its runner" after win-vm and Mac mini passed their check, and keep waiting after the merge; machines read "no persistent runner yet"; the overview's Runners card says 0. The persona goes looking for why. | Apply creates the runners on Ready machines; rows read "runs on the pool" (or "runs after the merge"); machine list and Runners show them. |
| R3-5 | 0.5 (trust) | Not working | Overview after first run | "Passed, last 24 h: no run yet", "No run in the last 24 hours", 0 runs, right after 5 test jobs passed. The goal is to see green; the first page after first run says nothing ran. | Test jobs are runs: they count in Passed and show in the Repositories activity ("Test job, passed, on docker-lxc"). |
| R3-6 | 0.5 (latent red job) | Not working | Turn on > Review (mobile-apps) | Review says the Android emulator needs KVM and "a Proxmox container has none", yet the plan puts all 4 mobile-apps Linux jobs on docker-lxc. The first real run of the emulator job fails after the merge. | The plan places a job that needs KVM only on a machine with KVM (win-vm or This PC through WSL 2 nested virtualization, when checked); else the row reads "needs KVM: turn on /dev/kvm for docker-lxc" with Check again. |
| R3-7 | 0 (words, trust) | Consistency | Add a machine > Done vs Setup > Machines and overview | Done: docker-lxc "Share for CI 4 CPUs and 8 GB", Mac "10 CPUs and 16 GB"; the machine list: "2 of 4 CPUs, 7 of 8 GB", "6 of 10 CPUs, 14 of 16 GB"; overview: Mac "0 of 5 busy" while Done says "Tart VMs, 2 at a time". docker-lxc and win-vm each get the whole N100 of the same Proxmox host, so the host is counted twice. | One share source for Done, the list and the overview; the Mac's slots follow the 2 Tart VMs; guests of one Proxmox host share one host budget ("on pve: 4 cores shared with win-vm"). |
| R3-8 | 0 (words) | Words | Turn on > Review and Done; Mac sign-in | Done: "2 jobs on macOS wait until the runner on Mac mini (new) is online. 3 jobs on macOS wait until …" (twice for one machine); "2 jobs keep its runs-on line"; First job lead "before the pull requests are merged" after they are merged; command log "$ Save the setting: luis-mc/mobile-apps"; "more than any machine here has" (true only of Linux machines); Mac sign-in "How it joins: Over SSH as  on 192.168.1.33" while User is empty; Back beside Open the overview on Done; This PC gets no job and nothing says it is the spare. | One sentence per machine with the job total; "their runs-on lines"; tense follows the PR state; no command log on Done (keep it behind "Show log"); "more than any Linux machine here has"; hide "as <user>" until typed; one button on Done; "This PC: used when the others are busy". |
| R3-9 | 0 (accessibility) | Not working | Add a machine | N9 remainder: "Scan another range" field unlabeled; "Other ways" radios unnamed; SSH port drawn as a button "22". | Labels from `content`; the port is a number field. |
| R3-10 | about 0.3 (393 px) | Usability | Turn on > Done at 393 | "Merge them for me" sits about 1.5 screens and "Run a test job now" about 2.5 screens below the 9-row job table, while the sticky bar's primary is "Open the overview": a phone user can leave before merging or testing. | Done puts Pull requests and First job before "Where the jobs run" (or folds the job table to one line per system), and the sticky bar's primary is the next undone action: Merge them for me, then Run a test job now, then Open the overview. |

## R3.5 393 px pass

The whole journey ran at 393 px by clicks (`r3/b1-393.out`): 24 clicks, the same as at 1300, ending on the same 4 machines.

- No horizontal overflow on any step (scrollWidth 15 px under the viewport); no key-hint bar.
- N14 fixed in the shared `Wizard`: the step row shows, the action bar sticks to the bottom of the screen under the content (`b2.mjs` viewport check). Full-page screenshots draw the sticky bar mid-page; that is the screenshot, not the page.
- R3-10 is the one 393-only problem: the next actions on Turn on's Done are far below the job table.
- N15 (prototype panel) still open, prototype only.

## R3.6 Builder split for round 4 (2 Sonnet agents, disjoint files)

Prototype root: `rev1204/apps/ci-run-prototype/src/themes-css` (`snap/` = `snap/console/screens`). Shared parts only (`Wizard`, `Table`, `Message`, `ActionBar`, `Button`, `Facts`, `StatusLine`); new words in `next-version/content.md` with a `CHANGES` entry. Each builder updates its own walk where an assertion changes. Contract between them: a machine in the machines API has `state: 'joining' | 'needs_you' | 'ready'`; Builder A writes it, Builder B reads it.

**Builder A: first run and Add a machine in the background (R3-1, R3-2, R3-3, R3-7, R3-9, the Mac "as  on" and "min left" words).** Files: `snap/setup/Setup.tsx`, `snap/setup/firstRunWords.ts`, `snap/machines/AddMachine.tsx`, `JoinSteps.tsx`, `joinWords.ts`, `scanWords.ts`, `scanApi.ts`, `demo/proto/firstrun.ts`, `demo/proto/join.ts`, `demo/proto/scan.ts`, `demo/proto/added.ts`, `snap/crsp/setup/machines/*` (list words only), `look416-walk.mjs`, `look417-walk.mjs`.
1. After Sign in or Make the link, the join goes on in the background; the step shows the machines `Table` (name, state, the row's own Check again or Restart now) and "Add another machine" at once. Verify: first run, pick docker-lxc, Connect and install, then Add another machine before its Get ready ends; pick win-vm and Make the link; both rows go on.
2. Turn on opens when one machine is Ready; the step closes itself when every row is Ready ("That is all my computers" only stops the scan). Verify: first run, Connect GitHub, then Turn on is open with This PC Ready while docker-lxc is Joining.
3. Proxmox guest rows name their setting before Pick; one "Set these in Proxmox first" line when two or more guests are found. Verify: the Find table shows both lines for docker-lxc and win-vm.
4. Done's "Share for CI" reads the same source as the machine list; guests of one Proxmox host share its budget; the Mac shows 2 slots. Verify: docker-lxc Done and Setup > Machines show the same numbers.
5. No "about 16 min left" until measured; Mac sign-in hides "as <user>" while User is empty; labels for the range field and the Other ways radios; SSH port as a number field.

**Builder B: Turn on plan, Done and the first green job (R3-4, R3-5, R3-6, R3-8, R3-10).** Files: `demo/proto/runnerModel.ts`, `demo/proto/firstJob.ts`, `demo/proto/personaRepos.ts`, `demo/proto/repos.ts` (run history only), `snap/runnermodel/PoolOnReview.tsx`, `snap/runnermodel/words.ts`, `snap/runnermodel/api.ts`, `snap/repositories/planSummary.ts`, `snap/repositories/poolWizard.ts`, `look418-walk.mjs`.
1. Apply creates runners on Ready machines; a machine still joining makes its rows "waits for <machine> to finish joining"; machine list and Runners show the runners. Verify: Turn on 5 after all 4 machines are Ready; no row says "waits for its runner".
2. Test jobs are runs: the overview shows "Passed, last 24 h: 5" and the Repositories activity lists them. Verify: Open the overview after the test job.
3. A job that needs KVM goes only to a machine with KVM, or its row says how to turn it on. Verify: mobile-apps' emulator job is not on docker-lxc.
4. Done words: one sentence per machine; "their runs-on lines"; tense follows PR state; no command log line on Done; "any Linux machine"; one button; This PC is the spare. Order on Done: Pull requests, First job, then Where the jobs run; the sticky bar's primary is the next undone action. Verify at 393: Merge them for me is in the first screen of Done.

Order: A and B can run at once. B reads the machine state A writes; until A lands, B tests with all machines Ready.

## R3.7 Migration log, updates to R2.7

R2.7 row 9 ("Round 3 (pending)") is replaced by these round 3 changes, folded into their groups:

| Group | Round 3 change | Decisions | Prototype files | Backend need |
|---|---|---|---|---|
| **1. First run** | Its own world (This PC, the machines added, the 5 persona repositories, no demo runs); Add machines stays open with "Add another machine" and "That is all my computers"; done line names every machine and "Setup > Machines"; Turn on's Done stays inside the last step with one "Open the overview"; journey counts 3 steps; no badge on the consent box | D804, D806, N1, N2, N4, N11 | `snap/setup/Setup.tsx`, `FirstRunConsents.tsx`, `firstRunWords.ts`, `snap/repositories/RepositoryWizard.tsx`, `TurnOnPool.tsx`, `demo/proto/core.ts`, `firstrun.ts`, `repos.ts`, `world.ts` (LOOK420) | Small: `POST /setup/machines-done` (still not in the contract); the first-run world is the real empty install, so no backend for "own world" |
| **2. Add a machine** | Rescan flips a Mac to SSH; AWS row waits for the scan; no empty row; Done lists only what crsp installed plus "Checked: <Proxmox setting>"; root password refused offers key file or link; "Add another machine" on Done in first run; VM user from the persona | N7, N9, N10, N12, D804 | `snap/machines/AddMachine.tsx`, `JoinSteps.tsx`, `joinWords.ts`, `scanApi.ts`, `Machines.tsx`, `snap/crsp/common/machines.tsx`, `demo/proto/scan.ts`, `join.ts`, `build.ts` (LOOK421) | Small: the agent's join reports `root_password_refused` (SSH auth failure reason) |
| **2a. Shared Wizard** | Step content and action bar in one box (`.ds-wizard__main`) under the step row; the sticky bar follows the content at every width | N14 | `snap/ui/components/Wizard.tsx`, `snap/ui/components.css`, design-system `next-version` component 4 (LOOK421) | None |
| **3. Machine page and list** | One System word "Windows, Linux containers" for WSL 2 machines | N13 | `snap/machines/Machines.tsx`, `snap/crsp/common/machines.tsx` (LOOK421) | None |
| **4. Turn on repositories** | Plan places by the machines in the pool (a CI-only machine before a desktop PC); test job on the plan's machine; Review: no answers, one row per repository, one PR table, one secrets sentence, the public repository by name, "Turn on N repositories"; Done: what runs now and after the merge, "Merge them for me" with "Open on GitHub" for a repository that needs a review | N3, N5, N6, N8, F9, D781, D788, D805 | `snap/runnermodel/PoolOnReview.tsx`, `words.ts`, `api.ts`, `snap/repositories/planSummary.ts`, `poolWizard.ts`, `demo/proto/runnerModel.ts`, `firstJob.ts`, `personaRepos.ts` (LOOK422) | Placement from live machine capacity (controller plan API); `PUT /repos/{o}/{r}/pulls/{n}/merge` with the branch-protection fallback (App: contents and pull requests write) |
| **9. Round 4 (pending)** | R3-1 to R3-10 | Q1 below | see R3.6 | Background joins (agent keeps joining with no page open); runner creation on apply; test jobs stored as runs; KVM capability per machine |

## R3.8 Port plan (draft, for after round 4)

The console port should wait for round 4 only in the areas round 4 touches (first run, Add a machine, Turn on). Groups 3, 5, 6, 7 and 8 of the migration log did not change in round 3 and are not in round 4's files, so their port can start now if the orchestrator wants the time. Each task is sized for one cloud agent.

| Task | Migration groups | Console area | Backend it needs | Can start |
|---|---|---|---|---|
| P1 Pool settings | 6 | Setup > Pool, Where jobs run, GitHub-hosted, Images | Scheduler: per-job timeout and overflow timing by crsp; GitHub price table | now |
| P2 Repository page | 5 | Repository page tabs, Policy row menus, issues sentence | None for UI (issues list exists) | now |
| P3 Database and caches automatic per job | 5 (D778) | Job runtime | New: service containers and cache volumes per job by need | now |
| P4 Machine page and list | 3, 2a list words | Machine page (share slider, autosave), Machines list | Agent writes `.wslconfig` and runs `wsl --shutdown` (D769) | now |
| P5 Shell, look, Doctor, Runners, shared Wizard | 7, 8, 2a | Shell, Motion setting, 393 px, Doctor, Runners, `Wizard` | None | now |
| P6 First run | 1 (+ round 4 A) | Setup first run | Local agent join on consent; scan setting from first run; `POST /setup/machines-done` | after round 4 |
| P7 Add a machine UI | 2 (+ round 4 A) | Machines > Add | Background joins with state per machine | after round 4 |
| P8 Proxmox detection and checks | 2 | Scanner, agent | New: port 8006 probe, MAC `BC:24:11`, `systemd-detect-virt`; agent checks LXC nesting/keyctl and VM virtualization flags; SSH refusal reason | now (backend only) |
| P9 Turn on plan and Review | 4 (+ round 4 B) | Repositories > Turn on | Controller placement from live machines and capacity; KVM capability | after round 4 |
| P10 Pull requests and Merge them for me | 4 | Turn on > Done | Open PR with runs-on changes; `pull_request` webhook state; merge API with protection fallback | after round 4 |
| P11 Test job | 4 (+ round 4 B) | Turn on > Done, overview | `workflow_dispatch` of crsp's own test workflow (Actions write); live job state; stored as a run | after round 4 |
| P12 Public repositories and forks | 4 | Turn on, routing | `PATCH /orgs/{org}/actions/runner-groups/{id}` (visibility); fork PRs routed to GitHub-hosted (D798) | now (backend only) |
| P13 Needs detection | 4 | Images, routing | Stackscan rules for Xcode and Android SDK; KVM capability on machines | now (backend only) |

## R3.9 Owner questions

**Q1. Turn on before every machine has joined (UX, reading of D804).** D804 keeps Add machines open until "That is all my computers". Round 4 would let Turn on and the test job start as soon as one machine is Ready, while the other machines go on joining in the background.
- (a) Turn on opens when one machine is Ready; machines still joining get their jobs when they are Ready; the step closes by itself. First green job at about 6 to 7 minutes. (recommended)
- (b) Keep the gate: Turn on only after "That is all my computers"; first green job after the slowest machine, about 11 minutes with background joins.

---

# Round 4 (17 Dec)

Status: round 4 DONE, 17 Dec (reading only, no code changed, nothing committed). Build tested: rev1204 working tree after `c67116057` and `95f59ee7a` (LOOK423) and `c7300b0db` and `f12dc6c7e` (LOOK424). Script: `scratchpad/look414/r4/c1.mjs <width> <early|late>` (helper `r2/lib2.mjs`); outputs `r4/c1-1300-early.out`, `r4/c1-393-early.out`, `r4/c1-1300-late.out`; screenshots `look414/shots/r4/`. "early" is the persona's page order: hand off the LXC, the VM and the Mac, then Turn on 5 at once while the machines still join, Merge them for me, Run a test job now, then the row buttons until all four are Ready. "late" settles every row to Ready first, then Turn on. One headless browser at a time. CPU (the owner's WSL) before the runs: 88 to 96 for 9 minutes, then 11 at the start of the 1300 run; 79 to 94 for 10 minutes before the 393 run and 80 to 94 for 10 minutes before the late run, which then went ahead as the brief says (log `r4/cpu.log`).

**Headline.** The goal is met. **First green job: about 14 to 17 minutes and 24 clicks before, about 7 to 8 minutes and 19 clicks now** (about 4.5 minutes in crsp). The three machines go to the background in 12 clicks and about 30 seconds of walking; Turn on is open while they join; the test job ran green on This PC while docker-lxc and win-vm still needed the person. **Full setup (four machines Ready, five repositories on, pull requests merged): 14 to 17 minutes before, 13 to 14 minutes in the page's order, 10.5 to 11 minutes when the persona opens the VM's link at once.** The rest of that time is the VM chain outside crsp: GitHub, one Proxmox visit, the VM console, the WSL install and the Windows restart. 23 clicks in total (R3: 24), the same at 1300 and 393 px.

## R4.1 Minutes and clicks, before -> after

Clicks are presses inside crsp (typing a field counts 1). Times use the round 2 and 3 model; "outside" is Proxmox, the VM console, the Mac and GitHub.

| # | Step | Clicks R3 -> R4 | Time R3 -> R4 (crsp + outside) | R4 note |
|---|---|---|---|---|
| 0 | Open crsp after install | 0 -> 0 | 10 s -> 10 s | Unchanged. |
| 1 | Connect GitHub | 2 -> **2** | 0.5 + 1.5 -> 0.5 + 1.5 | Unchanged. This PC is Ready in the new machines table. |
| 1a | Proxmox visit | (two trips, inside steps 3 and 4) -> **one visit, before Pick** | 0 + 2-3 -> 0 + 1.5 | "Set these in Proxmox first, in one visit. Each guest below says its setting"; docker-lxc names Nesting and keyctl, win-vm names processor type host. |
| 2 | This PC | 0 -> 0 | 0 -> 0 | |
| 3 | Proxmox Docker LXC | 4 -> **3 + 1** (Pick, password, Connect and install; later Check again in its row) | 1 + 1-2 -> 0.5 + 0 | Goes to the background at once. The demo still fails its check once (R4-6), so Check again stays in the count. |
| 4 | Proxmox Windows VM | 5 -> **3 + 2** (Add another machine, Pick, Make the link; later Check again and Restart now in its row) | 1 + 5-6 -> 0.25 + 4.5-5.5 | The VM console (2.5) and WSL plus the restart (2-3) no longer block anything in crsp. |
| 5 | Mac mini (Remote Login off) | 6 -> **6** (Add another machine, Rescan, Pick, user, password, Connect and install) | 1 + 1 -> 0.75 + 0.75 | Sign-in reads "Over SSH on 192.168.1.33" until the user is typed. |
| 6 | Turn on 5 repositories | 4 -> **3** (Select all 5, Next, Turn on 5 repositories) | 1.5 + 0 -> 1.5 + 0 | Open from the start of step 2; no "That is all my computers" press. Review on the page is 98 lines at 1300 px, because the machines table and the Mac's Joining step sit above it (R4-4). |
| 7 | Merge the pull requests | 1 -> **1** | 0.25 + 0.5-1 -> 0.25 + 0.5-1 | 4 merged; build-server "Needs a review on GitHub" (D805). Not on the path to the first green job. |
| 8 | First job | 2 -> **1** (Run a test job now) + 1 (Open the overview) | 0.5 -> 0.5 | 5 test jobs Running, then Passed, "On Mini-PC (this PC)" (early) or "On docker-lxc" (late). |
| | **First green job** | **about 22 -> 19** | **14-17 -> 7-8 min** (crsp 4.5; outside 2.25-3.75) | 6.5-7 when Turn on goes before the Mac. |
| | **Full setup** | **24 -> 23** | **14-17 -> 13-14 min in page order; 10.5-11 best order** (crsp about 5; outside 6-8.5) | Best order: open the VM's link right after making it, then the Mac and Turn on while WSL installs (R4-1). |

Timeline in the page's order (the walk): Connect GitHub 2.2 -> Proxmox 3.7 -> LXC and VM handed off 4.4 -> Mac 5.9 -> Turn on, Merge, test job: **first green at 8.2** -> VM console 10.7 -> WSL and restart 13-14 -> **four Ready at 13-14**. Best order: ... handed off 4.4 -> VM console 6.9 -> Mac 8.4 and Turn on 10.7 while WSL installs -> **first green at 10.7, four Ready at 10.5-11**. Or Turn on before the VM console: first green at 6.7, four Ready at 12-13. No order gives both under 10; the VM chain sets the floor of the full setup.

## R4.2 Verdict

**Met: the first green job comes at about 7 to 8 minutes with 19 clicks, inside the 10-minute goal, at 1300 and 393 px.** Inside crsp the journey is at its floor: about 4.5 minutes to the first green job and about 5 minutes for the full setup.

The full setup takes 10.5 to 14 minutes. What crsp cannot cut in the product:
- GitHub's App pages: 1.5 min.
- One Proxmox visit: 1.5 min.
- The VM console (open the link, run the installer, approve): 2.5 min.
- WSL install and the Windows restart: 2 to 3 min.
- Remote Login on the Mac: 0.75 min.

Two product levers remain:
- Tell the persona to open the VM's link at once (R4-1). This is words; it moves the full setup from 13-14 to 10.5-11.
- crsp sets the Proxmox options itself through the Proxmox API, which saves about 1.5 min. This is round 1's Q4, still parked; it is a new feature, not a fix.

**So the prototype is ready for the console port (D794).** The leftover in-crsp findings (R4.4) are about 1 minute in total and words. Per "UX prototype first", they go into one short prototype polish (R4.8) that gates only the three port tasks that copy those screens. Every other port task can start now.

## R4.3 Round 3 findings, status

| ID | Status | Evidence (R4) |
|---|---|---|
| R3-1 One machine at a time | **Fixed** | "Machines in the pool" table (Machine, State, What is happening, Next step); "Add another machine" right after Connect and install or Make the link; the three machines are handed off in 12 clicks and about 30 s; rows go Joining -> Needs you (row's own Check again / Restart now) -> Ready by themselves; no "min left" ("Works once, for 15 minutes" as a fact). Gaps: R4-1 (no hint to open the VM link now), R4-3, R4-4, R4-7. |
| R3-2 Turn on waits for every machine | **Fixed** | Turn on is open with only This PC Ready; Turn on 5 applied while docker-lxc and win-vm were "Needs you" and the Mac "Joining"; rows read "(starts when docker-lxc is ready)" and turn to "runs on the pool" by themselves; once all four are Ready the table goes away. Gap: R4-2 (the jobs wait for their machine while This PC idles). |
| R3-3 Proxmox setting learned by failing | **Fixed** (words) | One "Set these in Proxmox first, in one visit" line, and each guest's setting in its scan row before Pick. The demo still fails each guest's check once (R4-6, prototype only). |
| R3-4 Runners never made | **Fixed** | Runners API and Runners tab: win-vm-native-1 (Persistent), two Mac Tart VMs (Fresh); overview "Runners 3, every runner takes jobs"; win-vm "Windows: 1 persistent runner". Words gap: R4-5. |
| R3-5 Overview "no run yet" | **Fixed** | "10 of 10 runs passed in the last 24 hours" (early), "9 of 9" (late); per repository "2 runs". |
| R3-6 Emulator on docker-lxc | **Fixed** | "Linux, 1 job: a fresh container with KVM for each job, on win-vm". |
| R3-7 One share source; Proxmox host counted twice | **Partly fixed** | Mac Done "6 of 10 CPUs, 14 of 16 GB" = machine list; the Mac has 2 slots in the overview. Open: docker-lxc and win-vm each show "2 of 4 CPUs, 7 of 8 GB" of the same 4-core host in the list and overview, and nothing there says they share it. The shared-host words are only on a machine's Done step, which the background path never shows (R4-5). |
| R3-8 Words on Done and sign-in | **Fixed** | One sentence per machine ("17 jobs start when docker-lxc is ready."); "their runs-on lines"; the tense follows the PR state ("before the pull request is merged" with one left); no command log; "any Linux machine"; no Back on Done; "Mini-PC (this PC) has no job now: crsp uses it when the others are busy"; "Over SSH on <host>" until the user is typed. New contradiction: R4-2. |
| R3-9 Unnamed controls | **Partly fixed** | The SSH port is a field named "SSH port". Still unnamed: the "Scan another range" text field (only `aria-describedby`) and each of the 3 to 4 "Other ways" radios (`ds-radio` with no label). |
| R3-10 393: next actions far down | **Fixed** | The sticky bar's main button follows the next action: "Merge them for me", then "Run a test job now", then "Open the overview", at 1300 and 393. In the page body Merge sits at 1699 px at 393 (the machines table is above it), but the bar is on the first screen. |
| N3, N6, N13 | **Fixed** | Placement by machines and KVM; tense; runners shown. |
| N8 one title per block | **Partly fixed** | Back is gone; "Pull requests" + caption "Pull requests by repository" and "Where the jobs run" + "Jobs by system" are still two titles per block. |
| N9 | see R3-9 | |
| N15 prototype panel at 393 | **Open** (prototype only) | No port impact. |
| F19 Pool vs Setup naming | **Open** (out of scope) | "Open Machines" opens `/pool/machines` titled Pool. |
| F1-F18, N1, N2, N4, N5, N7, N10-N12, N14 | **Fixed** (as R3) | No regression seen. |

## R4.4 New findings, ranked by minutes they cost

| ID | Minutes | Kind | Screen | Problem | Fix proposal |
|---|---|---|---|---|---|
| R4-1 | 2.5-3 (full setup) | Guidance | First run > Add machines, win-vm row | After Make the link, the VM's row says only "Open https://crsp.lan:8443/add/7KQ-2MD on win-vm." Nothing says the VM chain (console, WSL, restart: about 5 min) is the long pole, or that Turn on can go on meanwhile. A persona following the page adds the Mac, then turns on, and goes to the VM console last: four Ready at 13-14 min, not 10.5-11. | Row words while a link waits: "Open this link on win-vm now: its setup takes about 5 minutes and goes on by itself. You can add the others and turn on repositories meanwhile." Plus a Copy button in the row (R4-7). |
| R4-2 | 0 to the test job; 1-3 to the first real Linux job | Placement | Turn on > Review and Done (Turn on before the machines are Ready) | The plan places every Linux job on docker-lxc and the Windows and KVM jobs on win-vm, even while they "Need you". This PC is Ready and runs Windows plus Linux containers, but stays the spare: "17 jobs start when docker-lxc is ready. 3 jobs start when win-vm is ready … Mini-PC (this PC) has no job now: crsp uses it when the others are busy." Yet the test jobs ran "On Mini-PC (this PC)". Until the Proxmox fix is done, only the 5 macOS jobs of the real repositories run on the pool. | Owner question Q1. Recommended: a job whose machine is not Ready runs on a Ready machine that can take it, here This PC: "on Mini-PC (this PC) until docker-lxc is ready". The spare sentence says what This PC does now. |
| R4-3 | about 0.5 (trust) | Consistency | First run > Add machines after Turn on | The step shows "✓ Done" and "In the pool: … docker-lxc, win-vm, Mac mini (new)" while docker-lxc and win-vm read "Needs you" in the table right below. | The step reads "2 machines need you" with the table until every row is Ready, then "✓ Done". The done line names only the Ready machines. |
| R4-4 | 0.5 at 1300, about 1 at 393 | Cognitive overload | First run, steps 2 and 3 together | Two wizards are open on one page, each with its own Back and Next. The last machine's Add a machine wizard stays on its Joining step, with "Stop" and the step row, under the table. Turn on's wizard sits below it. The page is 2452 to 3096 px at 1300 and 3731 to 4825 px at 393. Turn on's Review, with 45 lines of its own, reads 98 lines on the page. "That is all my computers" no longer gates anything, and the page does not say what it does. | Once a machine is handed off, the Add a machine wizard folds into its table row: the step shows the table, "Add another machine" and nothing else. Only one wizard is open at a time. Drop "That is all my computers", or rename it "Stop looking for computers" if the scan must be stopped by hand. |
| R4-5 | 0 (words) | Consistency | Setup > Machines, Runners, overview | Mac: "macOS: 2 persistent runners" in the list, "Fresh" in Runners, "Tart VMs, 2 at a time" on Done. Mini-PC: "Windows: no persistent runner yet" reads as pending, though it is the spare by design. docker-lxc and win-vm: each "2 of 4 CPUs, 7 of 8 GB" with no word that they share pve's 4 cores (R3-7). | Mac: "macOS: 2 fresh Tart VMs". Mini-PC: "Windows: spare, takes jobs when the others are busy". For guests: "shares pve's 4 cores with win-vm" in the list's CI budget cell. |
| R4-6 | 0 (prototype only) | Demo | Add a machine, Proxmox guests | Both guests fail their check once even though the persona was told to set the options first, so the one-visit path cannot be walked. That costs 2 Check again presses in the count. | Demo: the first check passes when the scan line was shown (the persona's visit). Keep the failing path for `?check=fail`. No port impact. |
| R4-7 | about 0.25 | Usability | Add machines, win-vm row | After hand-off, the link is plain text in the row: no Copy and no QR. The persona types it at the VM console. | "Copy link" (and "Show QR") as the row's Next step while the link waits. |
| R4-8 | 0 (accessibility) | Not working | Add a machine | R3-9 rest: the range field and the Other ways radios have no names. | `<label>` for the field; each radio its own label from `content`. |

## R4.5 393 px pass

The whole journey ran at 393 px by clicks (`r4/c1-393-early.out`): 23 clicks, the same as at 1300, ending on the same 4 machines, 3 runners and "10 of 10 runs passed".
- No horizontal overflow on any step (scrollWidth 15 px under the viewport); no key-hint bar.
- The sticky bar holds the next action at every step of Turn on's Done (R3-10 fixed).
- The page is long: 3731 px after Connect GitHub and 4825 px on Review (about 5.7 screens), because both wizards are open (R4-4). On Done the machines' Check again buttons sit at 775 and 922 px, above Turn on, which is the right place for them.
- Machines list and Runners tab at 393 show the 4 machines and 3 runners with no overflow.

## R4.6 Port plan (final, replaces R3.8)

Prototype root `rev1204/apps/ci-run-prototype/src/themes-css`; `snap/console/screens/X` ports to `apps/controller-console/src/screens/X`, `snap/crsp/...` to `screens/crsp/...`, `snap/ui/components/X` to `packages/ui/src/components/X`. The prototype's fake API is `demo/proto/*.ts`. Its routes that are **not** in `packages/contract/openapi.yaml` on main:
- `network-scan` (+ `/probe`, `/ignored`) and `settings/network-scan`;
- `join-links`, `join-pages`, `join-plan`;
- `machine-setups` (+ `/:id/:act`);
- `machine-checks` (+ `/retry`);
- `machine-joins`;
- `setup/consents`, `setup/machines-done`;
- `test-jobs`;
- `switch-prs/merge`;
- `settings/kept-runners`;
- `machines/{id}/linux-containers`;
- `repositories/{id}/pool-review`, `repositories/{id}/switch-pr`.

Every port task follows these rules:
- Briefs name the tests the change touches (D262), and update or delete the tests that a decision changed (D693).
- The UI uses only shared parts, and new words go into `content`.
- Before READY, compare the console with the prototype screen by screen.

| # | Task (one cloud agent each) | Files (console side) | Backend needs | Migration log entries | Wave |
|---|---|---|---|---|---|
| T0 | **Contract**: every route above. `Machine.state: joining \| needs_you \| ready` and `needs` on the machines API, replacing the demo-only `GET /api/v1/machine-joins`. Plan item fields `ready`, `kvm`, `needs_kvm` and the spare line. `TestJob`. `SwitchPrMerge` with a per-PR `needs_review`. Also stub `useMachineJoins` and the `JoinTable` props for the UI tasks. | `packages/contract/openapi.yaml`, generated client, `apps/controller/internal/api` handler stubs (501) | none (contract only) | R2.7 groups 1, 2, 4; R3.7 row 9; R4.7 all rows | 0: alone, committed to the integration branch before any other launch (DL-45) |
| T1 | **Shared UI parts, shell, Doctor, Runners** | `packages/ui/src/components/Wizard.tsx` (main box and sticky bar, N14), `motion.ts`, `components.css`, every `layouts/*/*.css`; `apps/controller-console/src/shell/Shell.tsx`, `screens/settings/LookSettings*`, `screens/doctor/Doctor.tsx`, `screens/runners/Runners.tsx` | none | R2.7 groups 7, 8; R3.7 2a | 1 |
| T2 | **Pool settings** | `screens/crsp/setup/configuration/*` (PoolConfigurationPage, PoolSettingsPane, WherePage, whereWords, HostedPage, words), `screens/images/*` | scheduler: per-job timeout and overflow timing set by crsp; GitHub price table | R2.7 group 6 | 1 |
| T3 | **Repository page** | `screens/crsp/setup/repositories/*` (RepositoryTabs, repoSteps, repoWords, repoIssues), `screens/repositories/PolicyTab, check, needs, JobSizes, ImageTab` (remove ImageProfile, Rollout), `screens/doctor/ElementProblems.tsx`, `packages/ui/src/components/RowMenu.tsx` | none for UI | R2.7 group 5 | 1 |
| T4 | **Machine page and list** | `screens/crsp/setup/machines/Machine*.tsx`, `useMachineSave.tsx`, `MachineJobsPane.tsx`, `screens/machines/Machines.tsx`, `screens/crsp/common/machines.tsx`, `screens/runnermodel/shareModel.ts` (new folder), `packages/ui/src/components/Slider.tsx`, `SavedUndo.tsx`; plus R4-5 list words | agent writes `.wslconfig` and runs `wsl --shutdown` (D769), in `apps/agent` | R2.7 group 3; R3.7 group 3; R4-5 | 1 |
| T5 | **Backend: background joins and machine state** | `internal/machines`, `agentlink`, `joinfile`, `depsetup` (Get ready), `vmcheck` (check), own handler files in `internal/api` | `state`/`needs` on machines, from the join records, moving with no page open; `join-links` and `join-pages`; `machine-setups` (with `restart_now`); `machine-checks` with retry; This PC joined on consent (`setup/consents`); SSH refusal reason (`root_password_refused`) | R2.7 groups 1, 2; R3.7 row 9; R4.7 row 1 | 1 |
| T6 | **Backend: network scan and Proxmox** | new `internal/netscan`, `apps/agent` checks | scan with consent; Proxmox host on port 8006, guests by MAC `BC:24:11` plus `systemd-detect-virt`; setting hints per guest; Mac Remote Login state (port 22) on Rescan; agent checks LXC nesting and keyctl and VM `cpu: host`; KVM capability (`/dev/kvm`) reported per machine | R2.7 group 2 (P8); R4.7 row 1 | 1 |
| T7 | **Backend: Turn on plan and runners on Ready** | `internal/routing`, `runnerfit`, `assign`, `repos` (repository-plans), `runners` | placement from live machines and capacity, CI-only before a desktop PC; KVM jobs only on KVM machines; `ready:false` items for machines not Ready; planned runners created the moment a machine is Ready (Windows native, Mac 2 Tart VMs); interim placement per Q1 | R2.7 group 4; R3.7 group 4; R4.7 row 3 | 1 (reads T5's `state` through the contract) |
| T8 | **Backend: pull requests and test job** | `internal/github`, `hooks`, `history`, `jobsvc` | open runs-on PRs (exists); `switch-prs/merge`: `PUT /repos/{o}/{r}/pulls/{n}/merge` with a branch-protection fallback to "Needs a review on GitHub" (App: contents and pull requests write); `pull_request` webhook state; `test-jobs`: `workflow_dispatch` of crsp's own test workflow on the planned or first Ready machine, live state, stored as a run so the overview counts it | R2.7 group 4 (P10, P11); R4.7 row 3 | 1 |
| T9 | **Backend: public repositories, forks, needs** | `internal/github` (runner groups), `routing` (fork rule), `stackscan` | `PATCH /orgs/{org}/actions/runner-groups/{id}` visibility (D785); fork PRs to GitHub-hosted (D798); Xcode and Android SDK layers | R2.7 group 4 (P12, P13) | 1 (touches `github` and `routing`, so it is joined after T7 and T8 or given separate files) |
| T10 | **Backend: database and caches per job** | `internal/jobsvc`, `caches` | service containers and cache volumes by need (D778) | R2.7 group 5 (P3) | 1 |
| T11 | **Add a machine UI** | `screens/machines/AddMachine.tsx`, `JoinSteps.tsx`, `JoinReview.tsx`, `joinTracker.ts`, `joinWords.ts`, `scanWords.ts`, `scanApi.ts`, `addApi.ts` | T0 contract; runs against the console mocks until T5 and T6 land | R2.7 group 2; R3.7 group 2; R4.7 row 1; R4.8 polish | 2: after R4.8 |
| T12 | **First run** | `screens/setup/Setup.tsx`, `FirstRunConsents.tsx`, `firstRunWords.ts`, `screens/firstrun.test.tsx` | T0; `setup/consents` | R2.7 group 1; R3.7 group 1; R4.7 row 2; R4.8 polish | 2: after R4.8, alongside T11 (it imports `JoinTable` and `useMachineJoins` by the T0 stub's signature) |
| T13 | **Turn on, Review and Done** | `screens/runnermodel/PoolOnReview.tsx`, `words.ts`, `api.ts`, `screens/repositories/planSummary.ts`, `poolWizard.ts`, `TurnOnPool.tsx`, `RepositoryWizard.tsx`, `WhatNow.tsx` | T0; T7 and T8 behind it | R2.7 group 4; R3.7 group 4; R4.7 row 3; R4.8 polish | 2: after R4.8 and Q1 |
| T14 | **Parity and end-to-end**: port the `look416/417/418` walks to the console's e2e on the first-run world, then compare the console with the prototype screen by screen | `e2e/` | all of the above | all | 3: after T11 to T13 and T5 to T8 merge |

Order and parallelism:
- T0 goes first and alone.
- Then T1 to T10 run at once: 10 agents with disjoint files. T9 is the one overlap (`github` and `routing`); give it its own files or join it last.
- Then T11, T12 and T13 run at once, once R4.8 is built and Q1 is answered. They take the polish words straight from the prototype.
- T14 closes the port.

At 3 local agents this would take days. In the cloud, about 13 agents fit easily within the cap.

## R4.7 Migration log, updates to R3.7

R3.7 row 9 ("Round 4 (pending)") is replaced by:

| Group | Round 4 change | Decisions | Prototype files | Backend need |
|---|---|---|---|---|
| **2. Add a machine** | The join goes on in the background after Sign in or Make the link. A "Machines in the pool" table shows Machine, State (Joining, Needs you, Ready), What is happening, and a Next step button per row (Check again, Restart now, Try again). "Add another machine" is there from the Joining step on. No "min left". The Proxmox setting is named in each guest's scan row, with one "Set these in Proxmox first, in one visit" line. Share for CI reads the same source as the machine list. A Mac has 2 slots. Sign-in shows "as <user>" only once the user is typed. The SSH port is a named field. | D807, R3-1, R3-3, R3-7, R3-9 | `snap/console/screens/machines/AddMachine.tsx`, `JoinSteps.tsx`, `joinTracker.ts` (new), `joinWords.ts`, `scanWords.ts`; `demo/proto/join.ts`, `added.ts`, `machineState.ts` (new) (LOOK423) | `state` and `needs` per machine on the machines API, replacing `GET /api/v1/machine-joins`; joins continue with no page open |
| **1. First run** | Turn on repositories opens once one machine is Ready (This PC from step 1); the machines table stays in step 2 and its rows keep their buttons after Turn on; step 2 closes when every row is Ready | D807, R3-2 | `snap/console/screens/setup/Setup.tsx`, `firstRunWords.ts`, `demo/proto/firstrun.ts` (LOOK423) | none beyond group 2's `state` |
| **4. Turn on repositories** | Rows of a machine not yet Ready read "starts when <machine> is ready" and turn to "runs on the pool" or "runs after the merge" by themselves. Runners are made on Ready machines, now or later: Windows native, Mac 2 Tart VMs. KVM jobs go only to a KVM machine, else one "needs KVM" row. Test jobs and merged-PR runs count as runs. Done reads: the sentence (one per machine, the spare), then Pull requests, First job, Where the jobs run. The sticky bar's main button is the next undone action. No Back on Done in first run. | D807, D781, D805, R3-4 to R3-8, R3-10 | `demo/proto/runnerModel.ts`, `plannedRunners.ts` (new), `firstJob.ts`, `repos.ts`, `core.ts`; `snap/console/screens/runnermodel/PoolOnReview.tsx`, `words.ts`, `api.ts`; `snap/console/screens/repositories/RepositoryWizard.tsx` (LOOK424) | planned runners created on Ready; KVM capability per machine; test jobs stored as runs |
| **9. Round 4 polish (pending)** | R4-1, R4-2 (per Q1), R4-3, R4-4, R4-5, R4-7, R4-8 | Q1 | see R4.8 | interim placement on a Ready machine (Q1) |

## R4.8 Prototype polish before T11 to T13 (2 Sonnet agents, disjoint files)

These are UX changes, so they go into the prototype first; they gate only T11, T12 and T13.

**Polish A: first run and Add a machine (R4-1, R4-3, R4-4, R4-7, R4-8, R4-6).** Files: `snap/setup/Setup.tsx`, `firstRunWords.ts`, `snap/machines/AddMachine.tsx`, `JoinSteps.tsx`, `joinTracker.ts`, `joinWords.ts`, `scanWords.ts`, `demo/proto/join.ts`, `look416-walk.mjs`, `look417-walk.mjs`.
1. The win-vm row says to open the link now and that the rest goes on by itself, with "Copy link" as its Next step. Verify: after Make the link, the row has the words and a working Copy.
2. Step 2 reads "N machines need you" until every row is Ready; the done line names only Ready machines. Verify: Turn on with two rows Needs you, then step 2 is not "✓ Done".
3. After a hand-off, the Add a machine wizard folds into the table: only the table and "Add another machine" show, and one wizard is open at a time. Drop "That is all my computers" or rename it. Verify at 393: the page is under 3 screens on Turn on's Review with three machines joining.
4. Labels for the range field and each Other ways radio. The demo passes a guest's first check when its Proxmox line was shown; `?check=fail` keeps the failing path.

**Polish B: Turn on placement and words (R4-2 per Q1, R4-5).** Files: `demo/proto/runnerModel.ts`, `plannedRunners.ts`, `firstJob.ts`, `snap/runnermodel/PoolOnReview.tsx`, `words.ts`, `snap/machines/Machines.tsx` (list words only), `snap/crsp/common/machines.tsx` (words only), `look418-walk.mjs`.
1. (If Q1 is a) A job whose machine is not Ready is placed on a Ready machine that can take it, with "(on Mini-PC (this PC) until docker-lxc is ready)". It moves when the machine is Ready. The spare sentence says what This PC does now. Verify: Turn on with docker-lxc Needs you, then the Linux rows read "runs on the pool" on Mini-PC.
2. Machine list words: "macOS: 2 fresh Tart VMs", "Windows: spare, takes jobs when the others are busy", and the guests' CI budget names the shared host.

Order: A and B can run at once. Size: setup 5 min, work 20 to 30 min each, then their own walks at 1300 and 393. Then I run one more short walk (round 4b) to confirm, then T11 to T13 launch.

## R4.9 Owner questions

**Q1. Jobs while their machine is still joining (placement, R4-2).** With Turn on before every machine is Ready, the plan keeps each job for its final machine, so 20 of 25 jobs wait for docker-lxc and win-vm. Meanwhile This PC, which is Ready and runs Linux containers and Windows, has no job.
- (a) Until a job's machine is Ready, the job runs on a Ready machine that can take it, here This PC. It moves by itself when its machine is Ready, and Done says "on Mini-PC (this PC) until docker-lxc is ready". The real repositories go green on the pool at once. (recommended)
- (b) Keep it as built: the jobs wait for their machine, This PC stays the spare, and only the test job and the macOS jobs run before the Proxmox fix.

**Q2. The leftover UX fixes: prototype first or straight into the port.**
- (a) One short prototype polish (R4.8, 2 agents, about 30 to 40 min). It gates only T11 to T13; T0 to T10 start now. (recommended: "UX prototype first")
- (b) Write R4-1 to R4-8 straight into the briefs of T11 to T13 and start everything now.

**Q3 (parked from round 1, Q4). Should crsp set the Proxmox options itself through the Proxmox API (a token for pve)?** It would save the one Proxmox visit, about 1.5 min, on a full setup of 10.5 to 11 min. It is a new feature and needs a credential.
- (a) Not now. Keep the one-visit line; add it after the port as its own task. (recommended)
- (b) Add it to the port as T6b.
