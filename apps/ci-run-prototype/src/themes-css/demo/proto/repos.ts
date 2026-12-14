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
import { exact, ownerOf, repoId, shortName, type Schemas } from './build';
import { isoOf } from './clock';
import { WORLD_REPOS, res23, savedVars, turnedOn } from './world';

export function apiRepository(full: string): Schemas['Repository'] {
  // LOOK368: in the small pool of `?world=res23` the two repositories start with the pool off (Turn on shows the Review).
  const world = res23() ? WORLD_REPOS[full] : undefined;
  const off = world
    ? !turnedOn(repoId(full))
    : demoOn('repooff') && shortName(full) === 'lan-link';
  return exact<Schemas['Repository']>({
    id: repoId(full),
    full_name: full,
    owner: ownerOf(full),
    name: shortName(full),
    installation_id: 1,
    visibility: world ?? 'private',
    default_branch: 'main',
    pool_on: !off,
    user_is_github_admin: true,
    user_admin_known: true,
    // LOOK370: in the small pool the settings Apply wrote are read back as saved.
    variables:
      world && !off
        ? savedVars(repoId(full)).map((v) => ({
            name: v.name as Schemas['RepositoryVariable']['name'],
            status: 'ok' as const,
            value: v.value,
          }))
        : [],
    policy: {
      priority: 10,
      max_parallel_jobs: 6,
      allow_fork_pull_requests: false,
      labels: ['self-hosted'],
      runner_groups: [],
    },
    checked_at: isoOf(0),
    fallback_mode: undefined,
    pool_off_at: undefined,
    archived: undefined,
    pool_off_reason: undefined,
    routing: undefined,
    needs_status: undefined,
    needs_why: undefined,
    ephemeral_capacity: undefined,
    webhook: undefined,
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
