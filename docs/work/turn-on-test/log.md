# CRSP633 browser turn-on test (live console 127.0.0.1:8460, v0.1.61), 04-05 Dec 2026

Each entry: time UTC, step, what happened, issue id. Issues: T-n.

## Start state 23:48
- Setup > Pool setup: Machines 1 online; Runners "2 ready, 2 idle, 6 busy"; GitHub App installed (polling 15 s); Repositories "0 of 7 can run jobs, 3 not ready".
- Using the pool 3: moobable (needs a fix: "Checking that a browser starts"), padevia and shared-product-framework ("runs on GitHub only").
- Not using 4: comics-organizer, home-automation, lan-link, personal-finances-management. 4 public repos hidden (private only, D227 keep).

## Issues
- T-1 /setup/repos shows "Page not found" (old address typed by a user; prototype address list /setup/repos/<owner>/<repo>). Needs redirect or real page.
- T-2 Pool setup first paint shows only "Loading repositories" for ~2-3 s with an empty page.
- T-3 Runners tile "2 ready, 2 idle, 6 busy": counts do not add up (2 runners, 6 busy).
- T-4 Repository > Label > Runner map shows "none" for every repo, even moobable that uses the pool.
- T-5 Repositories tile "0 of 7 can run jobs" while 3 repos use the pool: nothing says why or what to do next.

## Repo 1: luis-mc/comics-organizer (repo id 1378816711)
- 23:49 Ticked it in "Not using the pool", Turn on 1 -> wizard Pick/Review/Apply/Done. Review took ~5 s ("Reading the repositories", empty page meanwhile).
- Review "Needs you, 3 fixes": Linux x64 [self-hosted, Linux, X64, crsp-home] 43 jobs Missing a runner "Add one on GameRoomPC"; Windows x64 [.., crsp-home] 8 jobs Missing a runner; [self-hosted, kvm] 1 job Missing a runner; Browsers layer "Adding layer" + Scan again; KVM layer Ready.
- Followed "Add this runner" (Linux) -> Add runners wizard prefilled Linux, GameRoomPC, persistent, 1, labels "self-hosted, linux, x64, crsp-home". Review -> Add 1 runner.
- 23:49 FAILED after ~30 s: "runner gameroompc-pool-3 was added but is failed: pool volumes failed (exit 1): chown: cannot read directory '/state/gameroompc-pool-4-r1313926251/externals/node20/...': Bad message; ... '/state/gameroompc-pool-4-r1378816711/_work/comics-organizer/...': Bad message; '/deps/layers/.apt/lists/partial': Permission denied; '/deps/layers/.apt/cache/archives/partial': Permission denied; changing ownership of '/deps/layers/browsers/1.65.1/root/usr/bin/mount|su|umount': Operation not permitted. It stays in Runners as failed; remove it there, fix the cause and add it again."

