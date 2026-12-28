// LOOK270 (WP1): the repositories of the prototype as the controller's Repository and RepositoryActivity.
import { REPOS } from '../../../data';
import {
  RUN_REPOS,
  finishedJobs,
  lastRuns,
  liveRunsOf,
  queuedJobsOf,
  runningJobsOf,
} from '../../../model';
import { demoOn } from '../../../demo';
import { PUBLIC_REPOS, exact, ownerOf, repoId, repoOfId, shortName, type Schemas } from './build';
import { isoOf, protoClock } from './clock';
import { firstRunOn, firstRunWorld, publicOn, savedPolicy, savedVars, turnedOn } from './world';
import { NEVER_ON } from './personaRepos';
import { finishedTestRuns, testJobsOf } from './firstJob';
import { registrationProblemOf } from './registrations';

export function apiRepository(full: string): Schemas['Repository'] {
  const isPublic = PUBLIC_REPOS.includes(shortName(full));
  // LOOK408 (D747): while Public repositories is off the pool serves no public repository; the two extra ones were never on it.
  // LOOK418: the public ones and the persona's five were never on the pool: only Turn on puts them there.
  const never = NEVER_ON.includes(full);
  const off =
    // LOOK416 (F1): on a fresh install every repository is off until its pool is turned on.
    (firstRunOn() && !turnedOn(repoId(full))) ||
    (demoOn('repooff') && shortName(full) === 'lan-link' && !turnedOn(repoId(full))) ||
    (isPublic && !publicOn()) ||
    (never && !turnedOn(repoId(full)));
  return exact<Schemas['Repository']>({
    id: repoId(full),
    full_name: full,
    owner: ownerOf(full),
    name: shortName(full),
    installation_id: 1,
    visibility: isPublic ? 'public' : 'private',
    default_branch: 'main',
    pool_on: !off,
    user_is_github_admin: true,
    user_admin_known: true,
    // LOOK370: in the small pool the settings Apply wrote are read back as saved.
    variables:
      !off
        ? savedVars(repoId(full)).map((v) => ({
            name: v.name as Schemas['RepositoryVariable']['name'],
            status: 'ok' as const,
            value: v.value,
          }))
        : [],
    // LOOK397: what the repository page saved in this tab reads back (Policy, Extra packages).
    policy: {
      priority: 10,
      max_parallel_jobs: 6,
      allow_fork_pull_requests: false,
      labels: ['self-hosted'],
      runner_groups: [],
      ...(savedPolicy(repoId(full)) as object),
    },
    checked_at: isoOf(0),
    fallback_mode: undefined,
    pool_off_at: undefined,
    archived: undefined,
    pool_off_reason: undefined,
    // LOOK397: a repository on the pool is served by a crsp machine and its webhook delivered a minute ago; one that is off has neither,
    // so the page never says "pool on" beside "jobs go to: pool off".
    routing: off
      ? undefined
      : exact<NonNullable<Schemas['Repository']['routing']>>({
          where: 'crsp',
          why: 'machine_up',
          oses: undefined,
          used_minutes: 0,
          target: undefined,
        }),
    needs_status: undefined,
    needs_why: undefined,
    ephemeral_capacity: undefined,
    webhook: off
      ? undefined
      : exact<NonNullable<Schemas['Repository']['webhook']>>({
          mode: 'webhook',
          last_delivery_at: isoOf(protoClock.t - 70),
          last_result: 'ok',
          failures_in_a_row: 0,
          polling_since: undefined,
          webhooks_off: undefined,
        }),
    // LOOK509: a repository with a runner registration that needs the person (its slot is gone, or it was made by hand and is offline).
    problem: off
      ? undefined
      : (() => {
          const text = registrationProblemOf(full);
          return text
            ? { code: 'runner_group_not_granted' as const, text, actions: [] }
            : undefined;
        })(),
    runs_on_change: undefined,
    actions_settings: undefined,
    runs_on_pr: undefined,
  });
}

