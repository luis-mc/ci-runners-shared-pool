# CRSP520: Chromium system libraries in the Linux pool image (X)

Branch `CRSP520-integration`, base `origin/main`, draft pull request. Read `AGENTS.md`, `common.md`, and `docs/features/runners/spec.md` R5.44 and R5.49 first. Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each in the pull request body. No local Docker in the sandbox: you cannot build the image; build it by reasoning and by the CI job that already builds images.

## Proven defect

On the owner's pool (Ubuntu 24.04 image, container `crsp-persistent-pool`) a Playwright job fails every browser test within 1 ms: `browserType.launch ... chrome-headless-shell: error while loading shared libraries: libglib-2.0.so.0`. `ldd` on the binary in `/deps/<runner>/playwright/chromium_headless_shell-1243/...` lists as not found: libglib-2.0, libgobject-2.0, libgio-2.0, libnspr4, libnss3, libnssutil3, libatk-1.0, libatk-bridge-2.0, libdbus-1, libX11, libXcomposite, libXdamage and more. `/dev/shm` is 64 MB. The browsers layer (`images/layers/browsers`) is meant to ship these libraries (R5.44) and did not reach this image, or the pool image is built without the layer, or the libraries are not in the list for the Playwright version in use.

## Build

1. Find why: is the `browsers` layer part of the default pool image? Does `PLAYWRIGHT_BROWSERS_PATH` in the container point to `/deps/...` (runner-downloaded) while the layer installs to `/opt/crsp/browsers`? Write the finding in the pull request body.
2. Make every Linux pool image that serves runners carry the system libraries Chromium and Firefox need for the pinned Playwright version (use Playwright's own dependency list for that version, in the layer's Dockerfile, with the `apt` packages for Ubuntu 24.04). Libraries live in the image, so a browser the job downloads itself still starts.
3. A test that fails when a library is missing: a script or Go test that runs `ldd` on the Playwright browser binary (if present) and fails on `not found`, run in the image build job; and a Doctor check on the Linux pool ("Browsers can start") that runs the same `ldd` inside the pool container and says what is missing and the one action to fix it (rebuild the image, from the console). Words in `docs/design-system/next-version/content.md` first, with a `CHANGES` entry.
4. Set the pool container's shared memory to at least 1 GB (`--shm-size`) in the pool start, because Chromium crashes on 64 MB under load. Check where the pool start builds its docker arguments; change it there with a unit test.
5. The console's image rebuild flow must pick the change up (a rebuild with drain, R5.35). Do not add a new step; say in the pull request which existing action the owner presses.
6. Docs: `docs/features/runners/spec.md` (R5.44 text and the test table), change note via `docs_fold.py note`, `docs_check.py` green.

## Acceptance

Tests as above; the image build job green in branch CI; no list entry added to a known list. Report in the pull request body: finding, changed files, tests with results, what the owner does after release (rebuild the pool image from the console), not done. Final answer: READY or NOT READY, pull request number, head sha.