### Issues
- T-6 Review lists 43 job names inline ("+40" expands to a wall of text in the page text); fine visually folded, check the fold.
- T-7 Add runners Review step does not show the labels the runner gets (crsp-home was added silently from the repo's needs).
- T-8 BLOCKER Linux add on GameRoomPC fails: "pool volumes" step runs chown -R over the whole shared /state (other runners' state, incl. r1313926251, r1450712181) and /deps/layers (apt partial dirs root-only 700, setuid files in browsers layer). "Bad message" (EBADMSG) on 3 dirs in /state = damaged files on the volume. One bad file in another runner's state must never fail a new runner.
- T-9 The same raw error is shown 3 times (Command log, Problem box, Result list), Problem box is a wall of raw chown text; plain sentence + one next step needed (same as CRSP628 for Windows).
- T-10 Next step "remove it there, fix the cause and add it again": the user cannot know or fix "the cause" (chown inside crsp's own volumes). crsp must fix its own volumes or offer one button.
- T-11 Runner named gameroompc-pool-3 while gameroompc-pool-4 already exists (state dirs pool-4-r...): numbering reuse can collide with leftover state of an older pool-3.
- 23:53 Runners page: pool-3 "failed: could not be set up again" (real cause was chown); win-1 "failed: register service". Ticked pool-3 -> "Delete 1 runner" -> in-page confirm -> Delete. Row stayed 20 s with no busy state; gone only after reload.
- 23:54 Opened gameroompc-pool-1 (table says "✓ idle"): page says "Needs you: GitHub does not list this runner. Register again"; labels crsp-home, linux, self-hosted, x64. Register again -> "Could not register again. GitHub lists every registration of runner gameroompc-pool-1; there is nothing to register again".

### Issues
- T-12 Needs-you text says "Remove a failed runner with Remove"; the control is "Delete 1 runner" after ticking a row; no Remove in the row. Words differ (content rule).
- T-13 Failed state text "could not be set up again" hides the real reason (pool volumes chown).
- T-16 Delete: no busy/progress state on the row, list not updated by live updates; needs reload.
- T-17 Runners table shows pool-1/pool-2 "✓ idle" while their page says GitHub does not list them: two pages disagree; the Review says "Missing a runner" although both runners have exactly the wanted labels (crsp-home, linux, self-hosted, x64).
- T-19 Runner page contradicts itself: banner "GitHub does not list this runner" + its own button answers "GitHub lists every registration ... nothing to register again". Dead end for the user. Likely: pool runners register per repository (r<id>) only for repos with the pool on, so before turn-on there is no registration for comics-organizer; banner and Review must say "registers when you turn the pool on" (CRSP630 Part 1).
- T-18 Runner page shows Cancel/Save at the bottom with nothing edited.
- 23:55 Back to the turn-on Review (fixes "before or after" allowed). First click on "Turn on 1 repository" while the page said "Reading the workflow files" did nothing; second click worked.
- 23:56 Apply: turn on, save CRSP_RUNS_ON_LINUX / _WINDOWS / _WINDOWS_SMALL, "Adjust the pool runners ... about 25 s" took ~70 s at 67% with no change, then Read settings back. Done.
- 23:57 Done page: Linux row now "Ready, served by gameroompc-pool-1, gameroompc-pool-2" (so the Review's "Missing a runner" was false: CRSP630). Windows row "Ready, served by gameroompc-win-1" although win-1 is FAILED (register service). kvm row "Fixable: this system runners exist, but none carries kvm ... Open Switch to crsp runners". Browsers layer still "Adding layer".
- 23:58 Switch to crsp runners: shows a 17-file diff (runs-on: fromJSON(vars.CI_RUNS_ON) -> fromJSON(vars.CRSP_<JOB> || vars.CRSP_RUNS_ON_LINUX || vars.CI_RUNS_ON)). "Open the pull request" -> "Problem: Could not open the pull request. GitHub refused: a permission is missing". No name of the permission, no button to grant it.

### Issues
- T-20 "Turn on" is pressable while the Review is still reading; the first press is lost (no busy state, no message).
- T-21 Apply step "about 25 s" ran ~70 s; bar frozen at 67%; no live detail of what it waits on.
- T-22 BLOCKER-ish: Done page says Windows jobs "Ready" served by gameroompc-win-1, which is failed (register service). Jobs would queue forever. Needs-matcher must ignore failed/offline runners.
- T-23 Words: "this system runners exist, but none carries kvm" (broken sentence; name the system). kvm row offers "Switch to crsp runners" although the switch diff does not obviously route the kvm job; check that the PR fixes that row or say what will.
- T-24 BLOCKER Switch PR fails "a permission is missing": a PR that edits .github/workflows needs the App's Workflows write (and Contents + Pull requests write). Name the permission and give the grant button (D218 grant flow, CRSP607/CRSP632); Doctor should find it before the user presses.
- T-25 Done page repeats "Needs you" 3 times (Result, What now, the repo box) for one fix.
- 00:01 home-automation: Review 3 fixes (2x Linux "Missing a runner" labels self-hosted,linux,pool-main; ci-fallback "Can't tell"; dev-standards ubuntu-latest "Not served"; browsers "Adding layer"). Turned on. Done page stuck on "Loading what the repository needs" (>10 s); Pool setup list then says "CI_RUNS_ON asks for pool-main ...".
- 00:03 lan-link: same shape (labels pool-main "Missing a runner"; windows-latest "Not served"; ci-fallback "Can't tell"). Turned on; adjust step again ~60 s. Done: Linux row turns "Fixable".
- 00:05 personal-finances-management: Review shows only "GitHub-hosted ubuntu-latest: Not served". No Switch offered, no "Needs you". Turned on. Done page: "Done. The jobs ... run on the pool now", Runner online, Labels match.

### Issues
- T-26 Labels "self-hosted, linux, pool-main" (old pool label) reported "Missing a runner / Add this runner" though the fix is Switch to crsp runners (or a pool-main label); "Add this runner" would just add a runner that still lacks pool-main. Map old pool labels to the Switch fix.
- T-27 BLOCKER (false success): personal-finances-management Done says "jobs run on the pool now", "Labels match", but every job asks ubuntu-latest and runs on GitHub. Done must say "0 of 3 jobs use the pool; Switch to crsp runners to move them" and offer Switch (CRSP630 part 2).
- T-28 Done page "Loading what the repository needs" shows for >10 s after Apply; the table should come with the result.
- T-29 Same "Adjust the pool runners ... about 25 s" estimate runs 60-70 s every time (T-21 repeat); 4 repos x ~1 min one at a time.
- 00:24-00:30 Owner granted App Workflows/Contents/Pull requests write and accepted on the installation. Switch PRs opened from the console: comics-organizer #2022 (17 files), home-automation #6 (5 files), lan-link #25, personal-finances-management #1 (1 file).

### Issues
- T-30 After the grant, the first retry still said "a permission is missing" until the owner accepted the new permissions on the installation page; the console never said "accept the new permissions on GitHub" and gave no link.
- T-31 "Opening" press shows no progress for ~20 s; result "Pull request opened on ..." appears off-screen below the button (user must scroll to see it).
- T-32 personal-finances-management: Switch exists on the repo page but the turn-on Review/Done never offered it (CRSP630 part 2 again).
- 00:29-00:33 First switch-PR runs on the pool:
  - personal-finances-management #1: secrets/checks/audit fail "Multiple versions of pnpm specified" (pnpm/action-setup). main CI red since 2026-07-28 on GitHub-hosted too: repo issue, not pool.
  - home-automation #6: `pnpm audit --prod --audit-level=high` fails on new minimatch GHSA-cf2h-pxjq-68xw: repo dependency issue, not pool.
  - lan-link #25: (a) rust jobs: rustup "error: $HOME differs from euid-obtained home directory: you may be using sudo" ($HOME=/deps/<runner>/home, euid home /home/runner); (b) integration: "pool runner without pool-db-env or $HOME/db.env; the pool database is missing"; (c) packaged-program smoke fails (to read).

### Issues
- T-33 BLOCKER pool runner sets HOME to /deps/<runner>/home while the passwd home of the runner user is /home/runner; rustup refuses to run. Fix: make the runner user's passwd home match HOME (or set HOME to the passwd home and keep per-runner dirs elsewhere).
- T-34 Pool has no database service for repos whose CI expects the old pool's pool-db-env / $HOME/db.env (lan-link, likely home-automation). crsp's profile says "Starts no services"; the turn-on Review never warned. Needs a services feature or a Review row "this repo's jobs expect a database service".
- T-35 Console never showed these failures: the repo page still says "needs a fix" for unrelated rows; no "first runs on the pool failed" feedback.
- 00:40 T-33 -> CRSP642 (Sonnet). T-34 (pool DB service) needs a design decision: morning question.
- 01:45 T-36 comics-organizer #2022: pool-4 runner "not clean" (leftover _work/.../crates), crsp's Set up/Stop/Complete steps fail -> 5 Linux suites red. -> CRSP643. comics also uses pool-db-env (T-34).
- 04:08 T-37 GET /api/v1/github/repositories pending >60 s: repo page "Loading the repository" and Add runners "Reading machines" hang, no error. -> CRSP645. Blocks D232 (kvm runner via console) until fixed or the call recovers.
