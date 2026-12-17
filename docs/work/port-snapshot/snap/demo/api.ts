// LOOK240: the demo controller of the Themes as CSS section. The handlers are main's e2e fixtures (the stack the
// console review spec uses, plus the run page fixture); this file only adds a busier pool so the pictures have jobs to
// draw, and answers the update endpoints the fixtures route separately.
import { machine, overview, signedIn } from './fixtures';
import { doneJob, jobsAndDoctor, queuedJob, runningJob } from './jobs-doctor-fixtures';
import { insightsApi } from './insights-fixtures';
import { reviewApi } from './review-fixtures';
import { RUN } from './run-page-fixture';
import { installProtoApi } from './proto';

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

/** Three machines, four jobs running and two waiting: enough for every view to show something. */
function busyPool() {
  const run = (
    id: number,
    name: string,
    repo: string,
    m: string,
    slot: number,
    min: number,
  ) => ({
    ...runningJob,
    id,
    job_name: name,
    node_id: name,
    repository: repo,
    machine_id: m,
    slot,
    started_at: ago(min),
  });
  const running = [
    run(6, 'build', 'octo/app', 'm1', 1, 7.1),
    run(7, 'unit tests', 'octo/app', 'm1', 2, 5.3),
    run(8, 'lint', 'octo/site', 'm2', 1, 2.6),
    run(9, 'e2e', 'octo/api', 'm3', 1, 3.7),
  ];
  const machines = [
    machine({ slots_used: 2, running_jobs: running.slice(0, 2) }),
    machine({
      id: 'm2',
      name: 'build-2',
      os: 'linux',
      arch: 'arm64',
      slots_used: 1,
      load: {
        memory_pct: 62,
        cpu_pct: 71,
        memory_known: true,
        cpu_known: true,
        sampled_at: ago(0),
        stale: false,
      },
      running_jobs: running.slice(2, 3),
    }),
    machine({
      id: 'm3',
      name: 'mac-mini',
      os: 'macos',
      arch: 'arm64',
      slots_used: 1,
      load: {
        memory_pct: 35,
        cpu_pct: 18,
        memory_known: true,
        cpu_known: true,
        sampled_at: ago(0),
        stale: false,
      },
      running_jobs: running.slice(3),
    }),
  ];
  const queued = [
    { ...queuedJob, queued_at: ago(3), created_at: ago(4) },
    {
      ...queuedJob,
      id: 10,
      job_name: 'package',
      node_id: 'package',
      repository: 'octo/site',
      queued_at: ago(1),
      created_at: ago(2),
      wait_reason: 'no_runner',
      wait_text: 'no runner has the label gpu',
    },
  ];
  return { machines, running, queued };
}

export function installDemoApi(): void {
  const pool = busyPool();
  const page = (items: unknown[]) => ({
    items,
    total: items.length,
    stale: { stale: false },
  });
  const mock = reviewApi(insightsApi(jobsAndDoctor(signedIn())))
    .on('GET', '/api/v1/overview', {
      ...overview(pool.machines),
      running: pool.running,
      queued_count: pool.queued.length,
    })
    .on('GET', '/api/v1/machines', { items: pool.machines })
    .on(
      'GET',
      '/api/v1/machines/:id',
      (_c: unknown, p: Record<string, string>) =>
        pool.machines.find((m) => m.id === p.id) ?? pool.machines[0],
    )
    .on('GET', '/api/v1/jobs', (c: { query: URLSearchParams }) => {
      const s = c.query.get('state');
      if (s === 'queued') return page(pool.queued);
      if (s === 'running') return page(pool.running);
      return page([1, 2, 3].map((i) => doneJob(i)));
    })
    .on('GET', '/api/v1/runs/:id', RUN)
    // The log of a job, as main's jobs-doctor spec answers it (LOG_STEPS, LOG_LINES there), for the one step of the job fixture.
    .on('GET', '/api/v1/jobs/:id/log', {
      available: true,
      step: 1,
      steps: [{ number: 1, name: 'Set up job', state: 'passed', lines: 1, seconds: 10 }],
      lines: [{ n: 1, text: 'Current runner version', kind: 'plain' }],
    })
    .on('GET', '/api/v1/update/status', {
      state: 'up_to_date',
      current: '1.4.0',
      available: null,
      required: false,
      policy: 'automatic_when_idle',
      window: null,
      next_check_at: null,
      failures: null,
      waiting_for_jobs: false,
    })
    .on('GET', '/api/v1/update/history', [])
    .on('GET', '/api/v1/update/fleet', [])
    .on('GET', '/api/v1/update/policy', []);
  installProtoApi(mock);
  mock.install();
}
