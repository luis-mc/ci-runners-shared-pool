# LOOK255 report (G13, OPT-34)

Change: `.github/workflows/release.yml`. The 12 short packaging jobs (installers-unix x4, agent-installers x6, agent-pkg x2) become 2: `packages-ubuntu` (Controller deb+rpm for linux amd64/arm64, 6 agent archives + 2 agent debs) and `packages-macos` (Controller pkg x2, agent pkg x2). The MSI job stays on Windows. `publish` needs the two new jobs. Artifact names, contents and the publish asset counts (8 / 6 / 12 / 26 / 32) are unchanged. Signing step (SIGNING_ENABLED) is kept, now one keychain for both arches.

Also touched (needed, not in the G13 table): `scripts/ci/test_release_scripts.py` asserts job and artifact name strings of release.yml. Same assertions, same count (34 tests); the matrix-template strings became the 4 + 6 + 2 literal artifact names, and the publish needs list names the 2 new jobs. Nothing loosened.

## Before (M, run 48261227110 on main, 09 Dec, same method after)
12 jobs, 292 runner-s summed (macOS 119 s in 4 jobs, ubuntu 173 s in 8 jobs); every job is under 60 s so each bills 1 min: 12 billed min (4 macOS, 8 ubuntu).

## After (E)
2 jobs. Estimate: checkout, download and runner start paid once per job instead of 12 times: macOS about 90 s, ubuntu about 120 s, so about 2 billed min each = 4 billed min (about 8 min saved per push to main, of which about 2 macOS). CI will show it: the run of the first push to main after merge (job list "packages ubuntu", "packages macos"; compare with run 48261227110). Wall time: the packaging jobs run serially inside a job, still shorter than the 160-170 s MSI jobs, so publish is not delayed.

## Coverage proof
- Artifact names uploaded by release.yml, matrix-expanded, before and after: identical set of 18 (diff empty).
- pytest scripts/ci/test_release_scripts.py: 34 passed before and after.
- No spec/test skipped, no list or secret-scan file touched.
- D454: nothing removed; every package still built.

## Not provable before merge
release.yml runs on push to main, tags and workflow_dispatch only. A dispatch on this branch would run `publish` and replace the real `edge` pre-release (the publish step runs for any branch ref), so it was NOT run. Checks done instead: YAML parses, pytest above, artifact-name diff above. The first push-to-main run after merge is the proof (jobs `packages ubuntu` and `packages macos` green, `publish` finds 32 assets).
