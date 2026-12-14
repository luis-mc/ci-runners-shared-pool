// LOOK368: the fake controller side of the runner model (RES23 D87 to D96). Linux jobs run in a fresh container each
// time and need no runner objects; Windows and macOS jobs run on kept runners. The answers follow the machines of the
// demo pool, or the small pool of `?world=res23` (world.ts).
//
// Paths (none is in the contract yet; the API asks are in the PORT-LEDGER LOOK368 section):
//   GET  /api/v1/machines/{id}/jobs-model          systems, CI budget and basis, capacity used/reserved/free
//   PUT  /api/v1/machines/{id}/linux-containers    D91 answer { on }
//   GET  /api/v1/repositories/{id}/pool-review     D90 Review lines; PUT .../pool-review/choices keeps the ticks
//   GET  /api/v1/settings/kept-runners, PUT        D94 warm pool, D95 recycle
//   GET  /api/v1/join-codes/review-linux|review-windows   a joined machine, so Add a machine opens on Done
//   repository-plans (POST, apply, GET, stop)       Turn on with the Review's ticks as steps
//   GET  /api/v1/jobs/{id}                          adds `wait_model` (Q13); review switch `?wait=no_system|no_label|
//                                                   too_large|busy|offline|public_kept` forces it on any job
import { MACHINES, type MachineDef } from '../../../fleet';
import type { Mock } from '../fixtures';
import { repository } from '../fixtures';
import { protoClock, isoOf } from './clock';
import { apiJobDetail, apiMachine, jobAt, jobRec, repoId, repoOfId, type Schemas } from './build';
import { apiRepository } from './repos';
import { joinCodeOf } from './core';
import {
  WORLD_REPOS,
  addKept,
  keptAdded,
  machineInWorld,
  res23,
  saveVar,
  turnOn,
} from './world';

type Q = URLSearchParams;
type P = Record<string, string>;
type SizeName = 'small' | 'medium' | 'large';
type System = 'linux' | 'windows' | 'macos';

const SIZE: Record<SizeName, { cpus: number; gb: number }> = {
  small: { cpus: 1, gb: 2 },
  medium: { cpus: 2, gb: 4 },
  large: { cpus: 4, gb: 8 },
};

/** Per machine: the measured basis and recommendation, and the size of its kept runners. */
const OVER: Record<
  string,
  {
    basis: 'measured' | 'measuring';
    recommended?: { cpus: number; memory_gb: number };
    hours_left?: number;
    kept?: SizeName;
  }
> = {
  linuxsrv: { basis: 'measured', recommended: { cpus: 12, memory_gb: 64 } },
  winbuild: { basis: 'measuring', hours_left: 15, kept: 'medium' },
  gameroompc: { basis: 'measured', recommended: { cpus: 4, memory_gb: 32 }, kept: 'medium' },
  macmini: { basis: 'measured', recommended: { cpus: 6, memory_gb: 16 }, kept: 'medium' },
  rpi5: { basis: 'measured', recommended: { cpus: 2, memory_gb: 4 }, kept: 'small' },
};

const linuxContainers = new Map<string, boolean>();
const hasDocker = (m: MachineDef) =>
  m.runners.some((r) => r.backend === 'container') || m.id === 'linuxsrv';

function keptCount(m: MachineDef): number {
  if (res23()) return keptAdded().includes(m.id) ? 1 : 0;
  return m.runners.filter((r) => r.backend !== 'container').length;
}

function systemsOf(m: MachineDef) {
  const docker = hasDocker(m);
  const kept = keptCount(m);
  const size = OVER[m.id]?.kept ?? 'medium';
  const containersOn = linuxContainers.get(m.id) ?? true;
  const out: {
    os: System;
    how: 'container' | 'kept';
    no_docker?: boolean;
    kept?: { count: number; size: SizeName };
  }[] = [];
  if (m.os === 'linux')
    out.push(
      docker && containersOn
        ? { os: 'linux', how: 'container' }
        : { os: 'linux', how: 'kept', no_docker: !docker, kept: { count: kept, size } },
    );
  if (m.os === 'windows') {
    if (docker && containersOn) out.push({ os: 'linux', how: 'container' });
    out.push({ os: 'windows', how: 'kept', kept: { count: kept, size } });
  }
  if (m.os === 'macos') out.push({ os: 'macos', how: 'kept', kept: { count: kept, size } });
  return { docker, out };
}

