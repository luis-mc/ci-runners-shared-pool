```delivery
task: CRSP635 Linux runner add on a Windows machine no longer chowns the whole shared pool volumes; damaged runner state is set aside; one plain error + one button (T-8..T-11 of CRSP633)
branch: CRSP635-pool-volume-scope off origin/main, draft PR into main
eta: setup 10 + code 60 (container backend, 2 scripts, runners naming, console) + tests 30 + checks 20 = ~2 h from start
```

# CRSP634 plan: "pool volumes" step fails a Linux add on a Windows machine

Source: CRSP633 browser test log (`docs/work/turn-on-test/log.md`, T-8..T-11). Code read at origin/main f72f9bc.
STEP ZERO for the implementer: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it, but branch off **origin/main** (not CRSP590-integration) and open the draft PR into **main**.

## 1. Root cause (exact code path)

```
runners.Service.addPoolRunner                       apps/controller/internal/runners/pool.go:70
 -> SyncPoolRegistrations -> addRegistration (name <parent>-r<repoId>, pool.go:55)
  -> container.Backend.StartPersistent              internal/backend/container/persistent.go:~108
   -> ensurePersistentPool                          persistent.go:~170
      pool exists -> repairPersistentVolumes()      persistent.go:~210   (EVERY add, no check)
         -> b.step("pool volumes", ownVolumesArgs(image, uid))
            = docker run --rm --user 0:0 --cap-drop ALL --cap-add CHOWN ... chown -R uid:uid /state /deps
```

- RELEASE-104 / CRSP597 (commit 6396e47) changed `ownVolumesArgs` from `chown uid:uid /state /deps` (two top folders) to `chown -R`. The same args are used by three callers: `ensurePersistentPool` (new pool, and unconditional repair of an existing pool on **every** runner add / PreparePool), `HealPersistentVolumes` (5-min loop, only when top owner is wrong) and `swap` in refresh.go (uid change).
- So adding one runner walks every file of every other runner (`/state/<name>`: runner copy, `_work`, `_diag`) and every shared layer (`/deps/layers/...`). Any unreadable or unchangeable file anywhere fails the add: chown exits 1 and `b.step` turns it into `pool volumes failed (exit 1): <stderr>`, which `addPoolRunner` (pool.go:95) wraps into "was added but is failed".
- Nothing needed it: the volume owner did not change (same `Config.User`); `repairPersistentVolumes` never checks before it acts.

## 2. Why each error happens

| Error | Where | Why |
|---|---|---|
| `Bad message` (EBADMSG) | `/state/gameroompc-pool-4-r1313926251/externals/node20/...`, `/state/gameroompc-pool-4-r1378816711/_work/...` | Docker Desktop keeps named volumes on the ext4 disk of its WSL2 VM (a .vhdx), not on virtiofs or overlay. ext4 returns EBADMSG (EFSBADCRC) when a directory/inode metadata checksum fails: the disk image was damaged, typically by a host crash, power loss, sleep, or a forced WSL/Docker stop during writes. It is real on-disk damage in **other runners'** folders; crsp cannot fsck it from a container. |
| `Permission denied` on `/deps/layers/.apt/lists/partial`, `.../cache/archives/partial` | apt cache of add-layer.sh | apt creates `partial/` as mode 0700, owned by the pool uid (add-layer.sh runs as the pool user, `APT::Sandbox::User=`). The one-shot chown runs as uid 0 but with **only** CAP_CHOWN (no CAP_DAC_READ_SEARCH / DAC_OVERRIDE), so root cannot open a 0700 dir it does not own. Not "root-only": owner-only. |
| `Operation not permitted` on `/deps/layers/browsers/1.65.1/root/usr/bin/mount|su|umount` | browsers layer unpacked by `dpkg-deb -x` | These are setuid binaries from the .debs. chown of a setuid file must also clear the setuid bit, a mode change that needs CAP_FOWNER/CAP_FSETID, which the one-shot container drops (most likely cause; the implementer confirms in the container test). The layer never needs setuid: every runner runs with `no-new-privileges`. |

Rule broken: one bad file in another runner's state, or in a shared layer, must never fail a new runner.

## 3. Ownership model (target)

- `/state` and `/deps` top folders, `/state/bin`, `/state/runners.d`, `/state/busy`: owned by the pool uid; fixed **non-recursively**.
- `/state/<runner>` and `/deps/<runner>`: owned by that runner's (= the pool) uid. Recursive chown is allowed **only on one runner's own two folders**, and only when their top owner is wrong.
- `/deps/layers/**`: written only by add-layer.sh as the pool user; read-only for runners in practice. Never `chown -R` on an add or in the heal loop. Setuid/setgid bits are stripped when a layer is unpacked.
- A uid change (swap, CRSP597) re-owns per runner folder, one by one; a failure on one folder is reported and set aside (section 4), never fails the swap. Layers whose owner is wrong after a uid change are marked for a fresh add (layer-state reports "needs add"), not chowned.
- No new capabilities on the one-shot container. It stays: `--rm --network none --read-only --cap-drop ALL --cap-add CHOWN --security-opt no-new-privileges --user 0:0`.

