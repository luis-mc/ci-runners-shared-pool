// LOOK270 (WP1): the prototype's records as the console's API objects. Pure functions of the sim second `t`; every
// builder returns a type of the controller contract (`@snap/contract`), so tsc catches a field that drifts.
import { PERSONA_FULL } from './personaRepos';
import type { components } from '@snap/contract';
import {
  MACHINES,
  GITHUB_HOSTED,
  type JobDef,
  type MachineDef,
  type RunnerDef,
} from '../../../data';
import {
  JOB_RECS,
  RUN_RECS,
  RUN_REPOS,
  jobAt,
  runAt,
  runRec,
  jobRec,
  type JobView,
  type RunView,
  type StepView,
} from '../../../model';
import {
  machineLoadAt,
  machineStateAt,
  machineWindowAt,
  runnerShort,
} from '../../../data';
import { isoOf } from './clock';
import { DISK_FILLING } from './uptime';
import { backendsOf } from './backends';
import { flowOf } from './flow';
import { AWS_MACHINE, CARRIED } from '../../../crsp957';
import { isPaused, resizeOf, sizeOfRunner } from './runnerState';

export type Schemas = components['schemas'];
type Loose<T> = { [K in keyof T]: T[K] | undefined };

/** An object of the contract: keys whose value is `undefined` are left out (exactOptionalPropertyTypes). */
export function exact<T>(o: Loose<T>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>))
    if (v !== undefined) out[k] = v;
  return out as T;
}

// ---------------------------------------------------------------------------------------------------------------
// Ids and names

