# CRSP438 performance audit: CRSP console and controller

Date 2026-11-29. Read only. Live target http://127.0.0.1:8460/ (unauthenticated GET and HEAD only).

Runtime and rendering map. The controller is one long-lived Go process (`apps/controller/cmd/crsp/main.go`) that serves the console, the REST API (OpenAPI strict handlers in `internal/api`) and the agent link. The store is embedded SQLite (modernc, pure Go), not PostgreSQL: WAL, `busy_timeout`, a 4-connection write pool (`_txlock=immediate`) and an 8-connection `query_only` read pool (`internal/store/store.go:86-101`), plus a separate logs SQLite (`store/logsdb`). There is no serverless tier, no SSR and no external cache. The console is a client-rendered React SPA built by Vite into one script and one stylesheet (R6.14), pre-compressed to `.br` and `.gz` at build time; the controller's static handler (`internal/webui/webui.go`) picks the encoding, sends strong ETags, `immutable` on content-named assets and `no-cache` on the shell. Live updates use one SSE stream per tab (`GET /api/v1/events`, `internal/events/hub.go` and `sse.go`): an in-memory hub with a bounded replay ring (2000 events or 10 min), at most 50 streams, a 15 s keep-alive and a drop of any subscriber that falls 500 events behind. The console's `LiveStore` reduces the overview in the browser and bumps a per-kind version counter; screens use that counter as a reload key, so every event of a kind re-runs that screen's `GET` (R5.150, "reload the lists as they happen"). When the stream drops, lists poll every 5 s. GitHub is reached through one `REST` client (`internal/github/client.go`) with a 10 s call deadline, capped write retries with jittered backoff and an installation-token cache.

## Findings

1. **Finding 1: GET /api/v1/runners calls GitHub live, uncached and sequentially, on every request and on every runner event**
    * **Severity:** P1
    * **Performance Metrics Impacted:** API SLA (R6.12 2 s live-event budget, 1 s page rule), TTFB, Network I/O, GitHub rate budget
    * **Location:** `apps/controller/internal/runners/view.go:164-246` (called from `apps/controller/internal/api/handlers_runners.go:203`)
    * **Defect Statement:** `ListView` calls `githubList` (`GET .../actions/runners`, up to 100 per page, paginated, no ETag, no cache) once per distinct runner scope, one after the other, inside the request, and the console repeats the whole request on every `runner.state` event.
    * **Concrete Scalability Scenario:** With persistent runners in 20 repositories there are 20 distinct scopes, so one list request is at least 20 sequential GitHub round-trips; at an assumed 150 to 300 ms each that is 3 to 6 s, over the 1 s page rule and the 2 s event budget. Adding a batch of 10 runners emits about 10 `runner.state` events; `Runners.tsx:146`, `HowCrspWorks.tsx:36`, `SetupSummary.tsx:138` and `useHelpData.ts:23` each reload on that counter with no cancel or coalescing, so the burst is 10 events x 20 scopes x each mounted screen = 200 or more GitHub calls against a 5,000 per hour installation limit. If GitHub is slow, each call may take the full 10 s `CallDeadline`: 20 x 10 s = 200 s for one response, because reads do not retry but do not stop early either.
    * Evidence: computed from code (scope count, sequential calls, no cache found in `rest_install.go:56` or the wiring in `cmd/crsp/areas_wiring.go:261`). GitHub round-trip time is an assumption; it was not measured.

2. **Finding 2: every job event refetches every jobs query in full, with no coalescing or cancellation**
    * **Severity:** P1
    * **Performance Metrics Impacted:** INP, API SLA, DB CPU, Network I/O
    * **Location:** `apps/controller-console/src/screens/jobs/api.ts:43-115`, `apps/controller-console/src/live/LiveProvider.tsx:40-44`, `apps/controller-console/src/api/hooks.ts:22-37`
    * **Defect Statement:** `useVersion('jobs')` changes on each `job.queued`, `job.waiting`, `job.started` and `job.finished` event, and `useLoad` re-runs its request immediately for each change; superseded requests are ignored but never aborted, and several hooks (list, runs, groups, stats, detail, help) watch the same counter.
    * **Concrete Scalability Scenario:** One workflow with a 100-job matrix emits about 300 events (queued, started, finished) within a few minutes, and bursts of tens per second at start. With the Pool > Jobs screen showing a list plus groups plus stats (3 to 4 requests per event) that is 900 to 1,200 requests, each of which runs the SQL in Findings 3 (a 90-day scan for groups, two 30-day scans for stats). The tab and the controller do the work of the whole burst even though only the last result is shown.
    * Evidence: computed from code. The event rate of a 100-job matrix is an assumption for this product; request counts follow from the hook list. Not measured live (sign-in required).

