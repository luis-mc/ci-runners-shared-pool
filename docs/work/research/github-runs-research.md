# What GitHub offers about runs and jobs, and what crsp should offer

Research only, 2026-12-04. No repo file changed.

Sources read: docs.github.com REST pages "Workflow runs" and "Workflow jobs", the how-to "Use workflow run logs"; the crsp console (`apps/controller-console/src/screens/jobs/RunPage.tsx`, `JobPage.tsx`, `RunJobs.tsx`, `api.ts`), the contract `packages/contract/openapi.yaml`, the controller GitHub client (`apps/controller/internal/github/*`), insights collect (`apps/controller/internal/insights/collect`), notify (`apps/controller/internal/notify/notify.go`), runner diag reader (`apps/controller/internal/backend/persistent/sessionlog.go`), and CORE-1..7 in `docs/design-system/v4/ux-rules.md`.

Items marked "(from knowledge, needs check)" were not re-read in GitHub's docs today.

## Key facts that shape everything

1. **crsp's GitHub App holds `actions: read` only** (`apps/controller/internal/github/rest_more.go`, `RequiredPermissions`). It has no checks, pull_requests, statuses or deployments permission. Every write action (re-run, cancel, approve, deployment review) needs a wider grant. **Possible existing bug, needs check:** `POST /api/v1/runs/{runId}/timer/cancel-now` calls GitHub's run cancel (`internal/github/cancel.go`). GitHub needs Actions write for that (from knowledge, needs check), so it probably fails today with 403.
2. **Logs from the GitHub API:** the REST page lists a job-log endpoint and a **step-log endpoint** (`GET .../actions/jobs/{job_id}/steps/{step_number}/logs`). Both answer with a redirect whose link expires after 1 minute. The page does not say whether they work while a job runs. In practice, job logs arrive only once the job ends (from knowledge, needs check; the step endpoint is new and is the one to test on a running job). The GitHub web page itself streams logs live (from knowledge).
3. **crsp runs the runner itself.** The actions/runner writes step output in pages under `_diag/pages/` before it uploads them, and deletes them after upload (from knowledge, needs check on every backend: ephemeral VM, container, Windows, macOS). crsp already reads the `_diag/Runner_*.log` files on persistent backends (`sessionlog.go`). So the agent could tail live step output with no GitHub call. That would give live logs even where the API cannot, but it needs a spike.
4. **The run usage `/timing` endpoint is closing down**, per a warning on GitHub's page. crsp should not build on it, and does not need it: crsp measures the time itself.
5. **The live stream** (`/api/v1/events`) has `job.queued/waiting/started/finished`, but no step events and no log lines.

## 1. GitHub inventory, with crsp status

Legend: Has / Partly / Missing. "Live in GitHub" means GitHub's web page updates while the work runs.

### A. Run list and history
| # | GitHub item | What the user sees and can do | Live in GitHub | crsp now |
|---|---|---|---|---|
| A1 | Runs list per repo and per workflow | status icon, workflow, event, branch, actor, time; filter by event, status, branch, actor, workflow | yes (polls) | **Has**: Jobs tabs Live/Done/Run elsewhere, `/api/v1/runs` filters state, result, repo, branch, dates. No filter by **actor** or **event** (Partly) |
| A2 | Run summary page | header with trigger, status, total duration, billable time, artifacts count; job graph | yes | **Has**: RunPage facts, job graph, waterfall, ETA, follow-up runs (better than GitHub) |
| A3 | Run attempts | an attempt picker, "Latest #n" | yes | **Has**: attempt tabs on the run and job pages |
| A4 | Workflow file view | the YAML of this run's workflow | n/a | **Missing** (crsp reads workflow files for the graph only) |
| A5 | Delete a run / delete its logs | kebab menu, needs write access | n/a | **Missing** |
| A6 | Status badge | an SVG per workflow for a README | n/a | **Missing** |
| A7 | Disable / enable a workflow, manual dispatch (`workflow_dispatch` form with inputs) | "Run workflow" button with an inputs form | n/a | **Missing** |

