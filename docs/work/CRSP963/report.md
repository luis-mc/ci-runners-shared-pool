# CRSP963: moobable "prune build artifacts" scheduled runs ending `cancelled`

Read-only study, 2027-01-02. Sources: GitHub REST on `luis-mc/moobable` (runs, jobs, check-run annotations) and this repo on `main` (dfd39542).

## Cause

1. 22-28 Dec: no runner took the job. GitHub cancelled it after 24 h: "The job has exceeded the maximum execution time while awaiting a runner for 24h0m0s".
2. 29 Dec: different. "The run was canceled by @luis-mc." at 16:01:51Z, after 12 h 27 min with no runner. The annotation names the account, not whether a person or a tool used its token.
3. 30 Dec on: runners arrived. The workflow did not change; crsp did (first one-job runner `crsp-job-163002964307-1`, started 13:24:33Z). The link to the releases below is inference from timing.

The 24 h streak is longer than asked: **15-28 Dec** (14 runs), and also 8, 9, 12 Dec.

## Workflow

`.github/workflows/artifact-prune.yml`, unchanged for every run since 4 Dec (head `3f252899`):

- `runs-on: ${{ fromJSON(vars.RUNNER_JOB_PRUNE || vars.CRSP_PRUNE || vars.RUNNER_LINUX || vars.CRSP_RUNS_ON_LINUX || vars.CI_RUNS_ON || '"ubuntu-latest"') }}`
- `concurrency: group artifact-prune, cancel-in-progress: false`; `timeout-minutes: 10`.

Every scheduled job since 1 Dec asked for `self-hosted, linux, crsp-home` or `pool-main` (1 Dec only), mostly with `x64`. So a variable was set and `ubuntu-latest` was never the fallback. Which variable won is unknown. `x64` is absent on some days (20, 22, 26, 27 Dec among the dates checked), so the value was not constant; cause not found.

## Evidence

All 24 h rows: `runner_id` 0, `runner_name` empty, 0 steps, `completed_at - created_at` = 24 h.

| Date (Dec) | Run id | Job id | End |
|---|---|---|---|
| 8 | 47979143713 | 147183929111 | 24 h, no runner |
| 9 | 48221836479 | 148023691263 | 24 h |
| 12 | 48925671548 | 150475435525 | 24 h |
| 15 | 49456007238 | 152241067654 | 24 h |
| 16 | 49709966188 | 153131430741 | 24 h |
| 17 | 49967498402 | 154021326848 | 24 h |
| 18 | 50217211326 | 154878754733 | 24 h |
| 19 | 50437565481 | 155628244885 | 24 h |
| 20 | 50575621162 | 156059208007 | 24 h |
| 21 | 50721567244 | 156516302465 | 24 h |
| 22 | 50963243240 | 157333784946 | 24 h |
| 23 | 51237993179 | 158269964194 | 24 h |
| 24 | 51500550921 | 159160937926 | 24 h |
| 25 | 51717176609 | 159877182048 | 24 h |
| 26 | 51890285428 | 160432429366 | 24 h |
| 27 | 52050738923 | 160942736610 | 24 h |
| 28 | 52217394015 | 161476420802 | 24 h |
| 29 | 52442051876 | 162227238956 | cancelled by @luis-mc |
| 30 | 52671285914 | 163002964307 | success, waited 9 h 55 min |
| 31 | 52894110014 | 163753020002 | success, waited 1 h 19 min, try `-2` |
| 1 Jan | 53082490142 | 164375266465 | success, waited 7 min |
| 2 Jan | 53242135517 | 164879682440 | success, waited 49 s |

Other cancels, unrelated: 5, 7, 11 Dec (runs 47473415657, 47742927795, 48706715924) got a runner and hit the 10 min job timeout. 1 Dec (46749843267) cancelled by @luis-mc.

Concurrency cancelled nothing: no annotation says so. It did serialize: each job was created when the previous run's 24 h ended (about 03:34Z), a few minutes after its own run, so the 24 h clock started late.

## Runners on those days

- `GET .../actions/runners`, repository variables and organization variables: **403 from this session's proxy**. Not read, no other route tried. `luis-mc` is a user account, so organization variables do not apply. Variable history is not available in what was read.
- Last run on the old persistent pool (`gameroompc-pool-N-r1298239042`): 14 Dec (49206485388). No scheduled job of this workflow was taken again until 30 Dec. No other moobable workflow ran from 15 to 29 Dec, so there is no second probe.
- Why no runner on 15-27 Dec is **not proven**. Machine off, runners removed and pool not making runners all fit.
- From 28 Dec, likely: CRSP831 (4e0ada50, 28 Dec) made crsp create runners for queued Linux jobs, and CRSP849 (RELEASE-188, 79fe2848) says they never connected because the work tmpfs was `noexec`.

## What changed on 30 Dec (UTC)

- 03:28:58 v0.1.121 published (tmpfs `exec` fix, CRSP849). The 30 Dec job was created 10 s later and still waited.
- 13:13:38 v0.1.123 published (RELEASE-190: stale pool containers rebuilt, dead one-job records removed, CPU wait).
- 13:24:33 the job started on `crsp-job-163002964307-1`.

When the machine installed either release is unknown (no controller logs or audit here).

## How crsp shows such a run: neither GitHub nor a crsp runner

Read from code, not seen on the owner's console. Whether that console watches moobable was not checked.

- `reconcile/classify.go`: no runner name and no group gives origin `Unknown` (empty). `hosted` needs the group `GitHub Actions`; these jobs have an empty group.
- Job page (`insights/JobInsights.tsx` `runsOnWords`): **"not known yet"**, even though the job is over.
- Job facts (`crsp/common/facts.tsx`): "cancelled HH:MM before a runner took it". No reason (24 h limit or a person).
- Finished jobs list (`model/hooks.ts` `useFinishedJobs`): no origin filter, so the job sits among crsp's jobs with no runner.
- Run elsewhere: not listed (only `other` and `hosted`). Compare: skipped (only success and failure). `compare.IsCrsp` would call any `self-hosted` label crsp, but never sees cancelled jobs.

## Recommended fix

For the owner now: nothing to change on a machine or in moobable; runs succeed since 30 Dec. To know why a run was cancelled, read its annotation on the GitHub run page.

Code task to approve (not started):

1. In `runsOnWords`: a finished job with no runner name and no origin reads **"No runner took it"**, never "not known yet", GitHub or crsp. Keep "not known yet" for queued jobs. Check the words against the design system `content` first.
2. Keep why it ended from the check-run annotation: "GitHub stopped it after 24 h with no runner" or "Cancelled by {login}".
3. Warn (Doctor or notification) when a job that asks for crsp labels stays queued with no runner for more than 1 h. These 14 days passed with no run getting a runner.
4. Update ci-run-insights R5.39 and section 4.6 with the no-runner state.

## Not verified

Runner list, variables, controller logs, machine uptime, install times. The console was not run.