function jobsModel(id: string) {
  const m = MACHINES.find((x) => x.id === id);
  if (!m || !machineInWorld(id)) return undefined;
  const over = OVER[id] ?? { basis: 'measured' as const };
  const cpus = Math.round((m.cores * m.cpuBudget) / 100);
  const gb = Math.round((m.memoryGb * m.memoryBudget) / 100);
  const { docker, out } = systemsOf(m);
  // In the small pool a Windows machine had no kept runner before Apply, so the demo's old Windows jobs never ran there.
  const running = res23() && m.os !== 'linux' ? 0 : (apiMachine(m, protoClock.t, true).slots_used ?? 0);
  const kept = out.find((s) => s.how === 'kept')?.kept;
  const keptN = kept?.count ?? 0;
  const keptSize = SIZE[kept?.size ?? 'medium'];
  const keptBusy = Math.min(keptN, running);
  const containerJobs = out.some((s) => s.how === 'container') ? running - keptBusy : 0;
  const usedC = (keptBusy + containerJobs) * SIZE.medium.cpus;
  const usedM = (keptBusy + containerJobs) * SIZE.medium.gb;
  const resC = (keptN - keptBusy) * keptSize.cpus;
  const resM = (keptN - keptBusy) * keptSize.gb;
  return {
    machine_id: id,
    systems: out,
    budget: {
      cpus,
      memory_gb: gb,
      basis: over.basis,
      ...(over.recommended ? { recommended: over.recommended } : {}),
      ...(over.hours_left ? { hours_left: over.hours_left } : {}),
    },
    slots: m.slots,
    capacity: {
      cpus: { used: usedC, reserved: resC, free: Math.max(0, cpus - usedC - resC) },
      memory_gb: { used: usedM, reserved: resM, free: Math.max(0, gb - usedM - resM) },
    },
    reserved_idle: { cpus: resC, memory_gb: resM },
    docker,
    linux_containers: linuxContainers.get(id) ?? true,
    recycle: { jobs: kept_.recycle_jobs, days: kept_.recycle_days },
  };
}

/** What the workflow files of each repository ask for (the needs scan, by system). */
interface Needs {
  linux?: Partial<Record<SizeName, number>>;
  windows?: number;
  macos?: number;
  hosted?: { label: string; jobs: number };
  cantTell?: { what: string; jobs: number };
}
const NEEDS: Record<string, Needs> = {
  'luis-mc/padevia': {
    linux: { medium: 6, large: 2 },
    windows: 2,
    macos: 1,
    hosted: { label: 'ubuntu-latest', jobs: 3 },
  },
  'luis-mc/lan-link': {
    linux: { medium: 5 },
    windows: 1,
    cantTell: { what: 'runs-on comes from inputs.os', jobs: 1 },
  },
};
const ANY: Needs = { linux: { medium: 4 } };

type Item = Record<string, unknown> & { id: string; kind: string };
type Choices = {
  ticked: Record<string, boolean>;
  machine: Record<string, string>;
  /** LOOK370: a need with a kept runner to add may instead run on GitHub-hosted. */
  hosted: Record<string, boolean>;
};
const choices = new Map<number, Choices>();

