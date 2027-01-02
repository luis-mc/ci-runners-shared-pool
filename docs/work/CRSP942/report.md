# CRSP947, CRSP942, CRSP943 report (2 Jan 2027)

READY. Branch `CRSP947-registry-activity` at `e9782d30`, draft PR #1205. Base `origin/main` `f1be029d` (RELEASE-205 merged in; conflicts resolved).

## Done
- CRSP947: registry spec line fixed; empty Images and Scans lists say when an image appears (new words in `next-version`).
- CRSP942: builds push to the registry (`RegistryRequest`, `ControllerCA`, labels, logged skips). Also fixed, not in the OPS151 report: nothing called `SetImageBuildPushState`, so a build record never got its push state.
- CRSP943: `machine.restart` audit row with boot time, 1 % memory tolerance, named hardware fields, expected-restart mark before reboot.

## Checks
- Branch gate on `e9782d30`: PASS (go test 6271 passed, 0 failed, 10 skipped; e2e `runners-images-doctor.spec.ts`).
- `docs_check.py`: 0 errors, 0 warnings (date check T2 skipped, shallow clone).
- No tests deleted.
- Draft PR: most CI jobs skip; `e2e (Playwright)` passed on `26283d1b`, queued on `e9782d30` when written.

## To know before merging
- Image keys change once: every machine rebuilds its image after the upgrade.
- Already built images are pushed only when next built; rebuilds are not pushed.
- The agent makes the key details itself, not from the repository profile; all images are `crsp/std/<base|rust-cross>`.
- Windows `wsl docker`: installing the controller CA is not supported.
- The brief asked for go1.27.4 (used); `go.mod` names toolchain 1.27.5.

## Not verified
- No real Docker engine, registry or machine; CA fetch and push over the controller's TLS not run end to end.
