// CRSP736: mocked answers for the endpoints the CRSP, Pool and Setup port reads (CRSP724). Shapes follow the contract of
// CRSP728 (repository activity, runs q/workflow/actor, job usage facts: packages/contract/openapi.yaml on branch
// CRSP728-insight-apis). Run log search and recommendations are not in a pushed contract yet: their shapes follow the
// seams in screens/crsp/common/model/seams.ts (RunLogHit, Recommendation); rewrite those two when CRSP729 and CRSP730 land.
type Mockish<M> = { on: (method: string, path: string, reply: unknown) => M };

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const lastRun = (run_id: number, result: string, minutes: number) => ({
  run_id,
  attempt: 1,
  result,
  created_at: ago(minutes),
});

/** GET /api/v1/repositories/activity: two busy repositories and one idle one (RepositoryActivityList). */
export const repositoryActivity = () => ({
  items: [
    {
      repository_id: 7,
      repository: 'octo/app',
      state: 'active',
      runs_active: 1,
      runs_waiting: 1,
      jobs_running: 2,
      jobs_waiting: 3,
      jobs_finished: 42,
      jobs_failed: 3,
      pass_rate: 0.8,
      last_runs: [
        lastRun(120, 'success', 10),
        lastRun(119, 'failure', 40),
        lastRun(118, 'success', 90),
        lastRun(117, 'success', 150),
        lastRun(116, 'success', 200),
      ],
    },
    {
      repository_id: 8,
      repository: 'octo/docs',
      state: 'waiting',
      runs_active: 0,
      runs_waiting: 1,
      jobs_running: 0,
      jobs_waiting: 1,
      jobs_finished: 6,
      jobs_failed: 0,
      pass_rate: 1,
      last_runs: [lastRun(90, 'success', 300)],
    },
    {
      repository_id: 9,
      repository: 'octo/desktop',
      state: 'idle',
      runs_active: 0,
      runs_waiting: 0,
      jobs_running: 0,
      jobs_waiting: 0,
      jobs_finished: 0,
      jobs_failed: 0,
      last_runs: [],
    },
  ],
  window_hours: 24,
  total: 3,
  truncated: false,
  generated_at: new Date().toISOString(),
});

/** GET /api/v1/jobs/{jobId}/usage-facts (JobUsageFacts); a field left out hides its row. */
export const jobUsageFacts = (jobId: number, over: Record<string, unknown> = {}) => ({
  job_id: jobId,
  disk_written_bytes: 734_003_200,
  machine_load_at_start: { at: ago(30), cpu_pct: 41, memory_pct: 63 },
  runner_prepared: { seconds: 6, kind: 'fresh' },
  ...over,
});

/** The same job with no recorded fact (a job from before CRSP728): the usage card shows nothing extra. */
export const jobUsageFactsAbsent = (jobId: number) => ({ job_id: jobId });

/** Provisional (CRSP729 not pushed): hits of "Search all logs" on a run, shaped like `RunLogHit` in seams.ts. */
export const runLogSearch = (jobId = 1) => ({
  items: [
    { jobId, step: 2, no: 14, text: 'error TS2322: Type string is not assignable' },
    { jobId, step: 2, no: 15, text: 'error TS2322: Type number is not assignable' },
  ],
});

/** Provisional (CRSP730 not pushed): advice for a machine or runner, shaped like `Recommendation` in seams.ts. */
export const recommendations = () => ({
  items: [
    {
      id: 'disk-near-full',
      text: 'The disk of build-1 is 91% full; free the build cache.',
      action: { label: 'Compact Docker', to: '/pool/machines/m1' },
    },
    { id: 'idle-runner', text: 'This runner took no job in the last 7 days.' },
  ],
});

/**
 * Adds the new endpoints to a mock: the repository activity, the runs filters (a `q`, `workflow` or `actor` query is
 * answered with the same page; a spec that needs filtering overrides `/api/v1/runs`), job usage facts and, provisionally,
 * run log search and recommendations. Returns the mock so it chains.
 */
export const crspInsights = <M extends Mockish<M>>(
  mock: M,
  jobIds: number[] = [1],
): M => {
  let m = mock.on('GET', '/api/v1/repositories/activity', repositoryActivity());
  for (const id of jobIds)
    m = m.on('GET', `/api/v1/jobs/${id}/usage-facts`, jobUsageFacts(id));
  return m
    .on('GET', '/api/v1/runs/:id/log-search', runLogSearch())
    .on('GET', '/api/v1/recommendations', recommendations());
};