function reviewOf(id: number) {
  const full = repoOfId(id);
  if (!full) return undefined;
  const visibility = res23() ? (WORLD_REPOS[full] ?? 'private') : 'private';
  const needs = NEEDS[full] ?? ANY;
  const pool = MACHINES.filter((m) => machineInWorld(m.id));
  const items: Item[] = [];
  if (needs.linux) {
    const jobs = Object.values(needs.linux).reduce((a, b) => a + (b ?? 0), 0);
    const where = pool.find((m) =>
      systemsOf(m).out.some((s) => s.os === 'linux' && s.how === 'container'),
    );
    items.push({
      id: 'linux',
      kind: 'linux',
      jobs,
      sizes: (Object.entries(needs.linux) as [SizeName, number][]).map(([size, n]) => ({
        size,
        jobs: n,
      })),
      ...(where ? { machine: { id: where.id, name: where.name } } : {}),
      up_to: where?.slots ?? 0,
    });
  }
  for (const os of ['windows', 'macos'] as const) {
    const jobs = needs[os];
    if (!jobs) continue;
    const fit = pool.filter((m) => m.os === os);
    if (visibility === 'public') items.push({ id: os, kind: 'public_kept', jobs, os });
    else if (fit.length === 0) items.push({ id: os, kind: 'no_machine', jobs, os });
    else {
      const ready = fit.find((m) => keptCount(m) > 0);
      items.push(
        ready
          ? { id: os, kind: 'kept_ready', jobs, os, machine: ready.name }
          : {
              id: os,
              kind: 'add_kept',
              jobs,
              os,
              size: 'medium',
              machines: fit.map((m) => ({ id: m.id, name: m.name })),
            },
      );
    }
  }
  if (needs.hosted)
    items.push({ id: 'hosted', kind: 'hosted_label', jobs: needs.hosted.jobs, label: needs.hosted.label });
  if (needs.cantTell)
    items.push({ id: 'cant_tell', kind: 'cant_tell', jobs: needs.cantTell.jobs, what: needs.cantTell.what });
  // LOOK370 (owner): every answer starts on the recommended one, shown and changeable on the Review (never silent):
  // a kept runner to add is ticked on the first machine that fits; jobs no machine can take stay on GitHub-hosted,
  // where they run today.
  if (!choices.has(id)) {
    const ticked: Record<string, boolean> = {};
    const machine: Record<string, string> = {};
    for (const it of items) {
      if (it.kind === 'add_kept') {
        const list = it.machines as { id: string }[];
        ticked[it.id] = list.length > 0;
        machine[it.id] = list[0]?.id ?? '';
      }
      if (it.kind === 'no_machine' || it.kind === 'public_kept') ticked[it.id] = true;
    }
    choices.set(id, { ticked, machine, hosted: {} });
  }
  return { repository_id: id, full_name: full, visibility, items, choices: choices.get(id)! };
}

/** D94, D95: the pool's kept-runner values. */
const kept_ = { recycle_jobs: 100, recycle_days: 7, warm: { windows: 0, macos: 0 } };

// Repository plans: Turn on with the Review's ticks as steps, each done after about a second.
type Step = Schemas['PlanStep'];
const plans = new Map<
  string,
  { plan: Schemas['Plan']; repos: number[]; started?: number; stopped?: boolean }
>();
let planSeq = 0;
const SYS = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

function planSteps(repos: number[]): Step[] {
  const steps: Step[] = [];
  for (const id of repos) {
    const r = reviewOf(id);
    if (!r) continue;
    const s = (action: Step['action'], text: string, needsYes = false): void => {
      steps.push({
        id: `s${steps.length + 1}`,
        action,
        text,
        needs_yes: needsYes,
        state: 'planned',
        repository_id: id,
      });
    };
    s('pool_on', `Turn the pool on for ${r.full_name}`);
    for (const it of r.items) {
      if (it.kind === 'linux')
        s('write_variable', `Write CRSP_RUNS_ON_LINUX: Linux jobs run in fresh containers`);
      if (it.kind === 'add_kept' && r.choices.ticked[it.id]) {
        const m = MACHINES.find((x) => x.id === r.choices.machine[it.id]);
        s(
          'add_runner',
          `Add 1 kept ${SYS[it.os as System]} runner on ${m?.name ?? 'the machine'}, size medium`,
          true,
        );
      }
      if (
        ((it.kind === 'no_machine' || it.kind === 'public_kept') && r.choices.ticked[it.id]) ||
        (it.kind === 'add_kept' && !r.choices.ticked[it.id] && r.choices.hosted[it.id])
      )
        s(
          'write_variable',
          `Write CRSP_RUNS_ON_${String(it.os).toUpperCase()}: ${SYS[it.os as System]} jobs run on GitHub-hosted`,
        );
    }
  }
  return steps;
}

