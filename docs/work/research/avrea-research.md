# Avrea: how it shows CI runs and jobs (public sources, 4 Dec 2026)

## 1. What Avrea is
Avrea (avrea.com) is a hosted CI platform for GitHub Actions, so yes, it is a CI and runner product. Its main product is managed GitHub Actions runners: you change `runs-on` to an Avrea label and each job runs in its own short-lived VM, with caches stored next to the runners. Around that it sells a closed-beta CI engine that runs workflow syntax itself (Avrea CI), Git mirroring, cloud sandboxes, an AI fix assistant in beta, and a web console with observability. It is hosted SaaS, not self-hosted. Access is by request. Sources: https://avrea.com/ , https://docs.avrea.com/

## 2. Screens that deal with runs and jobs (from docs, changelog and marketing screenshots)
- **Dashboard / Activity.** It opens with your own runs and a pull-request view, and shows spend for the period in currency, split by runner type (changelog, 30 Jul). A Failures panel ranks the repositories and workflows that fail most, with run count, typical duration and a failure-rate bar (19 Oct).
- **Run history list.** Lists every workflow run in the organisation. Filters: repository, branch, workflow, status. Rows are clickable. A shared link opens the detail view on top of the list (12 Aug). You can filter jobs by name (28 Sep).
- **Run detail.** The header shows repo, workflow, commit message, branch, trigger (Push), attempt number and short SHA, plus a "2 jobs remaining" counter. Each job card shows name, runner label, run number, and either its duration, the elapsed time while running, or "In queue". Running jobs have an SSH action and finished jobs have a Logs action. Since 23 Nov the run page has tabs: Jobs, Run graph, Metrics, Cache, Firewall.
- **Run graph.** Shows job dependencies with status and duration. A timeline scrubber shows what was queued, running or finished at any moment (2 Oct).
- **Job detail.** Lists the steps, each with a collapsible log. Step timers count up live. Clicking a failure jumps to its log line. Shows average CPU and peak memory. Shows a Size up / Size down badge with a one-line reason and the runner label to switch to.
- **Log viewer.** Live tail with auto-scroll. Scrolling up pauses it, and following resumes on its own. Full-text search with a match count, plus a filter mode that hides lines that do not match. `::group::` blocks fold, and groups that contain a match open. ANSI colour is rendered. Copy works with or without timestamps. If a log is not ready yet, the viewer says so and keeps checking (30 Nov). Marketing also claims search across all jobs and repos and a marker for when an error first appeared.
- **Metrics per job.** CPU, memory, network, disk I/O and filesystem charts with step markers. Clicking a point on the chart opens the log at that moment.
- **Cache tab (run and job).** A table per cache layer: hit rate, bytes served, bytes written, transfer rate. Rows expand to show the requested key, the matched key and the result of each lookup. Coverage states: in progress, complete, partial, unavailable. The docs note that "No lookups" is not the same as a 0% hit rate.
- **Firewall tab.** Lists the outbound destinations a run or job reached and which ones were blocked.
- **SSH tab.** A browser terminal into a running job, opened with a Connect button. It works only while the job runs.
- **Queue.** A queued job names what is holding it: an org or shared-resource limit, or an OS restriction (21 Sep, 26 Oct). Queued jobs that got stuck are polled so they start (15 Jun).
- **Analytics.** 30-day trends for flake rate, failure rate, p50/p95 duration of successful runs, and run counts split by success and failure. Marketing screenshots also show flaky-test success rates, the least reliable suites, the slowest workflows and the busiest hours.
- **Right-size views.** Per workflow and per repository, with verdict filters and a "Prompt for an AI assistant" you can copy.
- **Usage (Settings).** Minutes by runner type (including GitHub-hosted), workflow, job and OS. Group by day, week or month. CSV export.
- **Alerts.** A notification bell. Critical alerts appear as banners. Slack posts for failing runs, with a rerun button. Warnings when memory or disk peaks at 95% or more. Spend-limit emails at 80% and 100%.
- **Live updates.** Documented only for log tail, step timers and log-availability polling. The docs do not say whether lists and the dashboard update live.

## 3. UX patterns worth learning from
- A queued job names its blocker instead of just "waiting". https://docs.avrea.com/changelog/
- Run graph with a time scrubber to see queue and run overlap. https://docs.avrea.com/changelog/
- Clicking a failure jumps to the failing log line, and clicking a point on the metrics chart jumps to the log at that time. https://docs.avrea.com/changelog/
- Log viewer details: pause on scroll-up, filter mode that hides other lines, groups with matches open themselves, copy with or without timestamps. https://docs.avrea.com/observability/
- Honest data states, where "No lookups" or "Unavailable" is never shown as zero. https://docs.avrea.com/cache/stats/
- Right-size badge on the job row with the exact label to switch to, plus a prompt you can paste into an AI assistant. https://docs.avrea.com/right-sizing/
- Flake rate defined plainly: a failed job whose same step passed in other runs. https://docs.avrea.com/observability/
- Failures ranked by repo and workflow, with a failure-rate bar. https://docs.avrea.com/changelog/
- Usage that includes GitHub-hosted minutes next to their own, for comparison. https://docs.avrea.com/observability/

## 4. What crsp may be missing (so users never need GitHub)
- Reason for each queued job (no machine with this label, machine busy, concurrency cap).
- A dependency graph or timeline per run.
- A step list per job with live step timers and the log folded by step and `::group::`.
- A failure jump-to-line link and full-text log search with filter mode.
- Per-job CPU, memory and disk charts linked to log time, plus right-size hints.
- Flake rate and failure-rate trends, and failures ranked by repo and workflow.
- Rerun from a notification. A notification centre.
- Attempt number, trigger and commit message in the run header.
- Cache hit and miss detail per run.

## 5. What I could NOT see
- The console itself is behind login, and I did not sign up. I have no interactive demo and no video.
- I saw only marketing screenshots (described in page text): the run and job card view, the log search, the CPU/network/memory charts, and the analytics teasers. I saw no real screenshots of the run list, the run graph, the queue-reason wording, the Failures panel, the notification centre or the usage page. For those I used doc and changelog text only.
- Unknown: exact column sets of the run list, how rerun or cancel work in the console (only Slack rerun and CLI are documented), whether lists and the dashboard update live, and how the console shows retries or attempts beyond the header.
- No independent third-party reviews with UI detail found; the search results were listing sites and Avrea's own blog.
