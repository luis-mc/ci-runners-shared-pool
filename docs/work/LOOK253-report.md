# LOOK253 report: G10 small workflows (OPT-15, OPT-26, OPT-27)

Release: RELEASE-137. Branch LOOK253-small-workflows, draft PR to main. Rules: D448, D451, D454.

## Result

| Item | Done | Why |
|---|---|---|
| OPT-15 | yes | proven duplicate (map first, delete second) |
| OPT-26 | kept, not removed | not a proven duplicate (D454) |
| OPT-27 | kept, not removed | the same checks do not run on every run of website.yml (D454) |

## OPT-15 (measured)

Before (step "Window unit tests (TRAY7)", 3 successful tray-smoke PR runs of 8 Dec, runner seconds):
ubuntu 7, 8, 7; windows 35, 49, 37; macos 30, 12, 11. Mean per run: ubuntu 7.3 + windows 40.3 + macos 17.7 = 65 s, about 1.1 runner-min (audit: 1.0).
After: step removed, 0 s. CI shows it as the missing step in the next tray-smoke run, and the three legs end sooner.

Map first (`area_select.py` on one path of each tray-smoke trigger; go-race and test-os must both be true):

| tray-smoke trigger | before | after |
|---|---|---|
| apps/controller/internal/tray/** | go-race, test-os | same |
| apps/controller/internal/updatewindow/** | go-race, test-os | same |
| apps/controller/cmd/crsp/** | go-race, test-os | same |
| packaging/autostart/** | go-race, test-os (area `installer`, `packaging/**`) | same; no entry added, already mapped |
| packages/ui/src/tokens.css | NOT mapped (area `web`: types, web-tests, build, image, e2e) | go-race, test-os: added to area `go` |
| .github/workflows/tray-smoke.yml | run_everything | same |

tokens.css is read by `updatewindow/art_test.go`, so it was the one gap. Cost of closing it: a tokens.css-only PR now also runs go-race, test-os, go_win_lint (more checks, none fewer; D448).

The identical check elsewhere, on every run of the same trigger:
- `./apps/controller/internal/tray` and `./apps/controller/internal/updatewindow` are both in the list `scripts/ci/go-os-packages.mjs` prints (OS files `_windows`, `_other`, `_unix`), so `test-os` runs them with `bash scripts/ci/go-test.sh` on windows-latest and macos-latest (ci.yml:566-591).
- go-race runs every package on Linux with `-race` (ci.yml:452, 461): the same tests, stricter.
- The quarantine list (`.delivery/quarantine.json`) is empty, so go-test.sh skips no test.
- Differences, none loosening: go-test.sh has no `-count=1` (the Go test cache replays only when the files and env a test read are unchanged, tokens.css included); `-timeout 10s`/`60s` per package binary, where tray-smoke had none; tray-smoke built Windows with CGO off, test-os uses the runner default.

Kept in tray-smoke: build, all smoke steps, layout check, window-opens-once, screenshots.

## OPT-26 (kept)

- `windows-msi-check.yml`: every step after the gate has `if: present == 'true'`, and `scripts/delivery/windows-build-tools.json` is absent, so the job runs no check today. But it is the wired hook for the Wine MSI build (CRSP17), and it is cited by docs/features/operations/spec.md R5.89. No other workflow runs a Wine MSI build, so it is not a duplicate: D454 says keep. Owner options: restore the tools file, or say "delete it" and a follow-up removes the file, the spec lines and the registry row.
- `package-windows.yml`: `workflow_dispatch` only, so it costs 0 runner-min on any CI run; `artifact-prune.yml` (not a G10 file) names it in `--hold-workflow package-windows.yml`. Not a duplicate; kept.
- Saving not taken: 0.2 runner-min.

## OPT-27 (kept)

website.yml triggers on `apps/web/**`, `docs/**`, `packages/ui/**` and no draft filter. ci.yml (`pnpm -r lint`, `pnpm run typecheck`, `pnpm exec vitest run` = all projects incl. `site`) covers `apps/web/**` and `packages/ui/**` but:
- `docs/**` only: area_select gives mode `none` (only lint runs). The site unit tests (docs publishing, link check) and web typecheck would run nowhere.
- a draft PR: ci.yml jobs skip drafts, website.yml runs.
So the three commands are not a duplicate on every run. Kept. Saving not taken: 0.15 runner-min. A safe form (skip only on a non-draft PR with no docs/** change) needs a diff step that costs about what it saves.

## Coverage

No test, assertion or spec changed. Go test count unchanged (no Go file touched). `scripts/ci/test_ci_areas.py` 20 passed; `ci_areas_check.py` OK.
Docs: none, CI speed-up (no guide describes the removed step; agent-delivery-details.md names tray-smoke only for the draft rule and the gate).