### B. Job and step detail
| # | GitHub item | What the user sees and can do | Live | crsp now |
|---|---|---|---|---|
| B1 | Step list with duration and result | steps fold open; a failed step opens by itself | yes | **Has**: steps waterfall with forecast per step. The failed step is not singled out as the headline (Partly) |
| B2 | **Live log streaming** | lines appear as the step runs | **yes** | **Missing** |
| B3 | Finished log view | colour, groups (`::group::`), timestamps toggle, search box (expanded steps only), line permalinks, raw log, full-screen | n/a | **Missing** in the console. crsp downloads logs for insights and stores them redacted (`insights/collect`, `vault.go`), but shows none |
| B4 | Download log archive | a zip per attempt; the CLI `--log-failed` | n/a | **Missing** |
| B5 | Debug logging | "Enable debug logging" on re-run | n/a | **Missing** (it is part of re-run) |
| B6 | Runner shown on the job | runner name and group in "Set up job" | n/a | **Has, better**: runner, type, machine, backend, cache warm/cold, labels, resources |
| B7 | Queue time | GitHub's page shows "Queued" with an elapsed time only | yes | **Has, better**: place in queue, why it waits, ETA, slot timeline |

### C. Annotations, job summaries, test output
| # | GitHub item | What the user sees | Live | crsp now |
|---|---|---|---|---|
| C1 | Annotations (error, warning, notice) | listed on the run summary and in the PR "Files changed" view; per step and per job caps apply (from knowledge, needs check) | after the step | **Missing**. The REST route is check runs (`/check-runs/{id}/annotations`), which needs **checks: read**. A job id equals its check run id (from knowledge, needs check). Annotations are also lines in the log (`##[error]`), so crsp could parse them from logs it already downloads |
| C2 | Job summaries (`GITHUB_STEP_SUMMARY` markdown) | rendered on the run summary under each job | when the job ends | **Missing**. GitHub has no REST endpoint for summaries (from knowledge, needs check). crsp runs the runner, so the agent could copy the summary file at step end (needs check) |
| C3 | Test results | GitHub has no built-in test view; only third-party actions | n/a | **Has, better**: `/api/v1/insights/tests` parses JUnit, Playwright, vitest, go test and more; flaky detection |

### D. Actions on a run
| # | GitHub item | Live | crsp now |
|---|---|---|---|
| D1 | Re-run all jobs / failed jobs / one job (with dependents), with optional debug logging | n/a | **Missing** (needs actions: write) |
| D2 | Cancel a run; **force-cancel** for a run that does not stop | n/a | **Partly**: only inside the run timer grace (`timer/cancel-now`), admin only, and probably blocked by the read-only App permission (see Key fact 1) |
| D3 | Stop one job | GitHub cannot stop one job, only the run | **Has, better**: `jobs/{id}/timer/stop-now` stops that job's runner (timer grace only) |
| D4 | Approve a fork PR run ("Approve and run") | n/a | **Missing**. crsp sets the fork approval policy (`SetForkApproval`) but does not show runs waiting for approval |
| D5 | Review pending deployments (environment reviewers: approve/reject with a comment, wait timer) | yes | **Missing** |
| D6 | Custom deployment protection rules (GitHub App) | n/a | **Missing** (not needed) |

### E. Artifacts and caches
| # | GitHub item | crsp now |
|---|---|---|
| E1 | Artifacts on the run summary: name, size, download, delete, digest; retention set per repo (from knowledge, needs check) | **Partly**: crsp lists run artifacts and reads test reports from them (`RunArtifacts`, `DownloadArtifact`), but shows no list and no download |
| E2 | Actions cache page (key, size, last used, branch; delete) and cache REST/usage | **Partly**: crsp has its **own** runner caches page (`/api/v1/caches`, wipe). The GitHub `actions/cache` entries are not shown |

### F. Usage, billing, metrics
| # | GitHub item | crsp now |
|---|---|---|
| F1 | Billable minutes per run (`/timing`, closing down) and billing usage reports | **Has, different**: savings ($ saved against hosted runners), `/api/v1/savings` |
| F2 | Actions usage and performance metrics (org/repo Insights: run time, queue time, failure rate per workflow and job) (from knowledge, needs check) | **Has, better**: Overview tiles, Charts, Run insights findings with minutes saved |
| F3 | Concurrency groups ("waiting for a run in group X to finish", cancel-in-progress) | **Partly**: wait reasons cover crsp's own slots. A GitHub concurrency hold is not named (needs check whether `wait_text` covers it) |
| F4 | Environments page (deployments history, protection rules) | **Missing** (Later) |