3. **Finding 3: Groups and Stats read every job row of the window into Go, and the stats payload has no cap**
    * **Severity:** P2
    * **Performance Metrics Impacted:** DB CPU, RAM, Payload Size, TTFB
    * **Location:** `apps/controller/internal/store/jobsdata_read.go:558-562` (Groups), `jobsdata_read.go:668-675` and `:726-730` (Stats), `apps/controller/internal/api/handlers_jobstats.go:32-37`
    * **Defect Statement:** Groups selects all rows of the last 90 days and Stats selects all done rows of the last 30 days (then all rows again for the hour grid), and both group, count and take percentiles in application memory instead of in SQL; Stats also returns one `forecast_points` entry per successful job with no limit, and both use the 4-connection write pool `s.db`, not the read pool.
    * **Concrete Scalability Scenario:** At 3,000 to 5,000 jobs a month, Groups reads 9,000 to 15,000 rows (9 columns, three timestamp strings parsed per row) per call and Stats reads about 3,000 to 5,000 rows twice; at about 100 bytes per `ForecastPoint` the stats response is roughly 300 to 500 KB, against the 50 KB payload budget, and it grows linearly with every month of history kept in the window. Each call also holds one of the 4 write-pool connections that writers use, so a Finding 2 burst (about 1,000 calls) queues job ingest behind reads.
    * Evidence: computed from code (row counts from the stated growth, bytes per point estimated from the schema). Not measured.

4. **Finding 4: first JavaScript is at 98% of its declared budget**
    * **Severity:** P2
    * **Performance Metrics Impacted:** LCP, Payload Size, TTFB-to-usable, parse and compile time
    * **Location:** `apps/controller-console/perf-budgets.json:3` (budget 307,200 B), `apps/controller-console/vite.config.ts:62-66` (single bundle, no per-screen chunks)
    * **Defect Statement:** The one script is 301,352 B gzipped (budget 307,200 B, web-console R6.12), so there are 5,848 B (1.9%) of headroom; it was 275,448 B at CRSP296 (+9.4%) and decompresses to 999,026 B that every first load parses, because R6.14 removed all code splitting.
    * **Concrete Scalability Scenario:** At the recent growth of about 26 KB between CRSP296 and now, the next feature of normal size fails `bundle-size.test.ts`, and each first visit on a slow phone link (the console is reached remotely on a non-loopback address over HTTPS) pays about 250 KB brotli plus parse of 1 MB of JavaScript for screens such as Analytics, Insights and Settings that most visits never open.
    * Evidence: measured (sizes below). The 300 KB budget is met today; the finding is the margin and the trend, not a miss.

5. **Finding 5: machine list and runner views issue per-item store reads**
    * **Severity:** P3
    * **Performance Metrics Impacted:** DB round-trips, TTFB (small)
    * **Location:** `apps/controller/internal/machines/settings.go:54-60` (`view` runs `GetSettings` and `OpenChange` per machine), `apps/controller/internal/runners/view.go:170-176` (`GetMachine` per distinct machine)
    * **Defect Statement:** `ListMachines` issues 2 reads per machine, so 2N+1 queries instead of 2 batched ones.
    * **Concrete Scalability Scenario:** 50 machines give about 101 queries per call against in-process SQLite at tens of microseconds each, so roughly 2 to 5 ms; it matters only because `ListMachines` also reloads on every `machine.state` event.
    * Evidence: computed from code; theoretical at this scale, no measurable cost.

6. **Finding 6: the event hub copies the whole replay ring on every publish once it is full**
    * **Severity:** P3
    * **Performance Metrics Impacted:** CPU, GC churn
    * **Location:** `apps/controller/internal/events/hub.go:131-142` (`prune`)
    * **Defect Statement:** `h.ring = append([]Event(nil), h.ring[cut:]...)` reallocates up to 2,000 events on each publish while holding the hub mutex.
    * **Concrete Scalability Scenario:** 50 machines each sending `machine.load` every 2 s is about 25 events/s; at about 80 bytes per `Event` header that is roughly 160 KB copied per publish, about 4 MB/s of garbage, with every publisher and the SSE writers waiting on the same lock. A ring buffer or re-slice with periodic compaction removes it.
    * Evidence: computed from code; no measurable latency at this scale.

## Measured

Live, `http://127.0.0.1:8460`, loopback, a few GET/HEAD requests per URL, no credentials. Signed-in API timings were NOT measured: the console requires sign-in, and no sign-in was attempted.

