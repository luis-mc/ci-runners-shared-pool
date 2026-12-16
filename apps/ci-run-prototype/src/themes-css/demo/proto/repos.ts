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
import { PUBLIC_REPOS, exact, ownerOf, repoId, shortName, type Schemas } from './build';
import { isoOf, protoClock } from './clock';
import { publicOn, savedPolicy, savedVars, turnedOn } from './world';

export function apiRepository(full: string): Schemas['Repository'] {
  const isPublic = PUBLIC_REPOS.includes(shortName(full));
  // LOOK408 (D747): while Public repositories is off the pool serves no public repository; the two extra ones were never on it.
  const never = full.endsWith('/aboutme') || full.endsWith('/wc26-sticker-tracker');
  const off =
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
    problem: undefined,
    runs_on_change: undefined,
    actions_settings: undefined,
    runs_on_pr: undefined,
  });
}

export function repositoryActivity(t: number): Schemas['RepositoryActivityList'] {
  const items = RUN_REPOS.map((repo) => {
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
  return {
    items,
    window_hours: 24,
    total: items.length,
    truncated: false,
    generated_at: isoOf(t),
  };
}