## 4. Damaged state: detect and heal

- New script `images/persistent/check-runner.sh NAME` (runs in the pool container as the pool user): `find "$STATE/$n" "$DEPS/$n" -xdev >/dev/null 2>err`; if `err` has `Bad message`, `Structure needs cleaning` or `Input/output error`, the runner's state is damaged. Prints `OK|NAME` or `DAMAGED|NAME|<first error, path relative to the volume>`.
- Set aside: `mv "$STATE/$n" "$STATE/.damaged/$n.<utc stamp>"` and same for `$DEPS/$n` into `$DEPS/.damaged/` (rename only needs the healthy parent dir; deleting damaged trees may fail, so never `rm -rf` them). Remove `runners.d/$n.env`; leave a `runners.d/$n.lost` reason "its files were damaged and were set aside" so the existing R5.152 path re-registers it with a fresh folder.
- Only an **idle or stopped** runner is set aside (busy file absent, no worker); a busy one is retried on the next pass. A job is never cut.
- When: (a) on add/re-register, for the runner's own name, before add-runner.sh (covers leftover state, T-11); (b) when the pool volume step meets an error on a runner folder (section 5 script reports the name); (c) on the Repair button (section 6) for every runner folder.
- Not in the 5-minute heal loop (full tree walk too costly); the heal loop keeps only the cheap top-owner check.
- Each set-aside writes one audit row `runner.state_set_aside` (machine, runner name, reason, set-aside path) and an Info log line. `.damaged/` sizes are listed in report.sh output (new 4th field optional) so a later task can offer "Delete set-aside folders"; out of scope here.
- `report.sh`, `list.sh`, `layers-sync.sh`, `pool-supervisor.sh` must skip `.damaged` (they iterate `runners.d`, check; the `$STATE/*` globs skip dot-names by default; verify).

## 5. Fix list for CRSP635 (in order)

1. **Scoped owner step** (`internal/backend/container/persistent.go`, new `images/persistent/own-volumes.sh` embedded via images.FS, add to `persistentFiles` only if needed inside the pool; the one-shot can `sh -c` the embedded body passed on stdin):
   - Replace `ownVolumesArgs(image, uid)` with `ownVolumesArgs(image, uid, runners []string)` that runs a script: `chown uid:uid /state /deps` (top only); then for each name in `runners` (empty = every dir under /state and /deps except `bin runners.d busy layers .damaged`): if `stat -c %u` of the top differs, `chown -R uid:uid /state/<n> /deps/<n>`; on failure print `FAILED|<n>|<first stderr line>` and go on. Exit 0 unless the top-level chown fails. `/deps/layers` is only `chown uid:uid` non-recursive.
   - Controller reads the `FAILED|` lines: each name goes to check-runner/set-aside (section 4) and an audit row; the step never fails for them.
2. **Check before act**: `repairPersistentVolumes` (every add) first runs the cheap `stat -c %u /state /deps` (as `HealPersistentVolumes` does; share one helper). Same owner: do nothing. Wrong owner: run step 1 scoped to all runner folders. On add, also run step 1 scoped to **only the runner being added** when its folder exists with a wrong owner.
3. **swap** (`refresh.go:~170`) uses the same scoped script for a uid change; keep CRSP597 behaviour (runner folders go to the new uid) and its tests green.
4. **Layers**: `add-layer.sh` strips setuid/setgid after unpack (`find "$tmp/root" -perm /6000 -type f -exec chmod ug-s {} +`); `layer-state.sh` reports a layer whose owner is not the pool uid as needing a fresh add. Never chown -R layers.
5. **Damaged state** (section 4): `check-runner.sh`, set-aside in the backend (`SetAsidePersistent(ctx, name) (reason string, err error)`), call sites in `StartPersistent` (before register) and after step 1 `FAILED|` lines; audit `runner.state_set_aside` in `runners` (backend returns the facts; the service writes the audit row).
6. **T-11 naming** (`internal/runners/service.go freeName`): a new pool runner never takes a number whose state may still be on the machine. Taken names = DB records **plus** parents of folders the backend reports (`/state/<parent>-r<id>` / `-g-<org>` stripped back to `<parent>`), via a new optional backend method `PersistentFolders(ctx) ([]string, error)` (ls of /state, dot-names and `bin runners.d busy` skipped). Machine unreachable: fall back to DB-only plus the highest number ever seen on the machine (store-free: `max(n)+1` over DB names, not the first gap). Also add-runner.sh: a **fresh** registration (new flag arg `new=1` from the controller on first add of a record) that finds an existing `$STATE/$name` moves it to `.damaged/` as `leftover` instead of reusing it.
7. **Wizard error (T-9/T-10)** (`apps/controller-console/src/screens/runners/AddRunners.tsx`, `kinds.ts`):
   - Reuse `plainProblem()` from CRSP628 if it is on main at branch time; otherwise add it (same shape) and note the overlap in the PR body.
   - Map the "pool volumes" failure to one sentence: "crsp could not prepare its storage for Linux runners on <machine>." Set-aside result (success path, note tone): "Some files of runner <name> were damaged. crsp set them aside and started it clean."
   - Problem box: that sentence + one button **"Repair and try again"**: it removes the failed runner record (existing remove API), then re-applies the same plan; the repair itself is the add (steps 1-5 make it self-healing). No new API unless the existing calls cannot do it; if a new endpoint is needed, add it to the OpenAPI spec and regenerate (never hand-edit gen files).
   - Raw text only in the Command log; the Result list shows "failed" + the plain sentence, not the raw stderr. Drop "remove it, fix the cause, then add it again" from both AddRunners.tsx:569 and pool.go:95 (server text: "runner X was added but is failed: <plain reason>").
   - New words in `docs/design-system/next-version` content.md with a CHANGES entry; shared wizard part only, no app CSS.