| URL | Accept-Encoding | Status | Bytes on the wire | Cache-Control | ETag | TTFB |
|---|---|---|---|---|---|---|
| `/` (shell HTML) | none | 200 | 513 | `no-cache` | strong | 0.8 ms (3 runs, 0.82 to 0.84) |
| `/assets/index-D7D8zvW_.js` | br | 200, `Content-Encoding: br` | 250,707 | `public, max-age=31536000, immutable` | strong, per encoding | 1.0 ms |
| same | gzip | 200 | 301,352 | same | strong | 1.0 ms |
| same | identity | 200 | 999,026 | same | strong | 1.4 ms |
| same, `If-None-Match` | br | 304 | 0 | n/a | n/a | n/a |
| `/assets/style-C_VGmh7P.css` | br | 200 | 18,315 | `immutable`, 1 year | strong | 0.8 ms |
| same | gzip / identity | 200 | 22,980 / 199,774 | same | strong | not recorded |
| `/theme-init.js` | none | 200 | 2,095 | `no-cache` | strong | 0.8 ms |
| `/crsp-icon.png` | none | 200 | 920 | `no-cache` | strong | 0.8 ms |
| `/healthz` | none | 200 | 35 | none | none | 0.9 ms |
| `/api/v1/overview`, `/api/v1/events` | none | 401 | 63 | `no-cache` | none | 0.8 ms and 0.7 ms |

First load of `/` costs 5 requests (shell, theme-init.js, icon, JS, CSS) and about 270 KB with brotli (513 + 2,095 + 920 + 250,707 + 18,315 = 272,550 B). It matches the R6.14 record. All times are loopback, so they show server cost only, not network cost. No `dist` folder exists in the repo and no build was run.

## Checked and sound

- `apps/controller/internal/webui/webui.go`: pre-compressed brotli and gzip served by Accept-Encoding with `Vary`, strong ETag per encoding, 304 on match, `immutable` on hashed assets, `no-cache` on the shell, no compression at request time (measured above).
- `apps/controller-console/vite.config.ts`: build-time brotli level 11 and gzip level 9 copies, one script and one stylesheet, no preload list.
- `apps/controller/internal/events/hub.go` and `sse.go`: stream cap 50 (ceiling 200), replay ring bounded by count and age, `Publish` never blocks (a slow subscriber is closed), `machine.load` throttled to one per machine per 2 s, 15 s keep-alive, flush per event.
- `apps/controller-console/src/live/store.ts`: one stream per tab, capped exponential reconnect (1 s to 30 s), snapshot on reconnect; polling only while the stream is down (`screens/jobs/api.ts:25-31`).
- `apps/controller/internal/overview/overview.go:90-195`: four independent reads run concurrently under an `errgroup` limit, the queued list is capped (`MaxQueuedListed`) with the rest counted in SQL.
- `apps/controller/internal/store/store.go:68-101` and `:221-226`: WAL, busy timeout, separate `query_only` read pool of 8, default deadline on every store call.
- `apps/controller/internal/store/jobsdata_read.go:83-170` (`ListRuns`, `ListJobs`): paged by key with limit+1, indexed sort key (`migrations/00046_list_indexes.sql:5`), run job counts batched in one grouped query per 200 runs (no N+1), `EXISTS` state filter covered by `jobs_run_state`.
- `apps/controller/internal/github/client.go:203-239` and `:383-405`: 10 s call deadline, retries only for writes (capped), exponential backoff with jitter, `per_page=100`, page cap, installation token cache, ETag support.
- `apps/controller/internal/api/handlers_live.go`: the session recheck of an open stream runs every 10 s per stream (at most 50 streams, so at most 5 checks per second).
- Polling loops in the controller (`time.NewTicker` sites) are in agents, demand and health code; none polls a hot table from a request path in the code read here.

## Not checked

- Signed-in API response times, payload sizes and the SSE stream under real events: sign-in was out of scope; all Findings 1 to 3 are computed from code, not timed.
- GitHub round-trip time: not measured, so Finding 1 uses an assumed 150 to 300 ms.
- SQL query plans (`EXPLAIN`) and real row counts of the live database: the database was not opened. Index coverage was read from `migrations/` only.
- CI run insights endpoints (`handlers_insights.go`, `internal/insights`, `internal/store/insights_*.go`) against their own budgets (ci-run-insights R6.7: a page of 50 findings in under 300 ms at 10,000 findings, `getPoolTimeline` for 24 h and 200 runners in under 1 s): the existing bench tests (`store/insights_bench_test.go`, `insights/engine_bench_test.go`) were not run.
- Registry, logs search (`logsdb`), audit, notices, backup, doctor and the agent link: not read in depth.
- Browser-side cost: React render cost, list virtualization, LCP, INP and CLS in a real browser, and `packages/ui` weight beyond the built bundle size.
- Whether the owner's "pages answer in under 1 second" rule is written in the specs: no such line was found in `docs/features/web-console/spec.md` or `docs/architecture/`. The declared console budgets are R6.12 (first screen usable in 2 s, first JavaScript 300 KB gzipped, a live event on screen in 2 s); `docs/features/cli/spec.md` R6.5 (list command under 1 s for 1,000 items) is the nearest 1 s line. Findings 1 and 2 are rated against the owner's 1 s rule and R6.12.
- No bundle-size test or full build was run (PC load limits and the read-only rule).
