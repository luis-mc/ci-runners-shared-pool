# LOOK245 report: CI pipeline shape (G1a: OPT-1, OPT-2)

Status: in progress. Release RELEASE-137. Source: LOOK243 audit (docs/work/LOOK243-report.md on origin/LOOK243-ci-test-audit).

## Plan
- OPT-1: `e2e-shards` and `image` become reusable workflows (`e2e-shards.yml`, `image-build.yml`), each called twice from ci.yml: the task-branch caller keeps `needs: lint, types`; the release caller does not.
- OPT-2: the llvm layer is stored on ghcr by key (`base-<arch>-llvm:<key>`), built by `base-image.yml`, looked up by the image job.

## Log
- toolchain set up per agent-common.md.
