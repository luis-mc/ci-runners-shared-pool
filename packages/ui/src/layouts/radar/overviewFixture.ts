// Overview data shaped like the console's own, for the tests of the Radar Overview (CRSP508).
import type { OverviewScreenData, ScreenJob, ScreenMachine } from '../registry';

const machine = (
  id: string,
  os: string,
  arch: string,
  slots: number,
  over: Partial<ScreenMachine> = {},
): ScreenMachine => ({
  id,
  name: id,
  os,
  arch,
  state: 'active',
  online: true,
  slots_used: 0,
  settings: { job_slots: slots, budget_cpu_pct: 80, budget_memory_pct: 80 },
  ...over,
});

let next = 1;
const job = (
  over: Partial<ScreenJob> & Pick<ScreenJob, 'repository' | 'job_name'>,
): ScreenJob => ({
  id: next++,
  run_id: 500 + next,
  labels: ['pool-main'],
  state: 'queued',
  ...over,
});

export function fixtureData(): OverviewScreenData {
  next = 1;
  const running = [
    job({
      repository: 'octo/app',
      job_name: 'unit',
      state: 'running',
      machine_id: 'build-1',
      started_at: '2026-11-29T14:00:00Z',
    }),
    job({
      repository: 'octo/app',
      job_name: 'build',
      state: 'running',
      machine_id: 'build-1',
      started_at: '2026-11-29T14:10:00Z',
    }),
    job({
      repository: 'octo/api',
      job_name: 'migrations',
      state: 'running',
      machine_id: 'build-2',
      started_at: '2026-11-29T14:05:00Z',
    }),
  ];
  const queued = [
    job({
      repository: 'octo/infra',
      job_name: 'terraform plan',
      wait_reason: 'no_runner_with_labels',
      labels: ['pool-infra'],
    }),
    job({ repository: 'octo/app', job_name: 'lint', wait_reason: 'free_slot' }),
    job({ repository: 'octo/app', job_name: 'e2e', wait_reason: 'load_over_budget' }),
    job({
      repository: 'octo/api',
      job_name: 'deploy check',
      wait_reason: 'repository_parallel_limit',
    }),
    job({
      repository: 'octo/mobile',
      job_name: 'archive',
      wait_reason: 'machine_drained',
    }),
    job({ repository: 'octo/mobile', job_name: 'fresh' }),
  ];
  return {
    machines: [
      machine('build-1', 'linux', 'amd64', 4, {
        slots_used: 2,
        load: { cpu_pct: 50, memory_pct: 60 },
      }),
      machine('build-2', 'linux', 'amd64', 2, { slots_used: 1, load: { cpu_pct: 90 } }),
      machine('mac-1', 'darwin', 'arm64', 2, { state: 'drained' }),
      machine('win-1', 'windows', 'amd64', 2, { online: false }),
    ],
    running,
    queued,
    queuedCount: queued.length,
    asOf: Date.parse('2026-11-29T14:32:00Z'),
  };
}
