# CRSP657: the repository list still hung on v0.1.63

## Real cause
CRSP645 only bounded the GitHub sync of a first listing. With rows stored, `refresh()` already answered without GitHub; the hang was in building the rows:

- `apps/controller/internal/repos/service.go:513` (`viewWith`): every list row calls `NeedsSummary`, which went `Needs` -> `needsMatched` -> `fillLayers` (`internal/repos/layers.go:185`) -> `poollayers.Service.Status` (`internal/poollayers/service.go:406`).
- `Status` asks each machine's agent over the agent link: `readState` (a pool layer step with a 2 min timeout + 1 min wait), `Rebuild.Built` (same), and even starts `Repair` steps. A repository with a layer need (e.g. Playwright browsers) makes every list call wait for agents, for minutes per row, and the call has no deadline.
- That is why `?limit=5`, `?pool=on&limit=5` and `?pool=on&limit=100` all hung, while `/api/v1/runners` answered in 5 ms.
- The Add runners page (`/setup/runners/add`) reads machines and repositories with its own loader in `AddRunners.tsx`, not `useLoad`, so the CRSP645 30 s deadline never applied there. It stayed on "Reading machines".

Proof: `TestRepositoryListNeverWaitsOnGitHubOrAgents` (GitHub and agents never answer) passes in about 1 s with the fix. With the old summary path it hangs until the test is killed at 120 s.

## Fix
- List rows never ask an agent. `NeedsSummary` uses `needsMatchedWith(cached=true)`, and `fillLayers` reads the last layer state from the new `layerStates` cache (`internal/repos/layerstate.go`). When that state is missing or older than 30 s, one read per layer and machine set starts beside the list, bounded to 5 min. A layer never read yet shows off, the same as a failed read before. A live read (needs page, add layer) updates the cache.
- No list waits for GitHub or for a running sync. `refresh()` always starts the sync beside the call. A first listing with nothing stored answers at once: `stale: true` with no reason. A failed sync gives its reason on the next read. `firstListWait` is gone.
- Console: new `withDeadline` in `api/hooks.ts`, at the same 30 s as `useLoad`. Add runners' first read (machines, repositories, stored plan) uses it, and Try again reads again. The Repositories GitHub-return refresh uses it. `allRepositories` passes the abort signal. While the list is stale with no reason, Repositories shows "Reading the list from GitHub." and reads again every 3 s.

## Tests
- `go test -race` on internal/api, internal/repos, internal/poollayers and cmd/crsp: all pass.
- vitest on src/api, src/screens/runners and src/screens/repositories: 34 files, 298 tests, all pass. New: withDeadline (2 tests), the AddRunners deadline and Try again, and the Repositories sync re-read.
- docs_check --strict (dev-standards db9a623): 0 errors, 0 warnings.

## For the owner
- In the API test harness, `h.do` on a list now reads again once a running sync ends, like the console does. Timed tests use `h.doNow`.
- e2e specs that expect rows on the very first listing after install now get an empty stale answer first. The page polls, so they should pass, but I could not run e2e here.
