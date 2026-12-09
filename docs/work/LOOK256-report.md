# LOOK256 report

Task: finish OPT-9 for the web console tests (apps/controller-console, vitest project `web`), follow-up of LOOK250 (PR #956).
Branch LOOK256-web-isolate, based on origin/LOOK250-vitest-isolate. Release RELEASE-137. Draft PR #961.

## Changes
- `apps/controller-console/src/testing/setup.ts`: the ui setup (restores window and prototype changes, timers, mocks, globals, storage, DOM, URL; React act flag per test; waits for lazy imports after each file), the existing `asyncUtilTimeout` 5 s, and a once-per-worker draw of every lazy layout (below).
- `apps/controller-console/vitest.config.ts`: `isolate: false`.
- Main cause (ImageProfile, needsStep, PublicRepositories, analytics/Overview): a layout other than Terminal is a lazy chunk (`packages/ui/src/layouts/lazy.tsx`). The first page drawn in it is drawn inside Terminal's frame; when the chunk arrives React throws the page away and draws it again inside the layout's own frame (after its ~300 ms reveal throttle). Elements a test took, and what it typed, are gone. With one jsdom per file this hit the first test of each file; with `isolate: false` the first draw of a layout in a worker lands in whichever test runs first. Fix: the setup draws every layout once per worker before the first test and waits for the swap.
- Test fixes, same assertions:
  - `repositories/ImageProfile.test.tsx`: the form copies the saved choice into its state in an effect after mount; a click that came before that effect ran was overwritten (the radio snapped back). `pane()` now lets that effect run (`await act(async () => {})`) before the test touches the form.
  - `analytics/Overview.test.tsx` (More fold): the summary counts label sets after the waits load; the pane is queried afresh in a `waitFor` until it says 2.
  - `analytics/range.test.tsx`: the "storage is blocked" test deleted `Storage.prototype.setItem`; it now puts back both original descriptors.
  - `shell/oneBreadcrumb.test.tsx`: the trail of a chunk-loaded page (`/analytics/tests`) is awaited with `waitFor`.
  - `repositories/PublicRepositories.test.tsx` (3 tests): `findByRole('alert')` took a different alert under some orders (not identified further); the tests now take the alert that carries the problem text.
  - `crsp/pool/jobs/JobsHistoryPage.test.tsx`: the focus check asks for the search box afresh each time.
  - `repositories/needsStep.test.tsx` needed no edit: the layout draw in the setup fixed it.
- No assertion changed, no test skipped, renamed, moved or quarantined; no known list touched.
- Not changed: the page's own effect in `ImageProfile.tsx` (`useEffect(() => setValue(c.chosen), ...)`), which makes the first-click overwrite possible for a very fast user. Not a test problem; owner may want a follow-up.

## Numbers (same machine, Node 24, `vitest run` in apps/controller-console)
| | Before (isolate true) | After (isolate false) |
|---|---|---|
| Tests | 1934 | 1934 |
| Time | 114 s, 119 s | 27-32 s (28.3 s median of 10) |

The task text says 1913; this branch head has 1934 tests before and after.

## Proof runs (final head)
- 10 plain runs: all green, 1934 tests each (27.9-31.7 s).
- 8 `--sequence.shuffle` runs: all green.
- 70 fixed-seed shuffle runs (seeds 1-70) found three more races on the way (PublicRepositories, JobsHistory, Overview); after the fixes all seeds 1-70 pass.