8. **Docs**: runners spec, new IDs from R5.198 (scoped owner step; damaged state set aside; never reuse a runner number with leftover state; plain add failure + Repair and try again). Change note `docs_fold.py note --doc features/runners --task CRSP635 --change minor`. Update the CRSP597 sentence in the spec that says "volumes chowned recursively".

## 6. Test plan

Unit (Go, fakes; `go test -race ./apps/controller/internal/backend/container/... ./apps/controller/internal/runners/... ./images/...`):
- `fake_test.go` already records `chowned`/`chownRecursive`: extend to record the scope (names). Replace `TestOwnVolumesIsOneShotWithOnlyChown` assert: still one-shot, only CHOWN, no `-R` over `/state` or `/deps` as a whole.
- Add with existing pool, same owner: no one-shot chown runs at all.
- Add with wrong top owner: scoped run over runner folders; a `FAILED|pool-4-r1|Bad message` line does not fail the add, triggers set-aside, writes `runner.state_set_aside` audit.
- Layers never in a recursive scope (assert args/script input never names `/deps/layers` with -R).
- swap with uid change: runner folders re-owned (CRSP597 tests still green, adjusted to scoped form); same uid: nothing.
- `HealPersistentVolumes`: right owner no-op; wrong owner scoped repair.
- `freeName`: DB has pool-4, backend reports folders `box-pool-3-r9` -> next name is pool-5; backend down -> max+1.
- Shell scripts (`images/persistent_test.go` style with `CRSP_STATE_DIR`/`CRSP_DEPS_DIR` temp dirs): own-volumes.sh with a fake `chown`/`stat` on PATH that fails for one dir -> `FAILED|` line, exit 0; check-runner.sh with a fake `find` that prints "Bad message" -> DAMAGED and the folder moved to `.damaged/`; busy runner not moved; add-runner.sh `new=1` with leftover dir -> moved aside, fresh copy; add-layer.sh strips setuid (temp file with 4755).
- Console vitest: AddRunners failed state shows the plain sentence once, raw text only in Command log, one "Repair and try again" button that is disabled and says so while it runs.

Container level (CI has Docker in the `ci.yml` base-image job): add a step after "docker build base image": create two named volumes, as root plant `/state/x-r1/a` owned by 1001 with a 0700 dir and a setuid file in `/deps/layers/browsers/1/root/usr/bin/su`, then run the new one-shot args with uid 1001 and assert exit 0, `/state/x-r1` owned 1001, setuid file untouched. EBADMSG cannot be made in CI; it is covered by the fake-find unit test. Mark the step as the confirmation of the setuid EPERM cause (section 2). Agents do not run Docker locally (agent-common); CI runs it.

e2e: if AddRunners failed-state spec changes, put the spec text in the PR body (agent-common 28 Nov rule), do not commit it.

## 7. Risks and what must not change

- Must not change: volume names, `PersistentRunArgs` (user, caps, read-only root, CheckRunArgs), the one-shot container's cap set (no new caps), registration token on stdin only, `--replace` never `--ephemeral`, a job is never cut (set-aside only for idle/stopped runners), CRSP628 Windows service behaviour.
- CRSP597 intent must survive: after a uid change every runner folder belongs to the new uid. Risk: scoped walk misses a folder name -> enumerate from `ls -A` minus the fixed skip list, test it.
- Never `rm -rf` a damaged tree (can hang or fail on a broken fs); rename only. `.damaged` grows: report its size (follow-up task for deleting).
- Moving a runner's folder aside drops its registration files: the R5.152 `.lost` re-register path must fire; test that the controller re-registers it on the next sync.
- Repo is public: plan text and PR body name no host paths beyond the volume paths already in code, no tokens.
- Damaged Docker Desktop disk may spread; crsp cannot repair the ext4 image. Out of scope: a Doctor check that counts EBADMSG set-asides and tells the owner in plain words that the Docker Desktop disk has damage (follow-up; the owner rule forbids terminal steps, so it would need a product action, e.g. "Reset Linux runner storage").
- Overlap: CRSP628 also edits AddRunners.tsx / kinds.ts; rebase on main before the PR and keep one `plainProblem()`.

## Final message for CRSP635

READY or NOT READY, head sha, PR number, tests with results, whether the container step confirmed the setuid EPERM cause.