function planNow(id: string) {
  const rec = plans.get(id);
  if (!rec) return undefined;
  const { plan, started } = rec;
  if (started === undefined || plan.state === 'done' || plan.state === 'stopped') return plan;
  const n = Math.floor((Date.now() - started) / 1100);
  const steps = plan.steps.map((s, i) => ({
    ...s,
    state: (i < n ? 'done' : i === n ? 'running' : 'planned') as Step['state'],
  }));
  const done = n >= steps.length;
  const next: Schemas['Plan'] = { ...plan, steps, state: done ? 'done' : 'applying' };
  if (done) {
    for (const s of steps) {
      if (s.action === 'pool_on' && s.repository_id) turnOn(s.repository_id);
      // LOOK370: the settings Apply wrote are saved, so Done reads them back as saved.
      const v = /^Write (CRSP_RUNS_ON_[A-Z]+): (.*)$/.exec(s.text);
      if (s.action === 'write_variable' && s.repository_id && v)
        saveVar(s.repository_id, v[1]!, v[2]!);
      if (s.action === 'add_runner') {
        const m = MACHINES.find((x) => s.text.includes(`on ${x.name},`));
        if (m) addKept(m.id);
      }
    }
    rec.plan = next;
  }
  return next;
}

/** Q13: the one ranked reason a queued job waits, from what the job asks and what the pool has. */
function waitOf(j: Schemas['JobDetail'], forced: string | null): Record<string, unknown> | undefined {
  const os: System = j.labels.includes('macos')
    ? 'macos'
    : j.labels.includes('windows')
      ? 'windows'
      : 'linux';
  switch (forced) {
    case 'no_system':
      return { id: 'no_system', system: os === 'linux' ? 'macos' : os };
    case 'no_label':
      return { id: 'no_label', label: 'gpu' };
    case 'too_large':
      return { id: 'too_large', size: 'large', largest: 'medium' };
    case 'busy':
      return { id: 'busy', ahead: 3 };
    case 'offline':
      return { id: 'offline', machine: 'Windows build box', machine_id: 'winbuild' };
    case 'public_kept':
      return { id: 'public_kept', system: os === 'linux' ? 'windows' : os };
    default:
      break;
  }
  if (j.state !== 'queued' || !j.wait_reason) return undefined;
  if (os !== 'linux' && !MACHINES.some((m) => machineInWorld(m.id) && m.os === os))
    return { id: 'no_system', system: os };
  if (j.wait_reason === 'no_runner_with_labels') {
    const plain = new Set(['self-hosted', 'linux', 'windows', 'macos', 'x64', 'arm64']);
    return { id: 'no_label', label: j.labels.find((l) => !plain.has(l)) ?? 'its label' };
  }
  if (j.wait_reason === 'machine_drained' && j.machine_id) {
    const m = MACHINES.find((x) => x.id === j.machine_id);
    return { id: 'offline', machine: m?.name ?? j.machine_id, machine_id: j.machine_id };
  }
  return { id: 'busy', ahead: 2 };
}

const WAIT_REASON: Record<string, Schemas['WaitReason']> = {
  no_system: 'no_runner_with_labels',
  no_label: 'no_runner_with_labels',
  too_large: 'load_over_budget',
  busy: 'free_slot',
  offline: 'machine_drained',
  public_kept: 'no_runner_with_labels',
};