### G. Pull request and merge
| # | GitHub item | crsp now |
|---|---|---|
| G1 | PR checks list (each check, required badge, status, "Details"; summary line such as "2 failing, 5 successful") | **Partly**: runs carry the PR number. The commit view API exists (`/api/v1/commits/{sha}`, all runs of a head commit) but the console does not seem to call it (needs check). No "required" flag (needs checks or branch-protection read) |
| G2 | Required status checks / rulesets | **Missing** |
| G3 | Merge queue (queue position, which entry failed) | **Missing** (Later) |

### H. Notifications
| # | GitHub item | crsp now |
|---|---|---|
| H1 | Email or web notification on a failed run (or on every run), for the actor only | **Partly**: notification channels exist, but the event list is `machine.offline, job.waiting, disk.low, runner.outdated, doctor.finding, update.available` (`notify.go`). There is **no run failed / run done** event |

## 2. Proposals: should crsp offer it?

Friendlier than GitHub means four things: plain words, the problem first, one obvious next action, detail folded away.

| Item | Offer? | CORE | How to be friendlier than GitHub | Feasibility |
|---|---|---|---|---|
| **Failure first on the job and run page** (B1, B3) | **Yes** | CORE-3, CORE-5 | The headline says "Failed at step *Run tests*, after 4 min". Under it go the last 20 log lines of that step and the parsed error lines. The full log is folded. The one primary is "Re-run failed jobs" (once allowed), with the reason next to it | The logs are downloaded already. Parse the failing step and its tail at collect time and show them. Today this happens only after the job ends |
| **Log viewer** for finished jobs (B3) | **Yes** | CORE-1, CORE-2, CORE-3 | One shared log part: steps folded, the failed step open, search across all steps (GitHub searches only open steps), groups kept, local times, copy a line link. Secrets were already redacted before storage | Feasible now from stored files. Mind retention and disk use (vault caps). A step-level fetch is possible with the step-log endpoint |
| **Live log** (B2) | **Yes, after a spike** | CORE-3, owner goal real-time | The running step is open and follows the tail. A "Jump to latest" button appears only when the user scrolled up (UX-35: never steal the scroll) | The GitHub API does not reliably stream (needs check on the step endpoint). The better path is the agent tailing `_diag/pages` on the machine and pushing lines over the events stream as `job.log` (needs check per backend; redact on the agent with the same redactor) |
| **Step events live** (B1) | **Yes** | CORE-3 | The step waterfall moves while the job runs, without a 5-second poll | Steps come from webhooks or REST (`steps_source`). Add a `job.step` event, or derive it from the agent's diag |
| **Re-run** all / failed / one job, with debug (D1) | **Yes** (needs owner OK to widen the App to actions: write) | CORE-5, CORE-4, UX-9, UX-13 | Offer one primary that fits the state: "Re-run 2 failed jobs" names its count. A question card says the time it will take (forecast) and the cost ($0 on crsp). Debug logging is a folded tick box. Busy until GitHub answers | REST endpoints exist. Needs the Actions write grant and the permission check in Setup and the Doctor. Audit row per use |
| **Cancel / force-cancel a run** at any time (D2) | **Yes** | CORE-5, UX-9 | "Stop this run" asks first. If the run is still running after a while, the card offers "Force stop" with the reason. Keep crsp's unique "stop only this job" | Needs actions: write. **Check the existing cancel-now first; it likely fails today** |
| **Run failed / run done notification** (H1) | **Yes** | CORE-5 | "CI on main failed at *test (linux)*: 3 tests failed", with a link straight to the failing step in crsp, not to GitHub. Choose per repo or branch. "Back to green" once | Add `run.failed`, `run.recovered` (and opt-in `run.done`) to notify Events. The data is already in jobsdata |
| **Annotations** (C1) | **Yes** | CORE-3 | Show them under the failure headline, grouped by file:line, errors first, warnings folded | Parse the `##[error]`/`##[warning]` lines from stored logs (no new permission). Or add checks: read for the check-run annotations API (owner decision) |
| **Job summaries** (C2) | **Yes** | CORE-3 | Render the markdown on the job page in a folded "Summary from the job" card. Sanitised, no scripts, no remote images by default | No REST endpoint (needs check). The agent copies the summary file the runner writes per step (path and timing need a check) |
| **PR / commit checks view** (G1) | **Yes** | CORE-3, CORE-4 | One page per PR or commit: "3 of 5 runs done, 1 failed: *lint*". Each row opens in crsp. Uses the existing `/commits/{sha}` API | The data exists. "Required" needs a branch-protection read (`administration` is already write, which may cover reading rules, needs check) |
| **Waiting for approval / deployment review** (D4, D5) | **Yes to show, Later to act** | CORE-3, UX-6 (no dead ends) | Today such a run looks stuck. Say "Waits for approval of a fork PR from *alice*" or "Waits for a reviewer for *production*". The one action at first is "Approve on GitHub". In-console approve comes later | Pending deployments can be read with actions: read (needs check). Approving needs actions write; reviewing deployments needs a reviewer user token, not the App (needs check) |
| **Artifacts list and download** (E1) | **Yes** | CORE-4 | Name, size, expiry in words ("deleted in 6 days"), and "Download". Test reports open as the crsp test view | List: `RunArtifacts` is already called. Download: proxy through the controller, which streams it with no extra storage |
| **Download logs** (B4) | **Yes** (small) | CORE-4 | "Download the log of this job" and "Download all logs of this attempt" | From stored files, or proxy the run-logs zip |
| **Concurrency hold named** (F3) | **Yes** | CORE-3 | "Waits for the run on *main* to finish (concurrency group *deploy*)" | Needs check: GitHub shows this text on the job; the API may only give "pending". Read `concurrency` from the workflow file already fetched |
| **Actor and event filters** (A1) | **Yes** (small) | CORE-1 | Add Started by and Event chips to the one list filter | `trigger` is stored; the actor needs a check |
| **Manual dispatch with inputs** (A7) | **Later** | CORE-6 (a wizard: inputs, Review, Running, Done) | Inputs as a form from the workflow file | Needs actions: write |
| **GitHub `actions/cache` entries** (E2) | **Later** | CORE-1 | Merge them into the existing Caches page, under one look | Needs actions: read (may already cover cache list, needs check) |
| Workflow file view (A4) | Later | CORE-3 | Folded, read-only, with the job highlighted | Files are read already |
| Delete runs or logs (A5) | **No** for now | CORE-5 | Rare; risky; GitHub remains the place for it | |
| Status badge (A6) | **No** | | A README concern, not an operator one | |
| Billable minutes (F1) | **No** (already better) | | crsp savings replace it; the endpoint is closing | |
| Environments page, rulesets, merge queue (F4, G2, G3) | **Later** | | Show the merge queue position only if owners use a merge queue | |
| Custom deployment protection rules (D6) | **No** | | | |

