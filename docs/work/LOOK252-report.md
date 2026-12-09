# LOOK252 report: OPT-6 Windows MSI in parallel (group G9)

Branch LOOK252-msi-parallel, base origin/main. Draft PR to main.

## Change
- `installer/controller/build.ps1`: new `-Also` (more MSIs from one exe, each in `v<version>` next to `-Out`, `<version>:fail` = FailAfterInstall) and `-SkipSetup`. Setup (licence page, genart, `dotnet tool restore`, 3 `wix extension add`) runs once; MSIs build with `ForEach-Object -Parallel`. No `-Also`: one MSI, as before.
- `scripts/lifecycle/fetch-packages.ps1`: one build.ps1 call for 0.9.0, 0.9.1 (fail), 0.0.9; previous-release download runs in a thread job beside the build.
- `.github/workflows/installer.yml`: one build step (x64: 0.1.0, 0.1.1, 0.0.9, 0.1.2 fail, 0.9.0; arm64: 0.1.0). The 0.9.0 build moved out of the tray-upgrade step into it (same MSI, same args).
- `lifecycle.yml`: call site unchanged (the script is the interface); no edit needed.
- README of installer/controller documents `-Also`.

## Coverage
Same MSIs (same versions, flags, defines), same smoke/upgrade/downgrade/rollback/extract/tray steps with the same inputs. No test, step or workflow removed. No D454 removal.

## Measurement (basis E from M)
No pwsh or dotnet in this sandbox, so no local before/after. Audit M per-build: 37-40 s each, 3 sequential builds + 3 setups.
- Estimate: lifecycle lane -70 s each (x64, arm64), installer msi amd64 -85 s: -3.9 Windows runner-min (7.8 billed).
- CI will show it: step "Build the MSIs from this branch and get the previous release" (lifecycle, was ~110-115 s of MSI build) and "Build the MSIs ..." in installer.yml (was 0.1.0 + upgrade/downgrade + 0.9.0 builds summed), compared with the last main run. Before/after numbers go in the PR body from the CI runs on this branch.

## Status
See PR body.