export function installRunnerModel(mock: Mock): void {
  mock
    .on('GET', '/api/v1/machines/:id/jobs-model', (_c: unknown, p: P) => {
      const m = jobsModel(decodeURIComponent(p.id ?? ''));
      return m ?? { status: 404, error: { code: 'not_found', message: 'No such machine' } };
    })
    .on('PUT', '/api/v1/machines/:id/linux-containers', (c: { body?: { on?: boolean } }, p: P) => {
      linuxContainers.set(decodeURIComponent(p.id ?? ''), c.body?.on !== false);
      return jobsModel(decodeURIComponent(p.id ?? ''));
    })
    .on('GET', '/api/v1/repositories/:id/pool-review', (_c: unknown, p: P) => {
      const r = reviewOf(Number(p.id));
      return r ?? { status: 404, error: { code: 'not_found', message: 'No such repository' } };
    })
    .on(
      'PUT',
      '/api/v1/repositories/:id/pool-review/choices',
      (
        c: {
          body?: {
            ticked?: Record<string, boolean>;
            machine?: Record<string, string>;
            hosted?: Record<string, boolean>;
          };
        },
        p: P,
      ) => {
        const id = Number(p.id);
        const now = reviewOf(id);
        if (!now) return { status: 404, error: { code: 'not_found', message: 'No such repository' } };
        choices.set(id, {
          ticked: { ...now.choices.ticked, ...(c.body?.ticked ?? {}) },
          machine: { ...now.choices.machine, ...(c.body?.machine ?? {}) },
          hosted: { ...now.choices.hosted, ...(c.body?.hosted ?? {}) },
        });
        return reviewOf(id);
      },
    )
    .on('GET', '/api/v1/settings/kept-runners', () => kept_)
    .on('PUT', '/api/v1/settings/kept-runners', (c: { body?: Partial<typeof kept_> }) => {
      Object.assign(kept_, c.body ?? {});
      return kept_;
    })
    .on('GET', '/api/v1/settings/public-repositories', () => ({
      enabled: res23(),
      public_on_pool: 0,
    }))
    .on('GET', '/api/v1/join-codes/:id', (_c: unknown, p: P) => {
      // LOOK369: a code the Add a machine wizard made stays waiting; only the review ids are a joined machine.
      if (!p.id?.startsWith('review-')) {
        const made = joinCodeOf(p.id ?? '');
        if (made) return made;
      }
      const which = p.id === 'review-windows' ? 'winbuild' : 'linuxsrv';
      return {
        id: p.id,
        state: 'joined',
        created_at: isoOf(protoClock.t - 120),
        expires_at: isoOf(protoClock.t + 780),
        machine_id: which,
      };
    })
    .on('GET', '/api/v1/repositories/:id/needs', (_c: unknown, p: P) => {
      const full = repoOfId(Number(p.id));
      return {
        repository_id: res23() ? Number(p.id) : 7,
        full_name: res23() && full ? full : 'octo/app',
        status: 'ready',
        scanned_at: '2026-11-14T09:00:00Z',
        items: [],
      };
    })
    .on('GET', '/api/v1/repositories/:id', (_c: unknown, p: P) => {
      const full = repoOfId(Number(p.id));
      return res23() && full && full in WORLD_REPOS ? apiRepository(full) : repository();
    })
    .on('POST', '/api/v1/repository-plans', (c: { body?: { changes?: { repository_id: number }[] } }) => {
      planSeq += 1;
      const id = `rp-look368-${planSeq}`;
      const plan: Schemas['Plan'] = {
        id,
        area: 'repositories',
        state: 'planned',
        created_at: isoOf(protoClock.t),
        created_by: 'luis',
        steps: planSteps((c.body?.changes ?? []).map((x) => x.repository_id)),
      };
      plans.set(id, { plan, repos: (c.body?.changes ?? []).map((x) => x.repository_id) });
      return plan;
    })
    .on('POST', '/api/v1/repository-plans/:id/apply', (_c: unknown, p: P) => {
      const rec = plans.get(p.id ?? '');
      if (!rec) return { status: 404, error: { code: 'not_found', message: 'No such plan' } };
      rec.started = Date.now();
      // The ticks may have changed after the plan was made: Apply does what the Review shows now.
      rec.plan = { ...rec.plan, state: 'applying', steps: planSteps(rec.repos) };
      return planNow(p.id ?? '');
    })
    .on('GET', '/api/v1/repository-plans/:id', (_c: unknown, p: P) => {
      return planNow(p.id ?? '') ?? { status: 404, error: { code: 'not_found', message: 'No such plan' } };
    })
    .on('POST', '/api/v1/repository-plans/:id/stop', (_c: unknown, p: P) => {
      const rec = plans.get(p.id ?? '');
      const now = planNow(p.id ?? '');
      if (!rec || !now) return { status: 409, error: { code: 'conflict', message: 'The plan has ended.' } };
      rec.plan = { ...now, state: 'stopped' };
      return rec.plan;
    })
    .on('GET', '/api/v1/jobs/:id', (c: { query: Q }, p: P) => {
      const def = jobRec(Number(p.id));
      if (!def) return { status: 404, error: { code: 'not_found', message: 'No such job' } };
      const forced = new URL(window.location.href).searchParams.get('wait');
      let j = apiJobDetail(jobAt(def, protoClock.t), protoClock.t);
      if (forced && WAIT_REASON[forced]) {
        const q: Record<string, unknown> = { ...j, state: 'queued', wait_reason: WAIT_REASON[forced] };
        for (const k of ['result', 'wait_text', 'slot_at', 'started_at', 'finished_at', 'runner_id', 'runner_name'])
          delete q[k];
        j = q as unknown as Schemas['JobDetail'];
      }
      const wait = waitOf(j, forced);
      void c;
      return wait ? { ...j, wait_model: wait } : j;
    });
  void repoId;
}
