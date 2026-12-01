// CRSP509 (RELEASE-88 layout fidelity, rule 1 of brief Q): the review prototype's demo data (LOOK76 `0b81634b`,
// `apps/console-concepts/src/data.ts`) answered by the mocked controller, so a screenshot pair shows the same pool on
// both sides. `proto-data.json` is the prototype's data module dumped once (machines, 48 jobs, runners, repositories,
// doctor findings, the Overview cards); this file maps it to the controller's API shapes. No production code reads it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Mock } from './fixtures';
import { repository, runner } from './fixtures';

interface PMachine {
  id: string;
  name: string;
  os: 'linux' | 'windows' | 'macos';
  arch: string;
  cpu: string;
  cores: number;
  memoryGb: number;
  memoryBudget: number;
  load: number;
  loadBudget: number;
  slotsUsed: number;
  slotsTotal: number;
  state: 'busy' | 'online' | 'drained' | 'offline';
  lastSeen: string;
}
interface PJob {
  id: string;
  repository: string;
  workflow: string;
  name: string;
  branch: string;
  state: string;
  machine: string | null;
  runId: number;
  labels: string[];
  queuePosition: number | null;
  plan: { machine: string; runner: string } | null;
  startsAt: string | null;
  waited: number;
  ran: number | null;
  waitReason: string | null;
  queuedAt: string;
}
interface PRunner {
  id: string;
  name: string;
  machineId: string;
  os: string;
  backend: string;
  labels: string[];
  persistence: string;
  jobId: string | null;
  online: boolean;
}
interface PRepo {
  id: string;
  fullName: string;
  poolOn: boolean;
  labels: string[];
  parallelLimit: number | null;
  priority: string;
}
interface PCard {
  machineId: string;
  memory: { percent: number };
}
interface ProtoData {
  asOf: string;
  summary: { minutesSaved: number; savedCents: number };
  machines: PMachine[];
  jobs: PJob[];
  runners: PRunner[];
  repositories: PRepo[];
  cards: PCard[];
}

export const PROTO: ProtoData = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'proto-data.json'), 'utf8'),
) as ProtoData;

/** The prototype's clock, `2026-11-29 14:32`, as the instant the app runs at (UTC). */
export const PROTO_NOW = new Date(`${PROTO.asOf.replace(' ', 'T')}:00Z`);
const ago = (seconds: number) =>
  new Date(PROTO_NOW.getTime() - seconds * 1000).toISOString();
const stamp = (s: string) => new Date(`${s.replace(' ', 'T')}Z`).toISOString();

const machineIdOf = (name: string | null) =>
  PROTO.machines.find((m) => m.name === name)?.id ?? undefined;
const repoIdOf = (full: string) =>
  PROTO.repositories.findIndex((r) => r.fullName === full) + 1;
const jobId = (id: string) => Number(id.replace(/^j-/, ''));

const RESULT: Record<string, string> = {
  succeeded: 'success',
  failed: 'failure',
  cancelled: 'cancelled',
  timed_out: 'timed_out',
  lost: 'lost',
};

/** One prototype job as the controller's `Job`. */
export function protoJob(j: PJob) {
  const waiting = j.state === 'queued' || j.state === 'reserved';
  const done = j.state in RESULT;
  const ran = j.ran ?? 0;
  const machine_id = machineIdOf(j.machine ?? j.plan?.machine ?? null);
  const runnerName = j.machine ? (j.plan?.runner ?? `${j.machine}-1`) : undefined;
  return {
    id: jobId(j.id),
    repository: j.repository,
    repository_id: repoIdOf(j.repository),
    run_id: j.runId,
    run_attempt: 1,
    github_job_id: jobId(j.id),
    workflow: j.workflow,
    job_name: j.name,
    node_id: j.name,
    job_ident: `${j.repository} / ${j.workflow} / ${j.name}`,
    head_sha: 'a1b2c3d4e5f6',
    trigger: 'push',
    branch: j.branch,
    labels: j.labels,
    state: waiting ? 'queued' : done ? 'done' : 'running',
    ...(waiting
      ? {
          wait_reason: j.waitReason ?? 'free_slot',
          queue_position: j.queuePosition ?? undefined,
          ...(j.waitReason === 'reserved' ? { reserved_since: ago(30) } : {}),
        }
      : {}),
    ...(done ? { result: RESULT[j.state], completed_at: ago(0), run_seconds: ran } : {}),
    created_at: stamp(`2026-11-29 ${j.queuedAt.split(' ').pop()}:00`),
    queued_at: stamp(`2026-11-29 ${j.queuedAt.split(' ').pop()}:00`),
    github_wait_seconds: j.waited,
    ...(j.state === 'running' || done ? { started_at: ago(ran) } : {}),
    ...(machine_id && !waiting
      ? { machine_id, runner_name: runnerName, backend: 'docker' }
      : {}),
    matrix: [],
    needs: [],
    html_url: `https://github.com/${j.repository}/actions/runs/${j.runId}`,
  };
}

