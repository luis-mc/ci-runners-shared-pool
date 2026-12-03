// CRSP509 (RELEASE-88 layout fidelity, rule 1 of brief Q): the review prototype's demo data (LOOK76 `0b81634b`,
// `apps/console-concepts/src/data.ts`) answered by the mocked controller, so a screenshot pair shows the same pool on
// both sides. `proto-data.json` is the prototype's data module dumped once (machines, 48 jobs, runners, repositories,
// doctor findings, the Overview cards); this file maps it to the controller's API shapes. No production code reads it.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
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
  pool: { cpus: number; memoryGib: number } | null;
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
  /** The state of its routing variables in the prototype: set, missing or differs. */
  variables: string;
}
interface PCard {
  machineId: string;
  cpu: { percent: number | null };
  memory: { percent: number | null };
}
interface ProtoData {
  asOf: string;
  summary: { minutesSaved: number; savedCents: number };
  machines: PMachine[];
  jobs: PJob[];
  runners: PRunner[];
  repositories: PRepo[];
  cards: PCard[];
  timeline: PTimeline;
}
interface PSpan {
  jobId: string;
  label: string;
  repository: string;
  state: string;
  start: number;
  end: number | null;
  endLo: number | null;
  endHi: number | null;
  waitFrom: number | null;
}
/** The prototype's "Jobs over time" (its `buildTimeline` output, dumped once): the window in minutes from
 * `windowStart`, and per machine its slot lines and its waiting row with the job bars placed by minute. */
interface PTimeline {
  windowStart: string;
  windowMinutes: number;
  nowMinute: number;
  machines: {
    machineId: string;
    name: string;
    slots: PSpan[][];
    waiting: PSpan[];
  }[];
}

export const PROTO: ProtoData = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'proto-data.json'), 'utf8'),
) as ProtoData;

/** The prototype's clock, `2026-11-29 14:32`, as the instant the app runs at (UTC). */
/** The prototype's suggestions, as its pages module writes them (title, repository, fix, minutes a week). */
const PROTO_SUGGESTIONS: readonly {
  kind: string;
  area: 'waits' | 'workflows' | 'pool' | 'tests';
  title: string;
  repository: string;
  fix: string;
  minutes: number;
  action?: 'machine_slots' | 'repo_parallel_limit';
}[] = [
  {
    kind: 'wait.slot',
    area: 'waits',
    title: 'Jobs wait a median of 4 min for a slot on the linux pool',
    repository: 'octo/app',
    fix: 'Add 1 job slot to build-linux-01. The p95 wait would fall from about 9 min to about 3 min.',
    minutes: 190,
    action: 'machine_slots',
  },
  {
    kind: 'workflow.timeout',
    area: 'workflows',
    title: 'Jobs in ci.yml have no timeout',
    repository: 'octo/api',
    fix: 'Give each job a timeout-minutes so a stuck job frees its slot.',
    minutes: 45,
  },
  {
    kind: 'wait.parallel_limit',
    area: 'waits',
    title: 'octo/app waited for its parallel limit while slots were free',
    repository: 'octo/app',
    fix: 'Raise the parallel jobs limit of octo/app from 2 to 3.',
    minutes: 30,
    action: 'repo_parallel_limit',
  },
  {
    kind: 'cache.near_cap',
    area: 'pool',
    title: 'The Rust build cache of build-linux-02 is near its cap',
    repository: 'octo/data',
    fix: 'Wipe it when its running jobs end, or raise its cap from 50 GB to 80 GB.',
    minutes: 22,
  },
  {
    kind: 'test.over_limit',
    area: 'tests',
    title: '3 unit tests run over their limit',
    repository: 'octo/api',
    fix: 'Make the slowest tests faster or move them to the integration suite.',
    minutes: 12,
  },
];

export const PROTO_NOW = new Date(`${PROTO.asOf.replace(' ', 'T')}:00Z`);
const ago = (seconds: number) =>
  new Date(PROTO_NOW.getTime() - seconds * 1000).toISOString();
const stamp = (s: string) => new Date(`${s.replace(' ', 'T')}Z`).toISOString();

const machineIdOf = (name: string | null) =>
  PROTO.machines.find((m) => m.name === name)?.id ?? undefined;