## 3. Top 15, ranked by user value

1. **Failure first**: headline with the failed step, error lines and log tail; the full log folded (CORE-3, CORE-5). Data is already collected.
2. **Finished-job log viewer** with search across all steps, groups and line links (CORE-1, CORE-2, CORE-3).
3. **Run failed / back to green notifications** that link to the failing step in crsp (CORE-5).
4. **Re-run failed jobs / all / one job**, with debug as a folded option. Needs the actions: write grant (CORE-5, UX-9, UX-13).
5. **Stop a run at any time**, with force-stop, and keep the per-job stop. First fix-check the current cancel-now against the read-only permission (CORE-5).
6. **Live log of the running step**, via the agent tailing the runner's `_diag/pages`; spike first (real-time goal, UX-35).
7. **Live step progress events** (`job.step`) so the step waterfall moves without polling.
8. **PR / commit checks page** in crsp, built on the existing `/commits/{sha}` API (CORE-3, CORE-4).
9. **Annotations** parsed from logs, grouped by file (CORE-3).
10. **Name every hidden wait**: fork approval, environment reviewer, concurrency group. Today these runs look stuck (UX-6, CORE-3).
11. **Artifacts list and download** with expiry in words (CORE-4).
12. **Job summaries** rendered and folded, via the agent (CORE-3).
13. **Download job and attempt logs** (CORE-4).
14. **Started by and Event filters** in the one list filter (CORE-1).
15. **Manual dispatch wizard with inputs** (Later; CORE-6).

## 4. Open checks before building

- Does `timer/cancel-now` work with `actions: read`? Probably not.
- Does the step-log endpoint answer for a running step?
- Do `_diag/pages` files exist long enough to tail on every crsp backend (ephemeral container and VM, Windows service, macOS)?
- Where and when does the runner write `GITHUB_STEP_SUMMARY`, and is it readable before upload?
- Can pending deployments and the actions cache list be read with `actions: read`?
- Can branch rules be read with the current `administration: write`?
- Widening the App to `actions: write` (and maybe `checks: read`) is an owner decision. Existing installations must accept the new permission, and the Doctor's `MissingPermissions` check must cover it.