/** One prototype machine as the controller's `Machine`. */
export function protoMachine(m: PMachine) {
  const card = PROTO.cards.find((c) => c.machineId === m.id);
  const running = PROTO.jobs.filter(
    (j) => j.machine === m.name && (j.state === 'running' || j.state === 'starting'),
  );
  return {
    id: m.id,
    name: m.name,
    os: m.os,
    arch: m.arch === 'amd64' ? 'x64' : 'arm64',
    state: m.state === 'drained' ? 'drained' : 'active',
    online: m.state !== 'offline',
    accepting: m.state === 'busy' || m.state === 'online',
    taking:
      m.state === 'drained'
        ? { taking_jobs: false, reason: 'stopped' }
        : { taking_jobs: m.state !== 'offline' },
    is_controller: false,
    facts: { cpu_model: m.cpu, cores: m.cores, memory_bytes: m.memoryGb * 2 ** 30 },
    backends: [
      { name: 'docker', present: true, usable: true, allowed: true, version: '27' },
    ],
    settings: {
      budget_memory_pct: m.memoryBudget,
      budget_cpu_pct: m.loadBudget,
      job_slots: m.slotsTotal,
      light_slots: m.slotsTotal,
      heavy_slots: 0,
      allowed_backends: ['docker'],
      drain_timeout_minutes: 30,
      windows_symlink_right: false,
    },
    load: {
      memory_pct: card?.memory.percent ?? m.load,
      cpu_pct: m.load,
      memory_known: true,
      cpu_known: true,
      sampled_at: stamp(m.lastSeen),
      stale: m.state === 'offline',
    },
    slots_used: m.slotsUsed,
    last_seen_at: stamp(m.lastSeen),
    running_jobs: running.map(protoJob),
  };
}

export const protoMachines = () => PROTO.machines.map(protoMachine);
export const protoJobs = () => PROTO.jobs.map(protoJob);

/** The overview snapshot: the machines, the queue and the running jobs of the prototype. */
export function protoOverview() {
  const jobs = protoJobs();
  const queued = jobs.filter((j) => j.state === 'queued');
  const running = PROTO.jobs
    .filter((j) => j.state === 'running' || j.state === 'starting')
    .map((j) => {
      const out = protoJob(j);
      if (j.state === 'starting') delete (out as { started_at?: string }).started_at;
      return out;
    });
  return {
    machines: protoMachines(),
    queued_count: queued.length,
    queued,
    waiting: queued.map((j) => ({
      job_id: j.id,
      repository: j.repository,
      job_name: j.job_name,
      reason: j.wait_reason,
      words: j.wait_reason?.replace(/_/g, ' ') ?? '',
    })),
    running,
    minutes_saved_today: [{ os: 'linux', minutes: PROTO.summary.minutesSaved }],
    last_event_id: '1',
  };
}

/** Answers every call the console's screens make with the prototype's pool. Call after `openRoute` built the mock
 * and before the page loads (or reload after). */
export function protoData(mock: Mock): Mock {
  const machines = protoMachines();
  const jobs = protoJobs();
  const money = PROTO.summary.savedCents / 100;
  mock.on('GET', '/api/v1/overview', protoOverview());
  mock.on('GET', '/api/v1/machines', { items: machines });
  mock.on(
    'GET',
    '/api/v1/machines/:id',
    (_c: unknown, p: Record<string, string>) =>
      machines.find((m) => m.id === p.id) ?? machines[0],
  );
  mock.on('GET', '/api/v1/jobs', (c: { query: URLSearchParams }) => {
    const state = c.query.get('state');
    const items = state ? jobs.filter((j) => j.state === state) : jobs;
    return { items, total: items.length };
  });
  mock.on(
    'GET',
    '/api/v1/jobs/:id',
    (_c: unknown, p: Record<string, string>) =>
      jobs.find((j) => String(j.id) === p.id) ?? jobs[0],
  );
  const runners = PROTO.runners.map((r) =>
    runner({
      id: r.id,
      name: r.name,
      machine_id: r.machineId,
      machine_name: PROTO.machines.find((m) => m.id === r.machineId)?.name,
      os: r.os,
      kind: r.persistence === 'ephemeral' ? 'ephemeral' : 'persistent',
      backend: r.backend,
      labels: r.labels,
      state: !r.online ? 'offline' : r.jobId ? 'busy' : 'idle',
      keeps_state: r.persistence !== 'ephemeral',
    }),
  );
  mock.on('GET', '/api/v1/runners', { items: runners });
  mock.on(
    'GET',
    '/api/v1/runners/:id',
    (_c: unknown, p: Record<string, string>) =>
      runners.find((r) => r.id === p.id) ?? runners[0],
  );
  mock.on('GET', '/api/v1/github/repositories', {
    stale: { stale: false },
    items: PROTO.repositories.map((r, i) => {
      const [owner, name] = r.fullName.split('/');
      return repository({
        id: i + 1,
        full_name: r.fullName,
        owner,
        name,
        pool_on: r.poolOn,
        policy: {
          priority: r.priority === 'high' ? 20 : 10,
          max_parallel_jobs: r.parallelLimit ?? 0,
          allow_fork_pull_requests: false,
          labels: r.labels,
          runner_groups: [],
        },
      });
    }),
  });
  mock.on('GET', '/api/v1/savings', {
    range: 'today',
    from: '2026-11-29T00:00:00Z',
    to: PROTO_NOW.toISOString(),
    total: {
      key: 'all',
      jobs: PROTO.jobs.length,
      minutes: PROTO.summary.minutesSaved,
      money,
      public_minutes: 0,
    },
    by_repository: [],
    by_os: [
      {
        key: 'linux',
        jobs: PROTO.jobs.length,
        minutes: PROTO.summary.minutesSaved,
        money,
        public_minutes: 0,
      },
    ],
    by_machine: [],
    not_priced: 0,
    note: 'Estimate.',
    source_url: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
    copied_on: '2026-11-01',
    rates_changed: false,
  });
  return mock;
}