const repoIdOf = (full: string) =>
  PROTO.repositories.findIndex((r) => r.fullName === full) + 1;
/** "14:36" on the prototype's day as seconds from its clock, a forecast with no spread. */
const eta = (hhmm: string) => {
  const secs =
    (new Date(`2026-11-29T${hhmm}:00Z`).getTime() - PROTO_NOW.getTime()) / 1000;
  return { p50: secs, lo: secs, hi: secs };
};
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
  const held = PROTO.runners.find((r) => r.jobId === j.id)?.name;
  const runnerName = j.machine ? (held ?? j.plan?.runner ?? `${j.machine}-1`) : undefined;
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
          // The prototype's forecast ("starts about 14:36") and its planned machine and runner.
          ...(j.startsAt ? { queue_eta: eta(j.startsAt) } : {}),
          ...(j.plan
            ? {
                runner: {
                  id: j.plan.runner,
                  name: j.plan.runner,
                  kind: 'ephemeral',
                  machine_id: machineIdOf(j.plan.machine),
                  machine_name: j.plan.machine,
                },
              }
            : {}),
        }
      : {}),
    // finished at the time the prototype shows: queued, waited, then ran
    ...(done
      ? {
          result: RESULT[j.state],
          completed_at: new Date(
            Date.parse(stamp(`2026-11-29 ${j.queuedAt.split(' ').pop()}:00`)) +
              ((j.waited ?? 0) + ran) * 1000,
          ).toISOString(),
          run_seconds: ran,
        }
      : {}),
    created_at: stamp(`2026-11-29 ${j.queuedAt.split(' ').pop()}:00`),
    queued_at: stamp(`2026-11-29 ${j.queuedAt.split(' ').pop()}:00`),
    github_wait_seconds: j.waited,
    ...(j.state === 'running' || done ? { started_at: ago(ran) } : {}),
    ...(machine_id && !waiting
      ? {
          machine_id,
          runner_name: runnerName,
          backend: 'docker',
          runner: {
            id: runnerName,
            name: runnerName,
            kind: 'ephemeral',
            machine_id,
            machine_name: j.machine,
          },
        }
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
    arch: m.arch,
    ...(m.os === 'windows' ? { container_os: 'linux' } : {}),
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
      // The pool size the prototype's cards show in their titles ("8 CPU / 24 GiB").
      ...(m.pool ? { pool_cpus: m.pool.cpus, pool_memory_gib: m.pool.memoryGib } : {}),
    },
    // A card whose load the prototype does not know ("not known", the stopped mac) has no load sample.
    load:
      card && card.cpu.percent === null
        ? { memory_known: false, cpu_known: false, stale: false }
        : {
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

/** The prototype's job history as the controller's `Timeline`: the same window (11:32 to 17:32 with now at 14:32), the
 * same slot lines per machine plus a waiting row, every bar at its start and end. */
export function protoTimeline() {
  const t = PROTO.timeline;
  const day = PROTO.asOf.split(' ')[0];
  const zero = new Date(`${day}T${t.windowStart}:00Z`).getTime();
  const at = (minute: number) => new Date(zero + minute * 60_000).toISOString();
  const rows: Record<string, unknown>[] = [];
  const bars: Record<string, unknown>[] = [];
  const bar = (rowId: string, s: PSpan) => {
    bars.push({
      id: `t-${s.jobId}`,
      job_id: jobId(s.jobId),
      row_id: rowId,
      state: s.state,
      label: s.label,
      repository: s.repository,
      start: at(s.start),
      ...(s.end === null ? {} : { end: at(s.end) }),
      ...(s.endLo === null ? {} : { end_lo: at(s.endLo) }),
      ...(s.endHi === null ? {} : { end_hi: at(s.endHi) }),
      ...(s.waitFrom === null ? {} : { wait_from: at(s.waitFrom) }),
      detail: s.state.replace(/_/g, ' '),
    });
  };
  for (const m of t.machines) {
    m.slots.forEach((spans, i) => {
      const key = `${m.machineId}:${i + 1}`;
      rows.push({
        key,
        machine_id: m.machineId,
        machine_name: m.name,
        slot: i + 1,
        label: `${m.name} slot ${i + 1}`,
      });
      for (const s of spans) bar(key, s);
    });
    const wait = `${m.machineId}:waiting`;
    rows.push({
      key: wait,
      machine_id: m.machineId,
      machine_name: m.name,
      label: `${m.name} waiting`,
    });
    for (const s of m.waiting) bar(wait, s);
  }
  return {
    now: PROTO_NOW.toISOString(),
    from: at(0),
    to: at(t.windowMinutes),
    rows,
    bars,
    more_before: false,
  };
}

/** Answers every call the console's screens make with the prototype's pool. Call after `openRoute` built the mock
 * and before the page loads (or reload after). */
export function protoData(mock: Mock): Mock {
  const machines = protoMachines();
  const jobs = protoJobs();
  const money = PROTO.summary.savedCents / 100;
  // The prototype's account line reads "demo-admin".
  mock.on('GET', '/api/v1/me', {
    user: { id: 1, login: 'demo-admin', role: 'owner', added_at: '2026-11-01T10:00:00Z' },
    csrf: 'tok',
    github_signin: { state: 'active', expires_at: '2026-12-29T18:30:00Z' },
  });
  mock.on('GET', '/api/v1/overview', protoOverview());
  mock.on('GET', '/api/v1/machines', { items: machines });
  mock.on(
    'GET',
    '/api/v1/machines/:id',
    (_c: unknown, p: Record<string, string>) =>
      machines.find((m) => m.id === p.id) ?? machines[0],
  );
  // The prototype's uptime of a machine (its machine page, section Uptime).
  const at = (s: string) => stamp(`${s}:00`);
  const period = (
    from: string,
    secs: number | null,
    offline: boolean,
    reason: string,
  ) => ({
    started_at: at(from),
    ...(secs === null
      ? {}
      : { ended_at: new Date(new Date(at(from)).getTime() + secs * 1000).toISOString() }),
    offline,
    reason,
  });
  const win = (window: string, total: number, up: number, taking: number) => ({
    window,
    covered_seconds: total,
    online_seconds: Math.round((total * up) / 100),
    taking_seconds: Math.round((total * taking) / 100),
    uptime_pct: up,
    taking_pct: taking,
  });
  mock.on(
    'GET',
    '/api/v1/machines/:id/uptime',
    (_c: unknown, p: Record<string, string>) => ({
      machine_id: p.id,
      watched: true,
      since: '2026-10-01T00:00:00Z',
      windows: [
        win('24h', 86400, 99.6, 91.2),
        win('7d', 7 * 86400, 99.9, 96.8),
        win('30d', 30 * 86400, 99.7, 97.5),
      ],
      periods: [
        period('2026-11-29 13:58', null, false, 'busy'),
        period('2026-11-29 09:12', 250, false, 'busy'),
        period('2026-11-28 23:40', 720, false, 'stopped'),
        period('2026-11-27 04:02', 150, true, 'heartbeat_lost'),
        period('2026-11-26 17:20', 2460, false, 'disk_low'),
        period('2026-11-24 08:05', 540, true, 'controller_stopped'),
        period('2026-11-22 19:33', 3900, false, 'mode_paused'),
        period('2026-11-19 12:48', 180, true, 'clock_skew'),
      ],
    }),
  );
  mock.on('GET', '/api/v1/jobs', (c: { query: URLSearchParams }) => {
    const state = c.query.get('state');
    const runner = c.query.get('runner');
    const byState = state ? jobs.filter((j) => j.state === state) : jobs;
    // The runner filter reads the runner a job ran on, or the one it is planned for.
    const items = runner
      ? byState.filter((j) => (j.runner_name ?? j.runner?.name) === runner)
      : byState;
    return { items, total: items.length };
  });
  // The prototype's Run screen: run 4120 on octo/app with its six jobs (two waiting, one starting, two running, one finished).
  const runJobs = ['j-4120', 'j-4110', 'j-4109', 'j-4108', 'j-4107', 'j-4077'].flatMap(
    (id) => {
      const j = PROTO.jobs.find((x) => x.id === id);
      if (!j) return [];
      const out = protoJob(j) as Record<string, unknown>;
      if (j.state === 'starting') delete out.started_at;
      const host = j.machine ?? j.plan?.machine;
      const runner = host
        ? {
            id: `${host}-r`,
            name: `${host}-r`,
            kind: 'ephemeral',
            machine_id: out.machine_id,
            machine_name: host,
          }
        : undefined;
      return [{ ...out, run_id: 4120, ...(runner && !out.runner ? { runner } : {}) }];
    },
  );
  mock.on('GET', '/api/v1/runs/:id', () => ({
    id: 4120,
    attempt: 1,
    attempts: [1],
    repository: 'octo/app',
    repository_id: 7,
    workflow: 'CI',
    branch: 'feat/billing-page',
    head_sha: 'a1b2c3d4e5f6',
    trigger: 'push',
    html_url: 'https://github.com/octo/app/actions/runs/4120',
    state: 'running',
    created_at: stamp('2026-11-29 14:20:00'),
    jobs_total: 6,
    jobs_done: 1,
    jobs_failed: 0,
    total_seconds: 0,
    overall_state: 'running',
    started_next: [],
    jobs: runJobs,
    edges: [],
    critical_path: [],
    graph: { source: 'workflow_file', dynamic_nodes: [] },
  }));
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
        // CRSP509: the prototype's variable state of each repository (set, missing, differs) and, for one that uses the
        // pool, that its jobs can run, so Pool setup groups them as the prototype does.
        variables: [
          {
            name: 'CRSP_RUNS_ON_LINUX',
            status:
              r.variables === 'missing'
                ? 'missing'
                : r.variables === 'differs'
                  ? 'wrong'
                  : 'ok',
          },
        ],
        ...(r.poolOn ? { needs_status: 'ready' } : {}),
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
  mock.on('GET', '/api/v1/timeline', protoTimeline());
  // CRSP509: the prototype's five suggestions (its pages module), as findings of the insights API. Sure? and Who decides
  // are the app's own reading of a finding (an action crsp can make is sure and your yes), so only the two that name
  // such an action (a job slot, a parallel limit) carry one.
  const findings = PROTO_SUGGESTIONS.map((f, i) => ({
    id: i + 1,
    kind: f.kind,
    scope: 'repo',
    repository_id: repoIdOf(f.repository),
    repository: f.repository,
    area: f.area,
    title: f.title,
    fix: f.fix,
    evidence: {},
    minutes_saved_week: f.minutes,
    ...(f.action ? { action_kind: f.action } : {}),
    first_seen: ago(3 * 86_400 + i * 60),
    last_seen: ago(300),
  }));
  mock.on('GET', '/api/v1/insights/findings', {
    items: findings,
    total: findings.length,
  });
  mock.on(
    'GET',
    '/api/v1/insights/findings/:id',
    (_c: unknown, p: Record<string, string>) =>
      findings.find((f) => String(f.id) === p.id) ?? findings[0],
  );
  mock.on('GET', '/api/v1/insights/summary', {
    open: findings.length,
    minutes_saved_week: findings.reduce((n, f) => n + f.minutes_saved_week, 0),
    enough_data: true,
  });
  return mock;
}

/** The live stream as a controller's: open, its first event the prototype's snapshot, never closed, so the rail
 * reads "live updates" as the prototype does. Installs a stand-in `EventSource` before the page's scripts run. */
export async function protoStream(page: Page): Promise<void> {
  const snapshot = {
    id: '1',
    type: 'snapshot',
    at: PROTO_NOW.toISOString(),
    snapshot: protoOverview(),
  };
  await page.addInitScript((data: string) => {
    class OpenStream {
      onopen: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onmessage: ((e: { data: string }) => void) | null = null;
      private fns: Record<
        string,
        ((e: { data: string; lastEventId: string }) => void)[]
      > = {};
      constructor() {
        setTimeout(() => {
          this.onopen?.({});
          for (const fn of this.fns.snapshot ?? []) fn({ data, lastEventId: '1' });
        }, 0);
      }
      addEventListener(
        t: string,
        fn: (e: { data: string; lastEventId: string }) => void,
      ) {
        (this.fns[t] ??= []).push(fn);
      }
      close() {}
    }
    (window as unknown as { EventSource: unknown }).EventSource = OpenStream;
  }, JSON.stringify(snapshot));
}