export function repositoryActivity(t: number): Schemas['RepositoryActivityList'] {
  // LOOK420 (N4, D806): nothing of the demo pool has run in the First run world.
  const items = (firstRunWorld() ? [] : RUN_REPOS).map((repo) => {
    const live = liveRunsOf(repo, t);
    const q = queuedJobsOf(repo, t);
    const r = runningJobsOf(repo, t);
    const last = lastRuns(repo, t, 10);
    const jobs = finishedJobs(t).filter((j) => j.run.repo === repo);
    const failedJobs = jobs.filter(
      (j) => j.state === 'failed' || j.state === 'timed out',
    ).length;
    const passed = last.filter((x) => x.state === 'passed').length;
    return exact<Schemas['RepositoryActivity']>({
      repository_id: repoId(repo),
      repository: repo,
      state: r > 0 ? 'active' : q > 0 ? 'waiting' : 'idle',
      runs_active: live.filter((x) => x.state !== 'waiting').length,
      runs_waiting: live.filter((x) => x.state === 'waiting').length,
      jobs_running: r,
      jobs_waiting: q,
      jobs_finished: jobs.length,
      jobs_failed: failedJobs,
      last_runs: last.map((x) => ({
        run_id: x.def.id,
        attempt: x.def.attempt,
        result:
          x.state === 'passed'
            ? 'success'
            : x.state === 'cancelled'
              ? 'cancelled'
              : 'failure',
        created_at: isoOf(x.startAt),
      })),
      pass_rate: last.length ? passed / last.length : undefined,
    });
  });
  void REPOS;
  // LOOK418 (D800): a repository that was never in the runs sample shows its test job here while it runs, so the first job is seen in the pool.
  for (const j of testJobsOf()) {
    const repo = [...REPOS, ...NEVER_ON].find((r) => repoId(r) === j.repository_id);
    if (!repo || items.some((x) => x.repository === repo) || !turnedOn(j.repository_id)) continue;
    const done = finishedTestRuns().filter((x) => x.repository_id === j.repository_id);
    const running = j.state === 'running';
    const queued = j.state === 'queued';
    items.push(
      exact<Schemas['RepositoryActivity']>({
        repository_id: j.repository_id,
        repository: repo,
        state: running ? 'active' : queued ? 'waiting' : 'idle',
        runs_active: running ? 1 : 0,
        runs_waiting: queued ? 1 : 0,
        jobs_running: running ? 1 : 0,
        jobs_waiting: queued ? 1 : 0,
        jobs_finished: done.length,
        jobs_failed: 0,
        last_runs: done.map((x) => ({ run_id: x.id, attempt: 1, result: 'success' as const, created_at: isoOf(protoClock.t - x.endedAgo - x.seconds) })),
        pass_rate: done.length > 0 ? 1 : undefined,
      }),
    );
  }
  return {
    items,
    window_hours: 24,
    total: items.length,
    truncated: false,
    generated_at: isoOf(t),
  };
}

/**
 * LOOK424 (R3-5): the runs of the first job as run summaries: each passed test job and each run a merged pull request of Turn on started.
 * They are runs like any other, so the overview's "Passed, last 24 h" counts them and the Runs list shows them.
 */
export function testRunSummaries(): Schemas['RunSummary'][] {
  return finishedTestRuns().flatMap((r, i) => {
    const repo = repoOfId(r.repository_id);
    if (!repo || !turnedOn(r.repository_id)) return [];
    const end = protoClock.t - r.endedAgo;
    const start = end - r.seconds;
    return [
      exact<Schemas['RunSummary']>({
        workflow_name: r.trigger === 'workflow_dispatch' ? 'crsp test job' : 'CI',
        run_number: 1 + i,
        title: r.title,
        actor: r.trigger === 'workflow_dispatch' ? 'crsp' : 'luis-mc',
        id: r.id,
        attempt: 1,
        attempts: [1],
        repository: repo,
        repository_id: r.repository_id,
        workflow: r.trigger === 'workflow_dispatch' ? '.github/workflows/crsp-test.yml' : '.github/workflows/ci.yml',
        branch: 'main',
        head_sha: '0000000000000000000000000000000000c5f424',
        pull_request: undefined,
        trigger: r.trigger,
        html_url: `https://github.com/${repo}/actions/runs/${r.id}`,
        state: 'done',
        result: 'success',
        created_at: isoOf(start),
        completed_at: isoOf(end),
        jobs_total: 1,
        jobs_done: 1,
        jobs_failed: 0,
        jobs_passed: 1,
        jobs_cancelled: 0,
        jobs_skipped: 0,
        started_at: isoOf(start),
        overall_state: 'done',
        total_seconds: r.seconds,
      }),
    ];
  });
}
