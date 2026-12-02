// CRSP508: the prototype's demo pool (LOOK76 apps/console-concepts/src/data.ts) in the shapes of the controller API, for the
// e2e mock seam. The prototype data is dumped to JSON by dump-proto-data.mjs (it imports data.ts itself), so the numbers,
// names and words are the prototype's own, not a copy. Nothing here is production code.
import { readFileSync } from 'node:fs';
import type { Mock } from './fixtures';

/* eslint-disable @typescript-eslint/no-explicit-any */
const P: any = JSON.parse(readFileSync(process.env.RADAR_PROTO_DATA ?? 'proto-data.json', 'utf8'));

export const AS_OF = '2026-11-29T14:32:00Z';
const asOfMs = Date.parse(AS_OF);
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');
const stamp = (s: string) => Date.parse(`${s.replace(' ', 'T')}${s.length === 16 ? ':00' : ''}Z`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const queuedStamp = (s: string) => {
  const m = /^(\d+) (\w+) (\d+):(\d+)$/.exec(s)!;
  return Date.UTC(2026, MONTHS.indexOf(m[2]!), Number(m[1]), Number(m[3]), Number(m[4]));
};

/** The ids the pairs open: the machine of the prototype's machine page, a run and the machine of the runner page. */
export const IDS = {
  machine: P.machinePage.machineId as string,
  run: 4128,
  runnerMachine: 'm-linux-1',
};

const jobNum = (id: string) => Number(id.replace(/\D/g, ''));
const result = (s: string) =>
  ({ succeeded: 'success', failed: 'failure', cancelled: 'cancelled', timed_out: 'timed_out', lost: 'lost' })[s];
const stateOf = (s: string) =>
  s === 'queued' || s === 'reserved' ? 'queued' : s === 'running' || s === 'starting' ? 'running' : 'done';

const machineByName = (n: string) => P.machines.find((m: any) => m.name === n);

function apiJob(j: any): any {
  const st = stateOf(j.state);
  const q = queuedStamp(j.queuedAt);
  const m = j.machine ? machineByName(j.machine) : null;
  const base: any = {
    id: jobNum(j.id),
    repository: j.repository,
    repository_id: 1000 + P.repositories.findIndex((r: any) => r.fullName === j.repository),
    run_id: j.runId,
    run_attempt: 1,
    github_job_id: jobNum(j.id),
    workflow: j.workflow,
    job_name: j.name,
    node_id: j.name,
    labels: ['self-hosted', ...j.labels],
    state: st,
    branch: j.branch,
    trigger: 'push',
    head_sha: 'a1b2c3d4e5f6',
    queued_at: iso(q),
    created_at: iso(q),
    html_url: `https://example.test/${j.repository}/actions/runs/${j.runId}`,
  };
  if (st === 'queued') {
    base.wait_reason = j.waitReason ?? 'free_slot';
    base.queue_position = j.queuePosition ?? undefined;
    if (j.startsAt) {
      const [h, mi] = j.startsAt.split(':').map(Number);
      const at = Date.UTC(2026, 10, 29, h, mi);
      base.queue_eta = { p50: Math.max(0, (at - asOfMs) / 1000), lo: 60, hi: 600 };
    }
  } else {
    // A running job started `ran` seconds before the data; a finished one started when its wait ended.
    const started = st === 'running' ? asOfMs - (j.ran ?? 0) * 1000 : q + j.waited * 1000;
    base.queued_at = iso(started - j.waited * 1000);
    base.started_at = iso(started);
    base.github_wait_seconds = j.waited;
    if (m) {
      base.machine_id = m.id;
      base.runner_name = `${m.name}-${1 + (jobNum(j.id) % m.slotsTotal)}`;
    }
  }
  if (st === 'done') {
    base.result = result(j.state);
    base.completed_at = base.started_at && iso(Date.parse(base.started_at) + (j.ran ?? 0) * 1000);
    base.run_seconds = j.ran ?? 0;
    base.backend = 'docker';
  }
  return base;
}

function apiMachine(m: any, runningJobs: any[]): any {
  const osName = { linux: 'Ubuntu', windows: 'Windows', macos: 'macOS' }[m.os as string];
  return {
    id: m.id,
    name: m.name,
    os: m.os,
    arch: m.arch === 'amd64' ? 'x64' : m.arch,
    state: m.state === 'drained' ? 'drained' : 'active',
    online: m.state !== 'offline',
    accepting: m.state !== 'drained',
    taking:
      m.state === 'drained'
        ? { taking_jobs: false, reason: 'stopped' }
        : m.state === 'offline'
          ? { taking_jobs: false, reason: 'offline' }
          : { taking_jobs: !m.overBudget, ...(m.overBudget ? { reason: 'load_over_budget' } : {}) },
    is_controller: false,
    container_os: m.engine ?? undefined,
    backends: [{ name: m.os === 'macos' ? 'tart' : 'docker', present: true, usable: true, allowed: true, version: '27' }],
    facts: {
      host_name: m.name,
      os_name: osName,
      cpu_model: m.cpu,
      cores: m.cores,
      threads: m.cores,
      memory_bytes: m.memoryGb * 1024 ** 3,
      agent_version: '0.1.27',
    },
    settings: {
      budget_memory_pct: m.memoryBudget,
      budget_cpu_pct: m.loadBudget,
      job_slots: m.slotsTotal,
      light_slots: Math.floor(m.slotsTotal / 2),
      heavy_slots: Math.max(1, Math.floor(m.slotsTotal / 3)),
      allowed_backends: ['docker'],
      drain_timeout_minutes: 30,
      windows_symlink_right: false,
      ...(m.pool ? { pool_cpus: m.pool.cpus, pool_memory_gib: m.pool.memoryGib } : {}),
    },
    load: {
      memory_pct: m.state === 'offline' || m.state === 'drained' ? 0 : m.load,
      cpu_pct: m.state === 'offline' || m.state === 'drained' ? 0 : m.load,
      memory_known: m.state !== 'offline' && m.state !== 'drained',
      cpu_known: m.state !== 'offline' && m.state !== 'drained',
      sampled_at: iso(stamp(m.lastSeen)),
      stale: m.state === 'offline',
    },
    slots_used: m.slotsUsed,
    running_jobs: runningJobs.filter((j) => j.machine_id === m.id),
    last_seen_at: iso(stamp(m.lastSeen)),
    joined_at: '2026-10-01T09:00:00Z',
  };
}

// The jobs are the pool graph's, in the state the prototype's map and board show (graph.ts REDUCED_AT, dumped as
// `graphLive`): 10 running (one of them starting), 12 waiting and 33 finished. A job the demo list also has keeps its
// times and wait words from that list; the others get times placed in the same way.
const G = P.graph;
const GL = P.graphLive;
const node = new Map<string, any>(G.nodes.map((n: any) => [n.id, n]));
const repoOfJob = (n: any) => node.get(node.get(node.get(n.parent).parent).parent);
const demo = new Map<string, any>(P.jobs.map((j: any) => [j.id, j]));
const graphJobs = G.nodes.filter((n: any) => n.kind === 'job' && GL.jobs[n.id] && GL.jobs[n.id].state !== 'absent');
const RESULT_OF = { success: 'success', failure: 'failure', cancelled: 'cancelled', timed_out: 'timed_out', lost: 'lost' } as Record<string, string>;

// The prototype's run (steps.ts): the jobs of one repository, workflow and branch, numbered by the highest job number.
const runNumber = new Map<string, number>();
for (const n of G.nodes.filter((x: any) => x.kind === 'job')) {
  const r = node.get(n.parent);
  const w = r && node.get(r.parent);
  const repo = w && node.get(w.parent);
  if (!repo) continue;
  const key = `${repo.id}|${w.name}|${n.branch}`;
  runNumber.set(key, Math.max(runNumber.get(key) ?? 0, jobNum(n.id)));
}
const runIdOf = (n: any) => {
  const r = node.get(n.parent);
  const w = node.get(r.parent);
  return runNumber.get(`${node.get(w.parent).id}|${w.name}|${n.branch}`) ?? r.runId;
};

function graphJob(n: any, k: number): any {
  const l = GL.jobs[n.id];
  const d = demo.get(n.id);
  const repo = repoOfJob(n);
  const wf = node.get(node.get(n.parent).parent);
  const run = node.get(n.parent);
  const st = l.state === 'queued' ? 'queued' : l.state === 'done' ? 'done' : 'running';
  const q = d ? queuedStamp(d.queuedAt) : asOfMs - (20 + k * 7) * 60_000;
  const base: any = {
    id: jobNum(n.id),
    repository: repo.name,
    repository_id: 1000 + P.repositories.findIndex((r: any) => r.fullName === repo.name),
    run_id: runIdOf(n),
    run_attempt: run.attempt ?? 1,
    github_job_id: jobNum(n.id),
    workflow: wf.name,
    job_name: n.name,
    node_id: n.name,
    labels: ['self-hosted', ...n.labels],
    state: st,
    branch: n.branch,
    trigger: 'push',
    head_sha: 'a1b2c3d4e5f6',
    queued_at: iso(q),
    created_at: iso(q),
    html_url: `https://example.test/${repo.name}/actions/runs/${runIdOf(n)}`,
  };
  if (st === 'queued') {
    base.wait_reason = l.reason ?? 'free_slot';
    base.queue_position = l.order ?? undefined;
    if (d?.startsAt) {
      const [h, mi] = d.startsAt.split(':').map(Number);
      base.queue_eta = { p50: Math.max(0, (Date.UTC(2026, 10, 29, h, mi) - asOfMs) / 1000), lo: 60, hi: 600 };
    }
    return base;
  }
  const m = P.machines.find((x: any) => x.id === l.machine) ?? (d?.machine ? machineByName(d.machine) : null);
  const slotN = l.slot ? node.get(l.slot)?.n : undefined;
  if (m) {
    base.machine_id = m.id;
    base.runner_name = l.runner ? node.get(l.runner)?.name : `${m.name}-${slotN ?? 1 + (jobNum(n.id) % m.slotsTotal)}`;
  }
  if (st === 'running') {
    // A starting job has a runner but no start yet (the app's Starting step).
    if (l.state !== 'starting') {
      const ran = d && (d.state === 'running') ? (d.ran ?? 60) : 60 + k * 11;
      base.started_at = iso(asOfMs - ran * 1000);
      base.queued_at = iso(asOfMs - ran * 1000 - (d?.waited ?? 30) * 1000);
    }
    return base;
  }
  const ran = d?.ran ?? 120 + k * 13;
  const waited = d?.waited ?? 20;
  const started = d && d.state !== 'queued' && d.state !== 'running' ? q + waited * 1000 : asOfMs - (ran + 600 + k * 90) * 1000;
  base.queued_at = iso(started - waited * 1000);
  base.started_at = iso(started);
  base.github_wait_seconds = waited;
  base.result = RESULT_OF[l.result ?? 'success'] ?? 'success';
  base.completed_at = iso(started + ran * 1000);
  base.run_seconds = ran;
  base.backend = 'docker';
  return base;
}

const jobs: any[] = graphJobs.map(graphJob);
const demoJobs: any[] = P.jobs.map(apiJob);
const live = jobs.filter((j) => j.state === 'running');
const queued = jobs.filter((j) => j.state === 'queued');
const done = jobs.filter((j) => j.state === 'done');
const machines = P.machines.map((m: any) => {
  const a = apiMachine(m, live);
  const lm = GL.machines[m.id];
  if (lm) {
    a.slots_used = lm.slotsUsed;
    if (a.load.cpu_known) {
      a.load.cpu_pct = lm.load;
      a.load.memory_pct = lm.load;
    }
  }
  return a;
});

// Jobs over time: the prototype's own chart data (pages.ts buildTimeline), minutes from its window start as times.
const TL = P.overview.timeline;
const winStart = Date.UTC(2026, 10, 29, ...(TL.windowStart.split(':').map(Number) as [number, number]));
const at = (minute: number) => iso(winStart + minute * 60_000);
const timeline = {
  now: at(TL.nowMinute),
  from: at(0),
  to: at(TL.windowMinutes),
  more_before: false,
  rows: TL.machines.flatMap((m: any) => [
    ...m.slots.map((s: any, i: number) => ({ key: s.id, machine_id: m.machineId, machine_name: m.name, slot: i + 1, label: `${m.name} ${s.label}` })),
    { key: m.waiting.id, machine_id: m.machineId, machine_name: m.name, label: `${m.name} waiting` },
  ]),
  bars: TL.machines.flatMap((m: any) =>
    [...m.slots, m.waiting].flatMap((s: any) =>
      s.spans.map((b: any) => ({
        id: b.id,
        job_id: jobNum(b.jobId),
        row_id: s.id,
        state: b.state,
        label: b.label,
        repository: b.repository,
        start: at(b.start),
        ...(b.end !== null ? { end: at(b.end) } : {}),
        ...(b.endLo !== null ? { end_lo: at(b.endLo) } : {}),
        ...(b.endHi !== null ? { end_hi: at(b.endHi) } : {}),
        ...(b.waitFrom !== null ? { wait_from: at(b.waitFrom) } : {}),
        detail: b.label,
      })),
    ),
  ),
};

const runners = P.runners.map((r: any) => {
  const m = P.machines.find((x: any) => x.id === r.machineId);
  const job = r.jobId ? jobs.find((j) => j.id === jobNum(r.jobId)) : null;
  return {
    id: r.id,
    name: r.name,
    machine_id: r.machineId,
    machine_name: m.name,
    os: r.os,
    arch: m.arch === 'amd64' ? 'x64' : m.arch,
    kind: r.persistence,
    backend: r.backend === 'vm' ? 'tart' : r.backend,
    isolation: r.backend === 'vm' ? 'VM' : 'container',
    labels: r.labels,
    scope: { kind: 'repository', repository_id: 1000 },
    state: !r.online ? 'offline' : job ? 'busy' : 'idle',
    managed: true,
    keeps_state: r.persistence === 'persistent',
    created_at: iso(asOfMs - r.ageSeconds * 1000),
  };
});

const repositories = P.repositories.map((r: any, i: number) => {
  const [owner, name] = r.fullName.split('/');
  return {
    id: 1000 + i,
    full_name: r.fullName,
    owner,
    name,
    installation_id: 1,
    visibility: 'private',
    pool_on: r.poolOn,
    user_is_github_admin: true,
    user_admin_known: true,
    // The two repositories that need the owner: a missing and a wrong runs-on variable (AC wave 5, Needs you).
    variables: r.fullName === 'octo/infra' ? [{ name: 'CRSP_RUNS_ON_LINUX', status: 'missing' }] : r.fullName === 'octo/data' ? [{ name: 'CRSP_RUNS_ON_LINUX', status: 'wrong', value: 'old' }] : [],
    ...(r.leftInstallation ? { problem: { code: 'left_installation', text: 'The repository left the GitHub App installation.', actions: [] } } : {}),
    policy: {
      priority: { high: 20, normal: 10, low: 0 }[r.priority as string],
      max_parallel_jobs: r.parallelLimit ?? 0,
      allow_fork_pull_requests: false,
      labels: ['self-hosted', ...r.labels],
      runner_groups: [],
    },
  };
});

export const overview = { machines, queued_count: queued.length, queued, running: live, last_event_id: '1' };

const findings = P.suggestions.rows.map((s: any, i: number) => ({
  id: i + 1,
  kind: 'workflow.timeout',
  scope: 'repo',
  repository_id: 1000,
  repository: s.repository,
  area: 'workflows',
  title: s.title,
  fix: s.fix,
  evidence: {},
  ...(s.who === 'your yes' ? { action_kind: 'workflow.timeout' } : {}),
  minutes_saved_week: s.minutes,
  first_seen: iso(asOfMs - 3 * 86_400_000),
  last_seen: iso(asOfMs - 300_000),
}));

const doctor = P.findings.map((f: any) => ({
  check: 'machine.online',
  subject: { kind: f.scope?.startsWith('m-') ? 'machine' : 'repository', id: f.scope ?? '', name: f.title },
  severity: f.severity === 'problem' ? 'fail' : f.severity === 'note' ? 'info' : 'warn',
  title: f.title,
  detail: f.text,
  fix: { text: f.fix },
  needs_admin: false,
  milestone: 1,
  checked_at: iso(asOfMs - 60_000),
}));

const day = (back: number, n: number, failed: number) => ({
  day: iso(asOfMs - back * 86_400_000).slice(0, 10),
  jobs: n,
  failed,
  wait_p50: 6,
  wait_p90: 40,
  run_p50: 160,
  run_p90: 420,
});

/** The whole prototype pool as controller API answers, on top of a signed-in mock. */
export function radarApi(mock: Mock): Mock {
  const page = (items: unknown[]) => ({ items, total: items.length, stale: { stale: false } });
  const byState = (s: string | null) =>
    s === 'queued' ? queued : s === 'running' ? live : s === 'done' ? done : jobs;
  const runOf = (id: number) => {
    const js = jobs.filter((j) => j.run_id === id);
    const first = js[0] ?? jobs[0];
    return {
      id,
      attempt: 1,
      attempts: [1],
      repository: first.repository,
      repository_id: first.repository_id,
      workflow: first.workflow,
      branch: first.branch,
      head_sha: first.head_sha,
      trigger: 'push',
      html_url: first.html_url,
      state: js.some((j) => j.state !== 'done') ? 'running' : 'done',
      created_at: first.created_at,
      jobs_total: js.length,
      jobs_done: js.filter((j) => j.state === 'done').length,
      jobs_failed: js.filter((j) => j.result === 'failure').length,
    };
  };
  return mock
    .on('GET', '/api/v1/me', { user: { id: 1, login: P.nav.user.login, role: 'admin', added_at: '2026-10-01T09:00:00Z' }, csrf: 'tok', github_signin: { state: 'active', expires_at: '2026-12-17T18:30:00Z' } })
    .on('GET', '/api/v1/me/preferences', { layout: 'radar', theme: 'radar-default', mode: 'dark', textSize: 100, graphs: 'blocks' })
    .on('GET', '/api/v1/overview', overview)
    .on('GET', '/api/v1/machines', { items: machines, stale: { stale: false } })
    .on('GET', '/api/v1/machines/:id', (_c: unknown, p: Record<string, string>) => machines.find((m: any) => m.id === p.id) ?? machines[0])
    .on('GET', '/api/v1/runners', { items: runners })
    .on('GET', '/api/v1/runners/:id', (_c: unknown, p: Record<string, string>) => runners.find((r: any) => r.id === p.id) ?? runners[0])
    .on('GET', '/api/v1/github/repositories', { items: repositories, stale: { stale: false } })
    .on('GET', '/api/v1/jobs', (c: { query: URLSearchParams }) =>
      // The Jobs page lists the prototype's own 48 demo jobs (11 waiting, 9 running, 28 finished); the Overview asks for
      // the last day's finished jobs (it sends `from`) and keeps the pool graph's 55.
      c.query.get('from')
        ? page(byState(c.query.get('state')) as unknown[])
        : page(demoJobs.filter((j) => !c.query.get('state') || j.state === c.query.get('state'))))
    .on('GET', '/api/v1/jobs/:id', (_c: unknown, p: Record<string, string>) => ({
      ...(jobs.find((j) => String(j.id) === p.id) ?? jobs[0]),
      steps: [],
      history: [],
      attempts: [],
    }))
    .on('GET', '/api/v1/runs', (c: { query: URLSearchParams }) => {
      const ids = [...new Set(byState(c.query.get('state')).map((j: any) => j.run_id as number))];
      return page(ids.map(runOf));
    })
    .on('GET', '/api/v1/runs/:id', (_c: unknown, p: Record<string, string>) => {
      const id = Number(p.id);
      const js = jobs.filter((j) => j.run_id === id);
      return { ...runOf(id), overall_state: runOf(id).state, started_next: [], jobs: js, edges: [], critical_path: [], graph: { source: 'workflow_file', dynamic_nodes: [] } };
    })
    .on('GET', '/api/v1/jobs/groups', (c: { query: URLSearchParams }) => {
      const by = c.query.get('by') ?? 'repository';
      const rows = P.repositories.map((r: any) => ({
        name: r.fullName,
        filter: `repository=${r.fullName}`,
        running: jobs.filter((j) => j.repository === r.fullName && j.state === 'running').length,
        queued: jobs.filter((j) => j.repository === r.fullName && j.state === 'queued').length,
        done: r.jobsToday,
        failed: 0,
        wait_p50: r.medianWait,
        wait_p90: r.medianWait * 3,
        run_p50: r.medianRun,
        run_p90: r.medianRun * 2,
        trend: [],
      }));
      return { items: by === 'repository' ? rows : [] };
    })
    .on('GET', '/api/v1/jobs/stats', { days: [6, 5, 4, 3, 2, 1, 0].map((b) => day(b, 20 + b, b % 3 === 0 ? 2 : 0)), hours: [], forecast_points: [] })
    .on('GET', '/api/v1/doctor/findings', { items: doctor, last_run_at: iso(asOfMs - 60_000) })
    .on('GET', '/api/v1/insights/findings', { items: findings, total: findings.length })
    .on('GET', '/api/v1/insights/summary', { open: findings.length, minutes_saved_week: findings.reduce((a: number, f: any) => a + f.minutes_saved_week, 0), enough_data: true })
    .on('GET', '/api/v1/savings', {
      range: 'today',
      from: '2026-11-29T00:00:00Z',
      to: AS_OF,
      total: { key: 'all', jobs: P.summary.jobsToday, minutes: P.summary.minutesSaved, money: P.summary.savedCents / 100, public_minutes: 0 },
      by_repository: [],
      by_os: [],
      by_machine: [],
      not_priced: 0,
      note: 'Estimate. Jobs of public repositories count their minutes but save no money.',
      source_url: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
      copied_on: '2026-11-01',
      rates_changed: false,
    })
    .on('GET', '/api/v1/pool/name', { name: 'pool-main' })
    .on('GET', '/api/v1/timeline', timeline);
}

export const PROTO = P;
