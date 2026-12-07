# RunsOn (runs-on.com): how runs and jobs are shown

Researched 2026-12-04 from public pages only (site, docs, runs-on/action README, search snippets). No sign-up and no screens seen live.

## 1. What RunsOn is
A self-hosted runner product you install in your own AWS account (one CloudFormation or Terraform stack plus a private GitHub App). Each job gets a fresh EC2 VM that is terminated afterwards. Spot by default with on-demand fallback; x64, arm64, Windows and GPU. Two modes: Flex (webhooks) and Fleet (pull-based). It is a yearly licence, and you pay AWS for the compute. Source: https://runs-on.com/

## 2. Surfaces for runs and jobs
RunsOn has **no run or job list UI of its own** in anything I found. GitHub stays the main view, and RunsOn adds to it.

- **GitHub job log, "Set up runner" step:** instance type, spot or on-demand, AMI, availability zone, pool, boot timings, plus org, repo, workflow and job ID. SSH connection instructions appear here when `ssh=true`. Preinstall failures show their exit status here. https://runs-on.com/docs/observability/
- **GitHub job log, "Complete runner" step (v3.4+):** ASCII charts of CPU, memory, disk, network and IO sampled during the job (`metrics.jsonl`, also uploaded to S3). It also shows a per-job cost table: instance type, lifecycle, region and AZ, OS, arch, vCPUs, billed and job duration, EC2, EBS root and sticky-disk cost, total, the GitHub-hosted equivalent, and savings in $ and %. This can also go to the GitHub job summary (`show_costs: summary`). https://github.com/runs-on/action
- **GitHub annotations and the error runner:** when a launch fails, a short-lived "error runner" reports the reason on the GitHub job itself. Capacity problems show a `LaunchWarning` annotation, and spot loss shows an "EC2 Spot interruption" annotation, followed by an automatic retry (up to 2, on-demand). https://runs-on.com/docs/observability/alerts/ , https://runs-on.com/docs/costs/spot-pricing/
- **Status page (stack entrypoint URL):** GitHub App installation scope, the last 50 webhook deliveries, control-plane health, the webhook queue, spot and on-demand vCPU quotas (flagged below 32), licence, email subscription. It is public by default. https://runs-on.com/docs/maintenance/troubleshooting/
- **CloudWatch dashboard (auto-created per stack):** Flex shows queue depth, runners scheduled, P50/P90 internal and overall queue time, worker errors, the spot circuit breaker and interruptions, and peak vCPUs and jobs. Fleet adds job volume, duration and cost percentiles, failure rate, desired runners and claims, and recent incidents. https://runs-on.com/docs/observability/cloudwatch/
- **OpenTelemetry export plus SigNoz or Logfire dashboards:** a full metric inventory. It has four queue clocks (internal queue, overall queue, job, end-to-end), a `queue_time_source` label that says how exact the queue time is, jobs awaiting launch by a bounded `reason`, provisioning failures by stage and error code, rate-limiter waits, and spot interruptions. Cost estimates come with "coverage" metrics, and a missing estimate is omitted rather than shown as $0. Flex also has per-step spans. https://runs-on.com/docs/observability/opentelemetry/
- **`roc` CLI:** `roc logs <job-url>` (with `--watch` to stream, `--full` for a zip of control-plane, instance, console, CloudTrail and metrics), and `roc connect` for a shell on the runner (SSM preferred, SSH optional). `roc stack doctor` checks the stack. https://runs-on.com/docs/maintenance/troubleshooting/ , https://runs-on.com/docs/runners/capabilities/remote-access/
- **Alerts (SNS to email and/or a Slack webhook):** only for unschedulable jobs that cannot be reported on the run (a GitHub outage, exhausted capacity) and for licence problems. Several alerts are batched into one email. RunsOn says it "no longer pages you for every transient job error". https://runs-on.com/docs/observability/alerts/
- **Cost report email (Flex):** daily, weekly or monthly, with the last 15 days of cost by day. There is also a daily AWS Budget alarm (default $10/day). https://runs-on.com/features/cost-and-alert-report/
- **Configuration:** a one-line label in `runs-on:`, for example `runs-on=${{github.run_id}}/runner=2cpu-linux-x64/family=c8+m8/spot=...`. It also supports cpu and ram ranges, image, extras (`s3-cache`, `otel`), ssh, private, pool, volume and retry. `.github/runs-on.yml` defines named runners, images and pools, and can inherit settings with `_extends`. An unknown runner name fails the job with a clear error instead of silently falling back. https://runs-on.com/docs/runners/labels/
- **Cache:** Magic Cache sends `actions/cache` to S3 with `extras=s3-cache` (10-day lifecycle), with Docker gha and ECR options and sccache to S3. https://runs-on.com/caching/magic-cache/

## 3. Patterns worth learning
1. **Put the answer where the user already looks.** Machine facts, cost and resource charts go into the job's own log or summary. https://github.com/runs-on/action
2. **Report a failure on the job itself, not by a page.** The error runner and annotations explain why a job did not start, and alerts are kept only for failures that cannot be reported there. https://runs-on.com/docs/observability/alerts/
3. **Split queue time into named clocks** (internal, overall, run, end-to-end), and say how accurate the queue clock is. https://runs-on.com/docs/observability/opentelemetry/
4. **Give a bounded reason** for every job that is waiting or failed to start. https://runs-on.com/docs/observability/opentelemetry/
5. **Be honest about cost:** an estimate with a coverage figure, never a fake $0, and a GitHub-hosted comparison per job. https://runs-on.com/docs/observability/cloudwatch/
6. **One health page** that checks webhooks, installation scope and quotas in seconds. https://runs-on.com/docs/maintenance/troubleshooting/
7. **Job URL as the universal handle:** logs, the debug bundle and a shell are all keyed by the GitHub job URL. https://runs-on.com/docs/maintenance/troubleshooting/
8. **Automatic retry on interruption with a visible marker**, and a circuit breaker that pauses a flaky capacity pool. https://runs-on.com/docs/costs/spot-pricing/
9. **Typo-safe config:** an unknown runner name fails loudly. https://runs-on.com/docs/runners/labels/

## 4. What crsp may be missing (to check against our console)
- A per-job "why waiting" reason from a fixed list, shown on Now/Radar.
- Separate queue, run and end-to-end times per job and per repo, with P50/P90 in Analytics.
- A per-job resource chart (CPU, memory, disk, network) with peaks, to answer "is this machine too small?".
- A per-job card: which machine, its size, when it booted, how long it ran, and the cost or GitHub-hosted equivalent (for a self-hosted pool, a "minutes saved" figure).
- A failure written back to the GitHub job (annotation or job summary) when crsp cannot place a job.
- A one-click debug bundle or live log tail per job, keyed by the job URL; a shell or SSH into the runner.
- Retry plus a visible marker when a machine drops mid-job; pausing a machine that keeps failing.
- Few alerts: only what cannot be shown on the job; batched; email or Slack.
- A periodic usage report.
- Cache hit/miss stats (RunsOn does not appear to have these either).

## 5. What I could NOT see
- Any RunsOn screen beyond what the docs describe. I did not see screenshots myself (the alert email, Slack, the cost report and the dashboards are only described in words).
- Any run or job list web UI, live job view, or search. None is documented.
- The exact layout of the status page, the alert text, or the cost report fields.
- The list of "awaiting launch" reasons and provisioning error codes. The docs say they are bounded but do not list them.
- Cache statistics of any kind.
- Whether the docs' wording matches what users see in practice. No third-party write-up was read in depth.
