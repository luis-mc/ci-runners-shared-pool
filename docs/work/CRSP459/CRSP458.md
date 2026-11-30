# CRSP458: console numbers and sample data agree on the real pool

Branch `CRSP458-console-real-numbers`. You own apps/controller-console and the read handlers it needs in apps/controller (only the ones named by what you find).
Seen by the owner on 29 Nov on a real pool (crsp 0.1.39/0.1.40):
1. Analytics > Suggestions lists `octo/app`, `octo/api` and `linux-box`: these are sample/demo names. Find where sample data enters a real pool's screen (fixture, demo mode, seed, fallback when the API returns empty). On a real pool no sample data is shown; an empty result shows the shared empty state with its content words. Sample data stays only where the design gallery/tests use it.
2. Overview says "No runner fits: 0" while Pool > Overview says 7. Find both computations; they must come from one source (one API field or one shared function) so the numbers always agree. Test with fixed data that both screens show the same number.
3. Routing labels list both `linux` and `Linux`. GitHub runner labels are case-insensitive: merge labels case-insensitively for display and matching (keep the first-seen or lowercase spelling; say which). Test it.
Spec: web-console feature spec lines for these screens; change notes. Checks before READY: console vitest, the e2e specs for analytics/overview/pool (`go tool task build` first) and Go tests for any handler you touched.
