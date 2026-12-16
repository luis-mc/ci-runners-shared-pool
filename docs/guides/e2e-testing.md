# Writing and running the e2e specs

How the Playwright specs in `e2e/tests/` are written so they do not flake, and how to run them in an agent sandbox. The specs run against the built binary `bin/crsp`, which serves the embedded console over HTTPS.

## 1. Run them

1. Build the binary: `pnpm --filter controller-console build && node scripts/ci/embed-web.mjs && CGO_ENABLED=0 go build -trimpath -o bin/crsp ./apps/controller/cmd/crsp`.
2. Have the browser Playwright wants. Where `pnpm exec playwright install chromium` cannot download (an agent sandbox), link the browsers that are already in `/opt/pw-browsers` to the build the lockfile wants: `cd /opt/pw-browsers && ln -sfn chromium_headless_shell-<have> chromium_headless_shell-<want> && ln -sfn chromium-<have> chromium-<want>`.
3. `CI=true pnpm exec playwright test <spec> --trace off`. To prove a spec is steady: `--repeat-each 20` and read `0 failed`. Retries stay 0.

## 2. The rules

- A test waits on a state of the page, never on time. No `waitForTimeout`, no sleep, no `networkidle`.
- Retries are 0. A spec is never skipped, quarantined or added to a known list to get green; a flaky spec is fixed.
- A measure that depends on a scroll, a resize or a click is one page call with the action: do the action, wait inside the page until it has settled, read. Two calls leave a gap in which the page moves (CRSP795, OPS131).

## 3. The page-ready signal

`<html data-page-ready="true">` means the page has finished its first load: its data, or its empty or failed words, are drawn and no loading part is shown. `"false"` means a first load or a loading part is still there (web-console R6.16). The app sets it in `apps/controller-console/src/api/pageReady.ts`; there is no timer in it.

- `pageReady(page, loading = false)` in `e2e/tests/web-console/ux-guards.ts` waits for it. `settle()` calls it, so every spec that opens a page with `openRoute` or `settle` already waits on it.
- For the loading state (a data call that never answers, `state: 'loading'`) the page is at rest once the signal is present and its one first level heading is shown; `pageReady(page, true)` waits for exactly that.
- A spec that drives the page itself waits with `page.locator('html[data-page-ready="true"]').waitFor({ state: 'attached' })`, not with `waitForLoadState('networkidle')`.

## 4. Scroll and measure

`installScrollSettled(page)` puts `window.__crspScrollSettled(fraction)` on the open page. It scrolls to the fraction of the page and returns when the scroll position, the page height and the window height have not changed for two drawn frames. Await it at the top of the `evaluate` that measures, so scroll, settle and reading are one call. `stickyWalk` and `ux-action-bar.spec.ts` do this; a new spec that measures after a scroll does the same.

## Changes

See `docs/features/web-console/changes/OPS131.md` for the change note of the signal and the helpers.
