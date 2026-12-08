# CRSP757 brief: a11y fails in CI shard 1 with the Bulletin palette (RELEASE-129, Sonnet, cloud)

Read docs/work/agent-common.md first, and apply it with these changes:
- The base is `CRSP724-integration` at head 0a8ed02d1, not CRSP590-integration.
- Your branch is `CRSP757-a11y-look-leak`. Open the draft PR to `CRSP724-integration`.

## What failed
CI run 47978157337, PR #921 (RELEASE-129), job "e2e shard 1":
- 64 tests in `e2e/tests/web-console/a11y.spec.ts:57` failed: "a11y dark: /help", then every "a11y light: ..." page after it. Each fails on colour contrast with Bulletin-look colours, foreground #0000aa on background #07071f in dark, and #44446a on #0000aa in light. The pages were drawn in the Bulletin look, not the look the test asked for.
- Every other shard passed.
- The previous CI run on head 5b9437f47 had no a11y failure.
- A full local run of the whole suite passed on this head 0a8ed02d1: 1254 tests with the gate's workers.
- So something leaks the look (layout or theme) into later a11y tests on CI: shard 1 runs 4 workers against one shared controller.

Changes since 5b9437f47 (CRSP756, see PR #923):
- spec changes in choice-align (runs in `current` and `bulletin`), pool-jobs, ux-jobs-rows and ux-look66;
- app changes: GitHub links built from html_url, loading headings on the Analytics suggestion pages, and the help sample address.

The shard's test order and its first failures are in `docs/work/CRSP757/ci-shard1.txt` on the notes branch. The ux-action-bar tests ran beside a11y.

## Find and fix the root cause
1. Find what carries the look between tests. Candidates:
   - a request that is not mocked and writes to the real controller (PUT or PATCH `/api/v1/me/preferences`, appearance settings), which later tests then read because they do not mock preferences;
   - state kept by the web server process;
   - a11y.spec reading the look from the server.
   Check which specs write the look and which tests read it unmocked. Reproduce if you can: run choice-align, ux-action-bar and a11y together with 4 workers, `--shard=1/16`, against the built binary, as CI does (see `.github/workflows` for the e2e job command and env).
2. Fix the root cause. Either a test must not write shared server state, or a11y must pin its look (mock preferences and the look in localStorage, as choice-align does). Prefer both if the leak is a test writing real state. Never skip, quarantine or loosen an a11y check, and never remove pages from it.
3. Run a11y.spec and the spec that leaked, together, several times with 4 workers.
Follow agent-common for spec files: put each changed spec's full text in the PR body under its path, and commit any app fix normally.

End: put READY or NOT READY in your report's Status line. Then, as agent-common says, remove docs/work in your last commit.