/** The repository ids of the controller: the position of the repository in the prototype's list (from 1). */
/** LOOK408 (D747): two public repositories that have no runs yet, so the list shows both states of the Public repositories switch. */
export const EXTRA_REPOS: readonly string[] = [
  'luis-mc/aboutme',
  'luis-mc/wc26-sticker-tracker',
  ...PERSONA_FULL,
];
const LISTED_REPOS: readonly string[] = [...RUN_REPOS, ...EXTRA_REPOS];
/** The public repositories of the demo (the others are private). */
export const PUBLIC_REPOS: readonly string[] = [
  'lan-link',
  'aboutme',
  'wc26-sticker-tracker',
  'linux-ci',
];
export const repoId = (repo: string): number => LISTED_REPOS.indexOf(repo) + 1;
export const repoOfId = (id: number): string | undefined => LISTED_REPOS[id - 1];
const owner = (repo: string) => repo.split('/')[0] ?? '';
const shortName = (repo: string) => repo.replace(/^[^/]+\//, '');

export const machineOf = (id: string): MachineDef | undefined =>
  MACHINES.find((m) => m.id === id);

/** `GameRoomPC-pool-2`: the name the console shortens with the machine name (`runnerShort` of the console). */
export function runnerApiName(r: RunnerDef): string {
  const m = machineOf(r.machineId);
  return `${m?.name ?? r.machineId}-${runnerShort(r.name, r.machineId)}`;
}
const RUNNER_BY_NAME = new Map(
  MACHINES.flatMap((m) => m.runners.map((r) => [r.name, r] as const)),
);
/** A runner id of the API is the runner's name in the API. */
export const runnerIdOf = (name: string, machineId?: string): string => {
  const r = RUNNER_BY_NAME.get(name);
  if (r) return runnerApiName(r);
  // A job names the runner it ran on; an old name that the fleet no longer has opens one runner of the same machine, so the link always lands on a runner page.
  const own = machineId ? (machineOf(machineId)?.runners ?? []) : [];
  if (own.length > 0) {
    const sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
    return runnerApiName(own[sum % own.length] as RunnerDef);
  }
  return name;
};
export const runnerByApiId = (id: string): RunnerDef | undefined => {
  const all = MACHINES.flatMap((m) => m.runners);
  const hit = all.find((r) => runnerApiName(r) === id);
  if (hit) return hit;
  // A finding or a job may name a runner the fleet has renamed (`gameroompc-pool-2-r1298239042`): the link opens a runner of the same machine.
  const m = MACHINES.find((x) => id.toLowerCase().startsWith(`${x.id.toLowerCase()}-`));
  return m ? all.find((r) => runnerApiName(r) === runnerIdOf(id, m.id)) : undefined;
};

const BACKEND: Record<string, Schemas['BackendName']> = {
  container: 'docker',
  'tart-vm': 'tart',
  'kvm-vm': 'kvm',
  host: 'persistent',
  native: 'persistent',
};
const ISOLATION: Record<string, Schemas['Isolation']> = {
  container: 'container',
  'tart-vm': 'VM',
  'kvm-vm': 'VM',
  host: 'persistent',
  native: 'persistent',
};

// ---------------------------------------------------------------------------------------------------------------
// Jobs

const RESULT: Record<string, Schemas['JobResult'] | undefined> = {
  passed: 'success',
  failed: 'failure',
  'timed out': 'timed_out',
  cancelled: 'cancelled',
  skipped: 'skipped',
};

const WAIT_REASON: Record<string, Schemas['WaitReason']> = {
  free_slot: 'free_slot',
  over_memory: 'over_memory',
  machine_drained: 'machine_drained',
  no_runner_with_labels: 'no_runner_with_labels',
  schedule_stuck: 'schedule_stuck',
};

export const runUrl = (repo: string, id: number) =>
  `https://github.com/${repo}/actions/runs/${id}`;

export function runnerRef(v: JobView): Schemas['RunnerRef'] | undefined {
  const d = v.def;
  if (!d.runner) return undefined;
  if (d.machine === AWS_MACHINE)
    return {
      id: d.runner,
      name: d.runner,
      kind: 'ephemeral',
      machine_id: AWS_MACHINE,
      machine_name: 'AWS',
      backend: 'docker',
    };
  if (d.machine === GITHUB_HOSTED)
    return {
      id: d.runner,
      name: d.runner,
      kind: 'ephemeral',
      machine_name: 'GitHub-hosted',
      backend: 'hosted',
    };
  const r = RUNNER_BY_NAME.get(d.runner);
  const m = machineOf(d.machine);
  return exact<Schemas['RunnerRef']>({
    id: runnerIdOf(d.runner, d.machine),
    name: runnerIdOf(d.runner, d.machine),
    kind: 'persistent',
    machine_id: d.machine,
    machine_name: m?.name ?? d.machine,
    backend: r ? BACKEND[r.backend] : undefined,
    isolation: r ? ISOLATION[r.backend] : undefined,
    cache: 'warm',
  });
}

/** CRSP957: where a job runs; while it has no runner, where it is planned to run. */
export function runsOnOf(v: JobView): Schemas['RunsOn'] {
  const d = v.def;
  const kind =
    d.machine === GITHUB_HOSTED ? 'github' : d.machine === AWS_MACHINE ? 'aws' : 'crsp';
  const name =
    kind === 'github'
      ? 'GitHub-hosted'
      : kind === 'aws'
        ? 'AWS'
        : (machineOf(d.machine)?.name ?? d.machine);
  return d.runner ? { kind, name } : { kind: 'none', planned: name, planned_kind: kind };
}

/** The places of a run, once each, in job order; skipped jobs ran nowhere. */
export function runsOnOfRun(r: RunView): Schemas['RunsOn'][] {
  const out = new Map<string, Schemas['RunsOn']>();
  for (const j of r.jobs) {
    if (j.state === 'skipped') continue;
    const x = runsOnOf(j);
    out.set(`${x.kind}:${x.name ?? x.planned}`, x);
  }
  return [...out.values()];
}

/** One job as the controller lists it, at second `t`. */
function usualOf(d: JobDef): Schemas['Forecast'] {
  const secs = d.steps.reduce((s, x) => (x.skip ? s : s + x.secs), 0);
  const p50 = Math.max(10, Math.round(d.id % 4 === 0 ? secs * 0.75 : secs));
  return {
    p50,
    lo: Math.round(p50 * 0.85),
    hi: Math.round(p50 * 1.2),
    basis: 'job_key',
    samples: 20,
  };
}

export function apiJob(v: JobView): Schemas['Job'] {
  const d = v.def;
  const run = v.run;
  const hosted = d.machine === GITHUB_HOSTED;
  const waiting = v.state === 'waiting';
  const upcoming = v.state === 'upcoming';
  const running = v.state === 'running';
  const done = !waiting && !upcoming && !running;
  const ranAny = v.state !== 'skipped' && !(v.state === 'cancelled' && !d.runner);
  const ref = runnerRef(v);
  const stepCur = v.current;
  const failed = v.failedStep;
  return exact<Schemas['Job']>({
    run_title: run.title,
    actor: run.actor,
    pull_request_title: run.pr?.title,
    step_current: stepCur
      ? { number: stepCur.n, name: stepCur.name, seconds: stepCur.secs }
      : undefined,
    steps_total: v.steps.length || undefined,
    failed_step: failed
      ? { number: failed.n, name: failed.name, seconds: failed.secs }
      : undefined,
    failure_summary: failed
      ? (d.failHint ?? `Step ${failed.n} failed: ${failed.name}.`)
      : undefined,
    id: d.id,
    repository: run.repo,
    repository_id: repoId(run.repo),
    run_id: run.id,
    run_attempt: run.attempt,
    github_job_id: d.id,
    workflow: run.workflowFile,
    job_name: d.name,
    head_sha: run.sha,
    trigger: run.event,
    labels: hosted ? [...d.labels] : ['self-hosted', ...d.labels],
    runs_on: v.state === 'skipped' ? undefined : runsOnOf(v),
    carried_from_attempt: CARRIED.get(d.id),
    state: running ? 'running' : done ? 'done' : 'queued',
    wait_reason: waiting ? (WAIT_REASON[d.waitReason ?? ''] ?? 'free_slot') : undefined,
    wait_text: waiting ? v.waitText : undefined,
    machine_id: hosted ? undefined : d.machine || undefined,
    runner_id: ref?.id,
    runner_name: ref?.name,
    backend: ref?.backend,
    isolation: ref?.isolation,
    created_at: isoOf(d.queuedAt),
    queued_at: upcoming ? undefined : isoOf(d.queuedAt),
    slot_at: running || (done && ranAny) ? isoOf(d.startAt) : undefined,
    started_at: running || (done && ranAny) ? isoOf(d.startAt) : undefined,
    completed_at: done ? isoOf(v.endedAt ?? d.queuedAt) : undefined,
    github_wait_seconds: !waiting && !upcoming ? v.waited : undefined,
    slot_wait_seconds: !waiting && !upcoming ? v.waited : undefined,
    run_seconds: running || (done && ranAny) ? v.elapsed : undefined,
    result: done ? RESULT[v.state] : undefined,
    html_url: `${runUrl(run.repo, run.id)}/job/${d.id}`,
    job_ident: `${run.repo} / ${run.workflowFile} / ${d.name}`,
    node_id: d.name,
    matrix: d.matrix ? d.matrix.split(', ') : undefined,
    branch: run.branch,
    pull_request: run.pr?.number,
    needs: flowOf(run.id).get(d.name)?.length
      ? [...(flowOf(run.id).get(d.name) ?? [])]
      : undefined,
    runner: ref,
    runner_origin: hosted ? 'hosted' : ref ? 'crsp' : undefined,
    runner_labels:
      ref && !hosted
        ? ['self-hosted', ...(RUNNER_BY_NAME.get(d.runner)?.labels ?? [])]
        : undefined,
    steps_source: v.seen === 'github' ? 'rest' : 'events',
    // LOOK315: the job's usual length (the Radar's progress ring fills against it). The demo's usual length is the length of
    // this run, except for every fourth job, which usually takes 3/4 of it, so some jobs run past their usual length.
    forecast: running ? usualOf(d) : undefined,
    queue_position: waiting
      ? Number(/Place (\d+) of/.exec(v.waitText ?? '')?.[1] ?? 1)
      : undefined,
  });
}

const stepItemState = (s: StepView): Pick<Schemas['StepItem'], 'state' | 'result'> => {
  switch (s.state) {
    case 'pending':
      return { state: 'queued' };
    case 'running':
      return { state: 'running' };
    case 'skipped':
      return { state: 'skipped', result: 'skipped' };
    case 'failed':
      return { state: 'done', result: 'failure' };
    case 'cancelled':
      return { state: 'done', result: 'cancelled' };
    default:
      return { state: 'done', result: 'success' };
  }
};

export function apiSteps(v: JobView): Schemas['StepItem'][] {
  let at = v.def.startAt;
  return v.steps.map((s) => {
    const start = at;
    const ran = s.state !== 'pending' && s.state !== 'skipped';
    if (ran) at += s.secs;
    const { state, result } = stepItemState(s);
    return exact<Schemas['StepItem']>({
      number: s.n,
      name: s.name,
      state,
      result,
      started_at: ran ? isoOf(start) : undefined,
      completed_at: ran && s.state !== 'running' ? isoOf(start + s.secs) : undefined,
      run_seconds: ran ? s.secs : undefined,
    });
  });
}

export function apiJobDetail(v: JobView, t: number): Schemas['JobDetail'] {
  const run = runAt(v.run.id, t);
  const siblings = run.jobs.filter((j) => j.def.name === v.def.name);
  return {
    ...apiJob(v),
    steps: apiSteps(v),
    history: [],
    attempts: [{ attempt: v.run.attempt, job_id: v.def.id, state: 'done' }].map((a) => ({
      ...a,
      state:
        v.state === 'running'
          ? 'running'
          : v.state === 'waiting' || v.state === 'upcoming'
            ? 'queued'
            : 'done',
      ...(RESULT[v.state] ? { result: RESULT[v.state] as Schemas['JobResult'] } : {}),
    })),
    ...(siblings.length ? {} : {}),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Runs

const runApiState = (r: RunView): 'queued' | 'running' | 'done' =>
  r.state === 'waiting' || r.state === 'upcoming'
    ? 'queued'
    : r.state === 'running' || r.state === 'failing'
      ? 'running'
      : 'done';
const runResult = (r: RunView): Schemas['JobResult'] | undefined =>
  r.state === 'passed'
    ? 'success'
    : r.state === 'failed'
      ? 'failure'
      : r.state === 'cancelled'
        ? 'cancelled'
        : undefined;

function runCounts(r: RunView) {
  const real = r.jobs.filter((j) => j.state !== 'skipped');
  const done = r.jobs.filter(
    (j) => !['waiting', 'running', 'upcoming'].includes(j.state),
  );
  return {
    total: r.jobs.length,
    done: done.length,
    failed: r.jobs.filter((j) => j.state === 'failed' || j.state === 'timed out').length,
    passed: r.jobs.filter((j) => j.state === 'passed').length,
    cancelled: r.jobs.filter((j) => j.state === 'cancelled').length,
    skipped: r.jobs.filter((j) => j.state === 'skipped').length,
    real: real.length,
  };
}

export function apiRunSummary(r: RunView): Schemas['RunSummary'] {
  const d = r.def;
  const c = runCounts(r);
  const started = r.jobs.filter(
    (j) =>
      j.state === 'running' ||
      (j.state !== 'waiting' && j.state !== 'upcoming' && j.state !== 'skipped'),
  );
  const firstStart = started.length
    ? Math.min(...started.map((j) => j.def.startAt))
    : undefined;
  const state = runApiState(r);
  return exact<Schemas['RunSummary']>({
    runs_on: runsOnOfRun(r),
    workflow_name: d.workflow,
    run_number: d.number,
    title: d.title,
    actor: d.actor,
    id: d.id,
    attempt: d.attempt,
    attempts: Array.from({ length: Math.max(1, d.attempts) }, (_, i) => i + 1),
    repository: d.repo,
    repository_id: repoId(d.repo),
    workflow: d.workflowFile,
    branch: d.branch,
    head_sha: d.sha,
    pull_request: d.pr?.number,
    trigger: d.event,
    html_url: runUrl(d.repo, d.id),
    state,
    result: runResult(r),
    created_at: isoOf(r.startAt),
    completed_at:
      state === 'done' && r.endedAt !== undefined ? isoOf(r.endedAt) : undefined,
    jobs_total: c.total,
    jobs_done: c.done,
    jobs_failed: c.failed,
    jobs_passed: c.passed,
    jobs_cancelled: c.cancelled,
    jobs_skipped: c.skipped,
    started_at: firstStart !== undefined ? isoOf(firstStart) : undefined,
    overall_state: state,
    total_seconds: Math.round(r.elapsed),
  });
}

export function apiRunItem(r: RunView): Schemas['RunItem'] {
  const d = r.def;
  const s = apiRunSummary(r);
  const jobs = r.jobs.map(apiJob);
  const edges: string[][] = [];
  for (const j of r.jobs)
    for (const n of flowOf(r.def.id).get(j.def.name) ?? []) edges.push([n, j.def.name]);
  const last = r.jobs
    .filter((j) => j.state !== 'skipped')
    .sort((a, b) => (b.endedAt ?? b.def.startAt) - (a.endedAt ?? a.def.startAt))[0];
  return exact<Schemas['RunItem']>({
    runs_on: s.runs_on,
    workflow_name: s.workflow_name,
    run_number: s.run_number,
    title: s.title,
    actor: s.actor,
    pull_request_title: d.pr?.title,
    id: s.id,
    attempt: s.attempt,
    attempts: s.attempts ?? [1],
    repository: s.repository,
    repository_id: s.repository_id,
    workflow: s.workflow,
    branch: s.branch,
    head_sha: s.head_sha,
    pull_request: s.pull_request,
    trigger: s.trigger,
    html_url: s.html_url,
    state: s.state,
    result: s.result,
    created_at: s.created_at,
    started_at: s.started_at,
    completed_at: s.completed_at,
    overall_state: s.overall_state,
    started_next: [],
    jobs,
    edges,
    critical_path: last ? [last.def.name] : [],
    graph: { source: 'workflow_file', dynamic_nodes: [] },
  });
}

/** Every run that has started by `t`, with its jobs. */
export const runsNow = (t: number): RunView[] =>
  RUN_RECS.map((r) => runAt(r, t)).filter((r) => r.state !== 'upcoming');

/** Every job that is queued by `t` (an upcoming job has no place yet). */
export const jobsNow = (t: number): JobView[] =>
  JOB_RECS.map((d) => jobAt(d, t)).filter((v) => v.state !== 'upcoming');

export { runRec, jobRec, jobAt, runAt };

// ---------------------------------------------------------------------------------------------------------------
// Machines and runners

const SIZE_CLASS: Record<string, Schemas['Runner']['size_class']> = {
  container: 'medium',
  'tart-vm': 'medium',
  'kvm-vm': 'medium',
  host: 'medium',
  native: 'medium',
};

/** The size a persistent runner of this backend starts at (the sizes the runner model has: small, medium, large). */
export function baseSize(backend: string): 'small' | 'medium' | 'large' {
  const s = SIZE_CLASS[backend];
  return s === 'small' || s === 'large' ? s : 'medium';
}

/** LOOK394 (D720): no runner starts with a Largest job above its machine's whole CI budget; it gets the largest size that fits. */
export function fitSize(
  size: 'small' | 'medium' | 'large',
  machineId: string,
): 'small' | 'medium' | 'large' {
  const m = MACHINES.find((x) => x.id === machineId);
  if (!m) return size;
  const cpus = Math.round((m.cores * cpuBudgetOf(m)) / 100);
  const gb = Math.round((m.memoryGb * memoryBudgetOf(m)) / 100);
  const need = { small: [2, 4], medium: [4, 8], large: [8, 16] } as const;
  const order = ['large', 'medium', 'small'] as const;
  const from = order.indexOf(size);
  return order.slice(from).find((s) => need[s][0] <= cpus && need[s][1] <= gb) ?? 'small';
}

export function machineLoad(m: MachineDef, t: number): Schemas['Load'] {
  const l = machineLoadAt(m, t);
  const off = machineStateAt(m, t) === 'offline';
  return exact<Schemas['Load']>({
    memory_pct: off ? undefined : l.memory,
    cpu_pct: off ? undefined : l.cpu,
    memory_known: !off,
    cpu_known: !off,
    unknown_reason: off ? 'The machine is offline.' : undefined,
    sampled_at: isoOf(t),
    stale: off,
  });
}

/** LOOK372 (D646): a CI budget saved from the machine page (shares of the machine), kept for this page. */
export const BUDGET_SAVED = new Map<string, { cpu: number; memory: number }>();
export const cpuBudgetOf = (m: MachineDef) => BUDGET_SAVED.get(m.id)?.cpu ?? m.cpuBudget;
export const memoryBudgetOf = (m: MachineDef) =>
  BUDGET_SAVED.get(m.id)?.memory ?? m.memoryBudget;

export function apiMachine(
  m: MachineDef,
  t: number,
  withJobs = true,
): Schemas['Machine'] {
  const st = machineStateAt(m, t);
  const win = machineWindowAt(m, t);
  const running = withJobs
    ? jobsNow(t)
        .filter((v) => v.def.machine === m.id && v.state === 'running')
        .slice(0, m.slots) // LOOK373: a machine never runs more jobs than it has slots ("19 of 6 in use" was untrue)
        .map(apiJob)
    : [];
  const off = st === 'offline';
  const draining = st === 'draining';
  return exact<Schemas['Machine']>({
    agent_version: '0.1.82',
    state_since: win ? isoOf(win.from) : undefined,
    state_reason: win?.why,
    os_label: m.osLabel,
    hardware: m.hardware,
    id: m.id,
    name: m.name,
    os: m.os,
    arch: m.arch === 'amd64' ? 'x64' : 'arm64',
    state: draining ? 'draining' : 'active',
    online: !off,
    accepting: !off && !draining,
    taking: off
      ? { taking_jobs: false, reason: 'offline' }
      : draining
        ? { taking_jobs: false, reason: 'stopped' }
        : { taking_jobs: true },
    is_controller: m.id === 'gameroompc',
    // LOOK388: what the controller says is wrong, the same fact the machine's health shows (uptime.ts), so every page counts it.
    ...(m.id === DISK_FILLING.machine ? { problem: DISK_FILLING.problem } : {}),
    // LOOK372 (D650): a Windows machine with Docker in WSL2 runs Linux containers.
    // LOOK421 (N13): also a Windows machine whose WSL 2 and Docker answer (This PC right after Add a machine, before any runner exists).
    ...(m.os === 'windows' &&
    (m.runners.some((r) => r.backend === 'container') ||
      backendsOf(m.id).backends.some((x) => x.name === 'docker' && x.usable))
      ? { container_os: 'linux' as const }
      : {}),
    // LOOK388: the places this machine's own system can run jobs (backends.ts), not a list made from its runners.
    backends: backendsOf(m.id).backends,
    settings: {
      budget_memory_pct: memoryBudgetOf(m),
      budget_cpu_pct: cpuBudgetOf(m),
      job_slots: m.slots,
      light_slots: Math.max(1, Math.floor(m.slots / 3)),
      heavy_slots: Math.max(1, Math.floor(m.slots / 3)),
      allowed_backends: backendsOf(m.id).allowed,
      drain_timeout_minutes: 30,
      windows_symlink_right: m.os === 'windows',
    },
    load: machineLoad(m, t),
    slots_used: running.length,
    running_jobs: running,
    last_seen_at: off ? isoOf(win?.from ?? t) : isoOf(t),
    joined_at: isoOf(-86400 * 40),
    facts: {
      host_name: m.name,
      os_name: m.osLabel,
      cores: m.cores,
      threads: m.cores * 2,
      memory_bytes: m.memoryGb * 1024 ** 3,
      cpu_model: m.hardware,
      agent_version: '0.1.82',
    },
  });
}

export function apiRunner(r: RunnerDef, t: number): Schemas['Runner'] {
  const m = machineOf(r.machineId);
  const st = m ? machineStateAt(m, t) : 'online';
  const cur = jobsNow(t).find((v) => v.def.runner === r.name && v.state === 'running');
  const state: Schemas['RunnerState'] =
    st === 'offline'
      ? 'offline'
      : st === 'draining' && !cur
        ? 'draining'
        : isPaused(r.name)
          ? 'paused'
          : cur
            ? 'busy'
            : 'idle';
  // LOOK393 (D716): a size change drains the runner and recycles it at the new size; the row says so meanwhile.
  const resize = resizeOf(r.name);
  const out = exact<Schemas['Runner']>({
    id: runnerApiName(r),
    name: runnerApiName(r),
    machine_id: r.machineId,
    machine_name: m?.name ?? r.machineId,
    // LOOK461: a Windows VM on a Linux host runs Windows jobs: the runner has its own system.
    os: r.os ?? m?.os ?? 'linux',
    arch: m?.arch === 'arm64' ? 'arm64' : 'x64',
    kind: 'persistent',
    backend: BACKEND[r.backend] ?? 'persistent',
    isolation: ISOLATION[r.backend] ?? 'persistent',
    labels: ['self-hosted', ...r.labels],
    scope: { kind: 'pool' },
    runner_version: '2.330.0',
    state,
    managed: true,
    keeps_state: r.backend === 'host' || r.backend === 'native',
    size_class: fitSize(sizeOfRunner(r.name, baseSize(r.backend)), r.machineId),
    github_runner_id: Number(/-r(\d+)$/.exec(r.name)?.[1] ?? 0) || undefined,
    current_job: cur ? apiJob(cur) : undefined,
    created_at: isoOf(-86400 * 30),
  });
  return resize ? ({ ...out, resize: { to: resize } } as Schemas['Runner']) : out;
}

export const allRunners = (t: number): Schemas['Runner'][] =>
  MACHINES.flatMap((m) => m.runners.map((r) => apiRunner(r, t)));

/** LOOK320 (owner 11 Dec): a seventh step, Starting (a slot was found and a runner is starting for the job; no wait reason yet),
 * so the Radar shows a job at the outer lip of a runner wedge.
 * LOOK319 (owner 11 Dec): the demo's waits all came from one gate (a free slot), so five of the Radar's six wait rings
 * never showed a job. These are the other waits of a pool, one per step: a job is queued every `AMBIENT_STEP` seconds and
 * moves inward one step each time, so at every second one job waits at each of the six steps (the last step is the usual
 * wait for a free slot). They exist in the Overview's queue only: a runner never takes them in the recording. */
const AMBIENT_STEP = 24;
const AMBIENT_STEPS: readonly {
  reason: Schemas['WaitReason'];
  name: string;
  labels: readonly string[];
  machine: string;
  text: (repo: string) => string;
}[] = [
  {
    reason: 'no_runner_with_labels',
    name: 'GPU inference tests',
    labels: ['gpu'],
    machine: '',
    text: () =>
      'No online runner has the labels self-hosted, gpu: add the label to a runner or change the workflow.',
  },
  {
    reason: 'machine_drained',
    name: 'Windows installer',
    labels: ['windows', 'x64'],
    machine: 'winbuild',
    text: () =>
      'Windows build box is not taking jobs: it is offline for a restart. The job starts when it is back.',
  },
  {
    reason: 'over_memory',
    name: 'E2E (memory heavy)',
    labels: ['linux', 'x64'],
    machine: 'gameroompc',
    text: () =>
      'GameRoomPC has no room: memory is at 81% of its 80% budget. The job starts when the load falls.',
  },
  {
    reason: 'reserved',
    name: 'Release build',
    labels: ['linux', 'x64'],
    machine: 'linuxsrv',
    text: (repo) =>
      `Linux server keeps its next free slot for an older job of ${repo.split('/').pop() ?? repo}.`,
  },
  {
    reason: 'repository_parallel_limit',
    name: 'Lint and unit tests',
    labels: ['linux', 'x64'],
    machine: 'linuxsrv',
    text: (repo) =>
      `${repo} already has 2 jobs running, the most it may run at once. This one is next in the queue order.`,
  },
  {
    reason: 'free_slot',
    name: 'Package',
    labels: ['linux', 'arm64'],
    machine: 'rpi5',
    text: () => 'Waits for a free runner on Raspberry Pi 5: its one runner is busy.',
  },
  {
    reason: 'unknown',
    name: 'Docs build',
    labels: ['macos', 'arm64'],
    machine: 'macmini',
    text: () => 'A runner on Mac mini is starting for it.',
  },
];

function ambientQueued(t: number): Schemas['Job'][] {
  const out: Schemas['Job'][] = [];
  const last = Math.floor(t / AMBIENT_STEP);
  for (let s = 0; s < AMBIENT_STEPS.length; s++) {
    const m = last - s;
    if (m < -10) continue;
    const queued = m * AMBIENT_STEP;
    const at = queued + s * AMBIENT_STEP;
    // the job moved to step s at `at`; it was queued at its first step
    const def = AMBIENT_STEPS[s];
    if (!def || t < at || t >= at + AMBIENT_STEP) continue;
    const repo =
      RUN_REPOS[((m % RUN_REPOS.length) + RUN_REPOS.length) % RUN_REPOS.length] ??
      RUN_REPOS[0] ??
      '';
    const id = 8100000 + m + 10;
    out.push(
      exact<Schemas['Job']>({
        id,
        repository: repo,
        repository_id: repoId(repo),
        run_id: 8100000 + m + 10,
        run_attempt: 1,
        github_job_id: id,
        job_name: def.name,
        labels: ['self-hosted', ...def.labels],
        state: 'queued',
        wait_reason: def.reason,
        wait_text: def.text(repo),
        machine_id: def.machine || undefined,
        created_at: isoOf(queued),
        queued_at: isoOf(queued),
        queue_position: s + 1,
      }),
    );
  }
  return out;
}

export function apiOverview(t: number): Schemas['Overview'] {
  const jobs = jobsNow(t);
  const queued = [
    ...jobs.filter((v) => v.state === 'waiting').map(apiJob),
    ...ambientQueued(t),
  ];
  const running = jobs.filter((v) => v.state === 'running').map(apiJob);
  return exact<Schemas['Overview']>({
    machines: MACHINES.map((m) => apiMachine(m, t)),
    queued_count: queued.length,
    queued,
    running,
    minutes_saved_today: [
      { os: 'linux', minutes: 214 },
      { os: 'windows', minutes: 96 },
      { os: 'macos', minutes: 58 },
    ],
    last_event_id: String(Math.round(t)),
    waiting: undefined,
    untracked_busy: undefined,
  });
}

export { repoOfId as repositoryOfId, shortName, owner as ownerOf };
export type { StepView };
