# LOOK251: OPT-21 (G8) build.yml `targets` + `upload` inputs

Files: `.github/workflows/build.yml`, `.github/workflows/installer-unix.yml` only.

## Change
- build.yml: new inputs `targets` and `upload` (JSON array strings of `<os>-<arch>`; default all six, so ci.yml and release.yml are unchanged). `binary` job `if` runs a leg only when it is in `targets`; the artifact upload step only when it is in `upload`.
- installer-unix.yml passes `targets` and `upload` = linux-amd64, darwin-arm64 (the only two its jobs download: `installer-bin-linux-amd64`, `installer-bin-darwin-arm64`; grep finds no other `installer-bin-` user).
- The G1b caller in ci.yml (`upload` = `crsp-linux-*` only) is NOT in this group; defaults keep ci.yml uploading all six.

## Before / after (M, same method: job durations from the Actions API of two successful installer-unix runs, 8 Dec)
Legs dropped: linux-arm64, windows-amd64, windows-arm64, darwin-amd64.
| run | seconds of the 4 dropped legs |
|---|---|
| 48161697434 | 110+88+110+54 = 362 s = 6.0 min |
| 48153702382 | 105+91+115+117 = 428 s = 7.1 min |
Before: 6.0 to 7.1 runner-min (mean 6.6; audit 6.7). After: 0 on installer-unix. Wall clock unchanged (legs ran parallel). CI will show it: the build matrix on the installer-unix run lists 4 legs skipped.

## D454 proof (compile check of the 4 dropped targets still runs elsewhere)
installer-unix triggers: `installer/controller/linux/**`, `installer/controller/macos/**`, `installer/agent/**`, `apps/controller/cmd/crsp/**`, `scripts/delivery/tools.json`, `.github/workflows/installer-unix.yml`.
ci-areas.json mapping: `installer/**` -> area installer (job build); `apps/controller/cmd/**` -> area go (job build); `scripts/delivery/**` and `.github/**` -> run_everything. So on every such change ci.yml `build` (build.yml, all six targets, same `go build` line) runs. Same check, same source, runs elsewhere on every run. Caveat: ci.yml carry may reuse an earlier proof for unchanged build inputs, and a build.yml change forces a re-run (carry_adjust.py).

## Coverage
No test or suite touched. Same build step and flags per target; only legs unused by installer-unix are skipped there.

## Proof
- First CI try failed at parse: a job-level `if` cannot read `matrix`. Fixed: the `web` job now builds the matrix (`plan` step, jq filter over the six legs) and `binary` uses `fromJSON(needs.web.outputs.matrix)`; the upload step is `if: matrix.upload`.
- installer-unix run 48267685668 (workflow_dispatch on this branch, head f7e6c383): success. Matrix had only linux-amd64 and darwin-arm64; deb, rpm, agent deb and macos pkg smokes passed. Build legs: 55 s + 155 s (before: six legs, 362 to 428 s of extra legs). After: 0 min for the four dropped legs.
- Defaults (all six) used by ci.yml and release.yml: jq filter checked locally with all six (6 legs, all upload), two (2), and upload subset (upload flag false for darwin). ci.yml run 48268624470 on this branch: all six build legs success.
- Note: main's generated docs files are CRLF and the pre-push hook builds LF, so the branch carries regenerated docs files (line endings only; no content).
