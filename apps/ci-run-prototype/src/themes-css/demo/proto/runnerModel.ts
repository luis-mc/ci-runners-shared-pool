// LOOK368: the fake controller side of the runner model (RES23 D87 to D96). Linux jobs run in a fresh container each
// time and need no runner objects; Windows and macOS jobs run on persistent runners. The answers follow the machines of the
// one demo pool (`fleet.ts`; LOOK388 dropped the small pool of `?world=res23`).
//
// Paths (none is in the contract yet; the API asks are in the PORT-LEDGER LOOK368 section):
//   GET  /api/v1/machines/{id}/jobs-model          systems, CI budget and basis, what runs now by system, the limits at once and the waiting jobs, capacity used/free
//   PUT  /api/v1/machines/{id}/linux-containers    D91 answer { on }
//   GET  /api/v1/repositories/{id}/pool-review     D90 Review lines; PUT .../pool-review/choices keeps the ticks
//   GET  /api/v1/settings/kept-runners, PUT        D95 recycle
//   GET  /api/v1/join-codes/review-linux|review-windows|review-wsl|review-macos   a joined machine, so Add a machine opens on Done
//   repository-plans (POST, apply, GET, stop)       Turn on with the Review's ticks as steps
//   GET  /api/v1/jobs/{id}                          adds `wait_model` (Q13); review switch `?wait=no_system|no_label|
//                                                   too_large|busy|offline|public_kept` forces it on any job
import { THIS_PC, addedDocker, addedInstalled, addedKept } from './added';
import { MACHINES, type MachineDef } from '../../../fleet';
import { RUN_REPOS } from '../../../model';
import type { Mock } from '../fixtures';
import { repository } from '../fixtures';
import { protoClock, isoOf } from './clock';
import {
  BUDGET_SAVED,
  apiJobDetail,
  apiMachine,
  cpuBudgetOf,
  jobAt,
  jobRec,
  memoryBudgetOf,
  EXTRA_REPOS,
  PUBLIC_REPOS,
  repoId,
  repoOfId,
  shortName,
  type Schemas,
} from './build';
import { apiRepository } from './repos';
import { joinCodeOf } from './core';
import {
  addKept,
  publicOn,
  saveVar,
  savePolicy,
  savedPolicy,
  setPublicOn,
  turnOn,
  turnedOn,
} from './world';
import { PERSONA_REPOS, RUNS_ON_LINES, SECRETS, personaOf } from './personaRepos';
import {
  mergeSwitchPrs,
  openSwitchPr,
  startTestJobs,
  switchPrOf,
  testJobsOf,
} from './firstJob';
import { sizeOfRunner } from './runnerState';
import { limitOf, setLimits } from './runnerLimits';
import { isReadyMachine } from './machineState';
import { planRunner, syncPlannedRunners } from './plannedRunners';
import { HAS_KVM, installRunnerProposal } from './runnerProposal';
import { installDependencies } from './dependencies';

type Q = URLSearchParams;
type P = Record<string, string>;
type SizeName = 'small' | 'medium' | 'large';
type System = 'linux' | 'windows' | 'macos';

/** LOOK372 (D647): the container and kept-runner sizes stay Small 2 CPUs/4 GB, Medium 4/8, Large 8/16. */
export const SIZE: Record<SizeName, { cpus: number; gb: number }> = {
  small: { cpus: 2, gb: 4 },
  medium: { cpus: 4, gb: 8 },
  large: { cpus: 8, gb: 16 },
};
const SIZE_ORDER: readonly SizeName[] = ['small', 'medium', 'large'];

/** D646: a machine's CI budget in CPUs and GB (the fleet keeps it as a share of the machine). */
export function budgetOf(m: MachineDef): { cpus: number; gb: number } {
  return {
    cpus: Math.round((m.cores * cpuBudgetOf(m)) / 100),
    gb: Math.round((m.memoryGb * memoryBudgetOf(m)) / 100),
  };
}
/** A PC a person also works at: its CI budget is a share of it. Any other machine only runs CI jobs. */
/** Whether the machine has /dev/kvm (LOOK424, R3-6). */
const hasKvm = (m: MachineDef) => HAS_KVM.has(m.id);
const isDesktop = (m: MachineDef) => m.id === 'gameroompc' || m.name === THIS_PC.name;
/**
 * LOOK422 (N3): whether one job of this size runs on the machine. A machine that only runs CI lends all it has to one job, so a 4 CPU
 * container holds a Medium job; a desktop PC keeps to its CI budget.
 */
const fits = (m: MachineDef, size: SizeName) =>
  (SIZE[size].cpus <= budgetOf(m).cpus && SIZE[size].gb <= budgetOf(m).gb) ||
  (!isDesktop(m) && SIZE[size].cpus <= m.cores && SIZE[size].gb <= m.memoryGb);
/** The machine the plan picks for a size: a machine that only runs CI first, a desktop PC after it; the first of them that holds the size. */
const placeOf = (list: readonly MachineDef[], size: SizeName): MachineDef | undefined =>
  [...list]
    .sort((a, b) => Number(isDesktop(a)) - Number(isDesktop(b)))
    .find((m) => fits(m, size));
/**
 * LOOK426 (D808, R4-2): while the machine a job is planned for is still joining, the job runs meanwhile on a Ready machine of the list that
 * can take every size of it (a KVM job only on a KVM machine). It moves to the planned machine by itself once that machine is Ready.
 */
const interimOf = (
  list: readonly MachineDef[],
  planned: MachineDef,
  sizes: readonly SizeName[],
  kvm: boolean,
): MachineDef | undefined =>
  isReadyMachine(planned.id)
    ? undefined
    : [...list]
        .filter(
          (m) =>
            m.id !== planned.id &&
            isReadyMachine(m.id) &&
            (!kvm || hasKvm(m)) &&
            sizes.every((z) => fits(m, z)),
        )
        .sort((a, b) => Number(isDesktop(a)) - Number(isDesktop(b)))[0];
/** The largest machine budget of a list, for the "too large" line (D649). */
function largestOf(list: readonly MachineDef[]) {
  const best = [...list].sort((a, b) => budgetOf(b).cpus - budgetOf(a).cpus)[0];
  return best ? { machine: best.name, ...budgetOf(best) } : undefined;
}

/** Per machine: the measured basis and recommendation, and the size of its persistent runners. */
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
  gameroompc: {
    basis: 'measured',
    recommended: { cpus: 4, memory_gb: 32 },
    kept: 'medium',
  },
  macmini: { basis: 'measured', recommended: { cpus: 6, memory_gb: 16 }, kept: 'medium' },
  rpi5: { basis: 'measured', recommended: { cpus: 2, memory_gb: 4 }, kept: 'small' },
};

/** LOOK388 (D683): the WSL memory cap of each Windows machine whose Linux containers run in WSL2 (GameRoomPC). */
const WSL: Record<string, { cap_gb?: number; spare_gb: number; pc_uses_gb: number }> = {
  gameroompc: { cap_gb: 48, spare_gb: 37, pc_uses_gb: 26 },
};

const linuxContainers = new Map<string, boolean>();
const hasDocker = (m: MachineDef) =>
  m.runners.some((r) => r.backend === 'container') ||
  m.id === 'linuxsrv' ||
  addedDocker.has(m.id) ||
  addedInstalled.has(m.id);

function keptCount(m: MachineDef): number {
  return m.runners.filter((r) => r.backend !== 'container').length;
}

function systemsOf(m: MachineDef) {
  const docker = hasDocker(m);
  const kept = keptCount(m);
  const first = m.runners.find((r) => r.backend !== 'container');
  const size = first
    ? sizeOfRunner(first.name, OVER[m.id]?.kept ?? 'medium')
    : (OVER[m.id]?.kept ?? 'medium');
  const containersOn = linuxContainers.get(m.id) ?? !addedKept.has(m.id);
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
  // LOOK461 (D822): a Mac with Docker (colima) also runs Linux jobs in containers, once the person approved them.
  if (m.os === 'macos' && docker && containersOn)
    out.push({ os: 'linux', how: 'container' });
  if (m.os === 'macos')
    out.push({ os: 'macos', how: 'kept', kept: { count: kept, size } });
  return { docker, out };
}

/**
 * LOOK394 (D718, D721): what runs on the machine now, by system, drawn from its one CI budget. Jobs of every system take from the same
 * CPUs and GB; nothing is held back for a runner or a system. GameRoomPC is the demo's busy machine: one Windows job and one Linux
 * job run, and a Linux job waits because the free CPUs are fewer than it needs.
 */
function useNow(
  m: MachineDef,
  systems: readonly System[],
  running: number,
  cpus: number,
  gb: number,
) {
  // A kept system with no runner yet runs no job (its jobs wait for a runner).
  const keptN = keptCount(m);
  const on = (os: System) =>
    systems.includes(os) && (os === 'linux' || keptN > 0 || m.os === 'linux');
  const now: Partial<Record<System, { jobs: number; cpus: number; gb: number }>> = {};
  const waiting: { os: System; jobs: number; cpus: number; gb: number }[] = [];
  if (m.id === 'gameroompc' && on('windows') && on('linux')) {
    now.windows = { jobs: 1, cpus: 2, gb: 4 };
    now.linux = { jobs: 1, cpus: 2, gb: 4 };
    waiting.push({ os: 'linux', jobs: 1, cpus: 4, gb: 8 });
    return { now, waiting };
  }
  let left = running;
  let freeC = cpus;
  let freeG = gb;
  const live = systems.filter(on);
  live.forEach((os, i) => {
    const jobs = i === live.length - 1 ? left : Math.floor(left / 2);
    left -= jobs;
    const c = Math.min(freeC, jobs * SIZE.medium.cpus);
    const g = Math.min(freeG, jobs * SIZE.medium.gb);
    freeC -= c;
    freeG -= g;
    now[os] = { jobs, cpus: c, gb: g };
  });
  return { now, waiting };
}

function jobsModel(id: string) {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  const over = OVER[id] ?? { basis: 'measured' as const };
  const { cpus, gb } = budgetOf(m);
  const { docker, out } = systemsOf(m);
  const running = apiMachine(m, protoClock.t, true).slots_used ?? 0;
  const systems = out.map((s) => s.os);
  const limits: Partial<Record<System, number>> = {};
  for (const os of systems) limits[os] = limitOf(m.id, os);
  const { now, waiting } = useNow(m, systems, running, cpus, gb);
  const usedC = Object.values(now).reduce((n, x) => n + x.cpus, 0);
  const usedM = Object.values(now).reduce((n, x) => n + x.gb, 0);
  return {
    machine_id: id,
    systems: out,
    budget: {
      cpus,
      memory_gb: gb,
      total_cpus: m.cores,
      total_memory_gb: m.memoryGb,
      basis: over.basis,
      ...(over.recommended ? { recommended: over.recommended } : {}),
      ...(over.hours_left ? { hours_left: over.hours_left } : {}),
    },
    /** Jobs of each system that may run at once (D721). */
    limits,
    /** What the jobs running now use of the one budget, by system. */
    now,
    /** Jobs that do not fit now and wait for room. */
    waiting,
    slots: Object.values(limits).reduce((n, x) => n + (x ?? 0), 0),
    capacity: {
      cpus: { used: usedC, free: Math.max(0, cpus - usedC) },
      memory_gb: { used: usedM, free: Math.max(0, gb - usedM) },
    },
    docker,
    linux_containers: linuxContainers.get(id) ?? true,
    recycle: { jobs: kept_.recycle_jobs, days: kept_.recycle_days },
    ...(m.os === 'windows' && docker && (WSL[id] ?? undefined) ? { wsl: WSL[id] } : {}),
  };
}

/** What the workflow files of each repository ask for (the needs scan, by system). */
interface Needs {
  linux?: Partial<Record<SizeName, number>>;
  windows?: Partial<Record<SizeName, number>>;
  macos?: Partial<Record<SizeName, number>>;
  hosted?: { label: string; jobs: number };
  cantTell?: { what: string; jobs: number };
}
const NEEDS: Record<string, Needs> = {
  'luis-mc/padevia': {
    linux: { medium: 6, large: 2 },
    // LOOK372 (D649): one Windows job asks for Large, which no Windows machine's CI budget holds.
    windows: { medium: 2, large: 1 },
    macos: { medium: 1 },
    hosted: { label: 'ubuntu-latest', jobs: 3 },
  },
  'luis-mc/lan-link': {
    linux: { medium: 5 },
    windows: { medium: 1 },
    cantTell: { what: 'runs-on comes from inputs.os', jobs: 1 },
  },
};
const ANY: Needs = { linux: { medium: 4 } };
// LOOK418: the persona's five repositories ask for what their workflow files say (personaRepos.ts).
for (const r of PERSONA_REPOS) NEEDS[r.full] = r.needs;

type Item = Record<string, unknown> & { id: string; kind: string };
type Choices = {
  ticked: Record<string, boolean>;
  machine: Record<string, string>;
  /** LOOK370: a need with a persistent runner to add may instead run on GitHub-hosted. */
  hosted: Record<string, boolean>;
};
const choices = new Map<number, Choices>();

/** LOOK408 (D747): how many public repositories use the pool now (only asked while the switch is On). */
const publicOnPool = (): number =>
  [...RUN_REPOS, ...EXTRA_REPOS].filter(
    (r) => PUBLIC_REPOS.includes(shortName(r)) && apiRepository(r).pool_on,
  ).length;

function reviewOf(id: number) {
  const full = repoOfId(id);
  if (!full) return undefined;
  const visibility = PUBLIC_REPOS.includes(shortName(full)) ? 'public' : 'private';
  const needs = NEEDS[full] ?? ANY;
  const pool = [...MACHINES];
  const items: Item[] = [];
  const sum = (n: Partial<Record<SizeName, number>>) =>
    Object.values(n).reduce((a, b) => a + (b ?? 0), 0);
  /** D649: the sizes no machine of the list can hold become one "too large" line each. */
  const tooLarge = (
    os: System,
    n: Partial<Record<SizeName, number>>,
    list: MachineDef[],
  ) => {
    const keep: Partial<Record<SizeName, number>> = {};
    for (const size of SIZE_ORDER) {
      const jobs = n[size];
      if (!jobs) continue;
      if (list.some((m) => fits(m, size))) keep[size] = jobs;
      else
        items.push({
          id: `${os}_${size}`,
          kind: 'too_large',
          os,
          size,
          jobs,
          ...(largestOf(list) ? { largest: largestOf(list) } : {}),
        });
    }
    return keep;
  };
  // LOOK422 (N3, D781): the plan places each system's jobs on the machines that are in the pool now. crsp sets up and sizes the
  // runners itself, so there is nothing to answer; a job no machine can take keeps its runs-on line (D788: never sent to GitHub-hosted).
  if (needs.linux) {
    const hosts = pool.filter((m) =>
      systemsOf(m).out.some((s) => s.os === 'linux' && s.how === 'container'),
    );
    if (hosts.length === 0)
      items.push({
        id: 'linux',
        kind: 'linux',
        jobs: sum(needs.linux),
        sizes: [],
        up_to: 0,
      });
    else {
      // LOOK424 (R3-6): the jobs that ask for KVM (the Android emulator) are placed apart, only on a machine that has /dev/kvm.
      const kvmJobs = (personaOf(full)?.jobs ?? []).filter(
        (j) => j.os === 'linux' && (j.labels ?? []).includes('kvm'),
      );
      const plain: Partial<Record<SizeName, number>> = { ...needs.linux };
      for (const j of kvmJobs) plain[j.size] = Math.max(0, (plain[j.size] ?? 0) - 1);
      const kvmHosts = hosts.filter(hasKvm);
      const by = new Map<string, Partial<Record<SizeName, number>>>();
      for (const size of SIZE_ORDER) {
        const jobs = plain[size];
        if (!jobs) continue;
        const m = placeOf(hosts, size);
        if (m) by.set(m.id, { ...(by.get(m.id) ?? {}), [size]: jobs });
        else
          items.push({
            id: `linux_${size}`,
            kind: 'too_large',
            os: 'linux',
            size,
            jobs,
            ...(largestOf(hosts) ? { largest: largestOf(hosts) } : {}),
          });
      }
      const placed = [...by.entries()].map(([machineId, sizes]) => {
        const m = hosts.find((x) => x.id === machineId)!;
        const interim = interimOf(hosts, m, Object.keys(sizes) as SizeName[], false);
        return {
          id: `linux:${m.id}`,
          kind: 'linux',
          jobs: sum(sizes),
          sizes: (Object.entries(sizes) as [SizeName, number][]).map(([size, n]) => ({
            size,
            jobs: n,
          })),
          machine: { id: m.id, name: m.name },
          up_to: m.slots,
          ...(isReadyMachine(m.id) ? {} : { ready: false }),
          ...(interim ? { interim: { id: interim.id, name: interim.name } } : {}),
        };
      });
      items.unshift(...placed);
      for (const size of SIZE_ORDER) {
        const k = kvmJobs.filter((j) => j.size === size).length;
        if (k === 0) continue;
        const m = placeOf(kvmHosts, size);
        const interimKvm = m ? interimOf(kvmHosts, m, [size], true) : undefined;
        if (m)
          items.push({
            id: `linux:kvm:${m.id}`,
            kind: 'linux',
            jobs: k,
            sizes: [{ size, jobs: k }],
            machine: { id: m.id, name: m.name },
            up_to: m.slots,
            kvm: true,
            ...(isReadyMachine(m.id) ? {} : { ready: false }),
            ...(interimKvm
              ? { interim: { id: interimKvm.id, name: interimKvm.name } }
              : {}),
          });
        else
          items.push({
            id: `linux:kvm`,
            kind: 'needs_kvm',
            jobs: k,
            ...(placeOf(hosts, size) ? { machine: placeOf(hosts, size)!.name } : {}),
          });
      }
    }
  }
  for (const os of ['windows', 'macos'] as const) {
    const need = needs[os];
    if (!need || sum(need) === 0) continue;
    const fit = pool.filter((m) => m.os === os);
    if (visibility === 'public')
      items.push({ id: os, kind: 'public_kept', jobs: sum(need), os });
    else if (fit.length === 0)
      items.push({ id: os, kind: 'no_machine', jobs: sum(need), os });
    else {
      const keep = tooLarge(os, need, fit);
      const jobs = sum(keep);
      if (jobs === 0) continue;
      const largest = [...SIZE_ORDER].reverse().find((s) => keep[s]) ?? 'medium';
      const host = placeOf(fit, largest) ?? fit[0]!;
      items.push({
        id: os,
        kind: 'kept_ready',
        jobs,
        os,
        machine: host.name,
        machine_id: host.id,
        new: keptCount(host) === 0,
        ...(isReadyMachine(host.id) ? {} : { ready: false }),
      });
    }
  }
  if (needs.hosted)
    items.push({
      id: 'hosted',
      kind: 'hosted_label',
      jobs: needs.hosted.jobs,
      label: needs.hosted.label,
    });
  if (needs.cantTell)
    items.push({
      id: 'cant_tell',
      kind: 'cant_tell',
      jobs: needs.cantTell.jobs,
      what: needs.cantTell.what,
    });
  // Nothing is left to answer (LOOK422, D781): the ticks stay for the contract's sake and are empty.
  if (!choices.has(id)) choices.set(id, { ticked: {}, machine: {}, hosted: {} });
  // LOOK418 (D779, D799): the pull request that is part of Turn on, the secrets that stay in GitHub, and the plain facts of the repository.
  const lines = RUNS_ON_LINES[full] ?? 0;
  const secrets = SECRETS[full] ?? [];
  return {
    repository_id: id,
    full_name: full,
    visibility,
    items,
    choices: choices.get(id)!,
    ...(lines > 0 ? { pull_request: { lines } } : {}),
    ...(secrets.length > 0 ? { secrets } : {}),
    facts: personaOf(full)?.facts ?? [],
  };
}

/** LOOK397: the repositories whose Switch to crsp runners pull request was opened in this tab. */
const switched = new Set<number>();
/** LOOK411 (D762): the sizes a person set by hand from the row menu of Job sizes, per repository and job, kept for this tab. */
const sizeOverrides = new Map<string, 'light' | 'normal' | 'heavy'>();
const SIZE_WEIGHT = {
  light: { cpu: 1, memory: 2 },
  normal: { cpu: 2, memory: 4 },
  heavy: { cpu: 4, memory: 8 },
} as const;
/** The jobs crsp sizes for a repository: where each size came from (D762). */
const JOB_SIZES: readonly [
  string,
  'light' | 'normal' | 'heavy',
  'measured' | 'scan' | 'default',
  string,
][] = [
  ['build', 'normal', 'measured', ''],
  ['test', 'normal', 'measured', ''],
  ['integration-tests-with-a-long-name', 'heavy', 'scan', ''],
  ['lint', 'light', 'measured', 'light'],
  ['e2e', 'heavy', 'scan', ''],
];
function jobSizesOf(full: string) {
  // LOOK418: a persona repository sizes the jobs its workflow files name (size small/medium/large becomes light/normal/heavy).
  const persona = personaOf(full);
  const rows: typeof JOB_SIZES = persona
    ? persona.jobs.map(
        (j) =>
          [
            j.job,
            j.size === 'small' ? 'light' : j.size === 'large' ? 'heavy' : 'normal',
            'measured',
            '',
          ] as const,
      )
    : JOB_SIZES;
  return {
    repository: full,
    file_error: '',
    items: rows.map(([job, cls0, source0, file]) => {
      const over = sizeOverrides.get(`${full}|${job}`);
      const cls = over ?? cls0;
      return {
        repository: full,
        job,
        class: cls,
        source: over ? 'override' : source0,
        weight: SIZE_WEIGHT[cls],
        confidence: !over && source0 === 'scan' ? 'low' : undefined,
        reasons: [],
        services: [],
        override_console: over ?? '',
        override_file: file,
        reset_note: '',
        copy_line: `${job}: ${cls}`,
      };
    }),
    cost_table: [
      {
        kind: 'framework',
        key: 'playwright',
        class: 'heavy',
        cpu: 4,
        gib: 8,
        assumption: true,
      },
    ],
  };
}
/** LOOK411 (D765, D766): what the pool image of a repository holds, one row per layer with why it is there, and the quiet history. */
function imageLayersOf(full: string) {
  const short = full.replace(/^[^/]+\//, '');
  const base = {
    name: 'Base image',
    adds: 'Ubuntu 24.04 and the usual build tools',
    why: 'The pool base image',
    source: 'pool',
  };
  const node = {
    name: 'Node 24',
    adds: 'node, npm, corepack',
    why: '.nvmrc',
    source: 'detected',
  };
  const rust = {
    name: 'Rust toolchain',
    adds: 'rustc, cargo, clippy',
    why: 'rust-toolchain.toml',
    source: 'detected',
  };
  const go = { name: 'Go 1.24', adds: 'go toolchain', why: 'go.mod', source: 'detected' };
  const docker = {
    name: 'Docker CLI',
    adds: 'docker, compose',
    why: 'Dockerfile',
    source: 'detected',
  };
  const ssl = {
    name: 'libssl-dev',
    adds: 'OpenSSL headers',
    why: 'added after build failed 16 Dec, rerun passed',
    source: 'healed',
  };
  const persona = personaOf(full);
  const layers = persona
    ? [base, ...persona.layers.map((l) => ({ ...l, source: 'detected' }))]
    : short === 'ci-runners-shared-pool'
      ? [base, go, node, rust, ssl, docker]
      : short === 'moobable'
        ? [base, node, rust]
        : [base, node];
  const history =
    short === 'ci-runners-shared-pool'
      ? [
          {
            at: isoOf(protoClock.t - 3 * 3600),
            text: 'Added libssl-dev after build failed; rerun passed.',
          },
        ]
      : [];
  return { repository: full, layers, history };
}

/**
 * LOOK397: what the workflow files of a repository need, as the pool read them. A repository that is off the pool has not been
 * scanned (no scan time, no rows) until Scan reads it; one on the pool was scanned a few minutes ago. Every repository asks for a
 * Linux runner the Linux server serves; padevia also asks for a Windows runner with the label signing that nobody has yet.
 */
function needsOf(id: number, scan: boolean) {
  const full = repoOfId(id);
  const on = full ? apiRepository(full).pool_on : true;
  if (!on && !scan)
    return {
      repository_id: id,
      full_name: full ?? 'octo/app',
      status: 'not_scanned',
      items: [],
    };
  const linuxServer = MACHINES.find((m) => m.os === 'linux')?.name ?? 'Linux server';
  const persona = personaOf(full ?? '');
  if (persona)
    return personaNeeds(id, persona, isoOf(protoClock.t - (scan ? 0 : 25 * 60)));
  const linux = {
    id: 'linux',
    status: 'ready',
    os: 'linux',
    arch: 'x64',
    size: 'medium',
    container: true,
    hosted: false,
    labels: ['self-hosted', 'linux', 'x64'],
    served_by: [linuxServer],
    action: 'none',
    jobs: [
      { workflow: '.github/workflows/ci.yml', job: 'build', line: 14 },
      { workflow: '.github/workflows/ci.yml', job: 'test', line: 31 },
    ],
  };
  const served = MACHINES.flatMap((m) => m.runners)
    .filter((r) => r.labels.includes('signing'))
    .map((r) => r.name);
  const signing =
    full === 'luis-mc/padevia'
      ? [
          {
            id: 'sign-windows',
            status: served.length > 0 ? 'ready' : 'needs_runner',
            os: 'windows',
            arch: 'x64',
            size: 'small',
            container: false,
            hosted: false,
            labels: ['self-hosted', 'windows', 'x64', 'signing'],
            served_by: served,
            ...(served.length > 0
              ? {}
              : {
                  problem:
                    'No Windows runner has the label signing, which the Sign installer job asks for.',
                }),
            action: served.length > 0 ? 'none' : 'add_runner',
            // LOOK393 (D715): the need names the machine the controller picks and carries the count, size and labels, so its link
            // opens that machine's Runners tab with the Add form filled. Once a runner with the label exists, the need is ready.
            ...(served.length > 0
              ? {}
              : {
                  add_runner: {
                    os: 'windows',
                    machine_id: 'gameroompc',
                    machine_name: 'GameRoomPC',
                    count: 1,
                    labels: ['windows', 'x64', 'signing'],
                    kind: 'persistent',
                    // Not in the contract types yet (LOOK393): the size the job asks for, which the Add form is filled with.
                    size: 'small',
                  },
                }),
            jobs: [
              {
                workflow: '.github/workflows/release.yml',
                job: 'Sign installer',
                line: 23,
              },
            ],
          },
        ]
      : [];
  const items = [linux, ...signing];
  return {
    repository_id: id,
    full_name: full ?? 'octo/app',
    status: items.some((n) => n.status !== 'ready') ? 'needs_runner' : 'ready',
    scanned_at: isoOf(protoClock.t - (scan ? 0 : 25 * 60)),
    items,
  };
}

/**
 * LOOK418 (F14, F15): what the workflow files of a persona repository need, one row per system, size and label set. A job that asks for
 * the label kvm (the Android emulator) is served only by a machine that has /dev/kvm: the Linux server. With no such machine the row says so.
 */
// LOOK424 (R3-6): the machines that have /dev/kvm: the Linux server, and the Proxmox VM win-vm once Get ready set its processor type to host
// (WSL 2 then runs with nested virtualization). A Proxmox container (docker-lxc) has none unless the person turns it on.
function personaNeeds(
  id: number,
  persona: NonNullable<ReturnType<typeof personaOf>>,
  scannedAt: string,
) {
  const groups = new Map<string, typeof persona.jobs>();
  for (const j of persona.jobs) {
    const key = `${j.os}|${j.size}|${(j.labels ?? []).join(',')}`;
    groups.set(key, [...(groups.get(key) ?? []), j]);
  }
  const items = [...groups.entries()].map(([key, jobs]) => {
    const first = jobs[0]!;
    const kvm = (first.labels ?? []).includes('kvm');
    // A job is served by the machines of its system that hold its size (LOOK422: the same rule as the plan).
    const served = MACHINES.filter(
      (m) =>
        (m.os === first.os ||
          (first.os === 'linux' &&
            systemsOf(m).out.some((s) => s.os === 'linux' && s.how === 'container'))) &&
        fits(m, first.size) &&
        (!kvm || HAS_KVM.has(m.id)),
    ).map((m) => m.name);
    const labels = [
      'self-hosted',
      first.os,
      first.os === 'macos' ? 'arm64' : 'x64',
      ...(first.labels ?? []),
    ];
    return {
      id: key,
      status: served.length > 0 ? 'ready' : 'needs_runner',
      os: first.os,
      arch: first.os === 'macos' ? 'arm64' : 'x64',
      size: first.size,
      container: first.os === 'linux',
      hosted: false,
      labels,
      served_by: served,
      ...(served.length > 0
        ? {}
        : {
            problem: kvm
              ? 'The Android emulator needs a machine with KVM (/dev/kvm). No machine of the pool has it.'
              : 'No machine runs these jobs.',
          }),
      action: served.length > 0 ? 'none' : 'add_machine',
      jobs: jobs.map((j) => ({ workflow: j.workflow, job: j.job, line: j.line })),
    };
  });
  return {
    repository_id: id,
    full_name: persona.full,
    status: items.some((n) => n.status !== 'ready') ? 'needs_runner' : 'ready',
    scanned_at: scannedAt,
    items,
  };
}

/** D94, D95: the pool's kept-runner values. */
const kept_ = { recycle_jobs: 100, recycle_days: 7 };

// Repository plans: Turn on with the Review's ticks as steps, each done after about a second.
type Step = Schemas['PlanStep'];
const plans = new Map<
  string,
  { plan: Schemas['Plan']; repos: number[]; started?: number; stopped?: boolean }
>();
let planSeq = 0;
const SYS = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

/** LOOK422 (N3): the machine the plan picked for a repository's jobs: the one of its Linux jobs, else of its first system, else the pool's first. */
function testMachineOf(id: number): string {
  const items = reviewOf(id)?.items ?? [];
  // LOOK424 (D807): the test job runs on a Ready machine: the one the plan picked when it is Ready, else the first Ready machine that runs Linux containers.
  const readyHosts = MACHINES.filter(
    (m) =>
      isReadyMachine(m.id) &&
      systemsOf(m).out.some((s) => s.os === 'linux' && s.how === 'container'),
  );
  const planned = items.find(
    (it) =>
      it.kind === 'linux' &&
      'machine' in it &&
      it.machine &&
      it.ready !== false &&
      !it.kvm,
  ) as { machine: { name: string } } | undefined;
  if (planned) return planned.machine.name;
  // LOOK426 (D808): the plan's own interim machine for its Linux jobs runs the test job too.
  const interim = items.find(
    (it) => it.kind === 'linux' && 'interim' in it && it.interim && !it.kvm,
  ) as { interim: { name: string } } | undefined;
  if (interim) return interim.interim.name;
  const kept = items.find((it) => it.kind === 'kept_ready' && it.ready !== false) as
    { machine: string } | undefined;
  return readyHosts[0]?.name ?? kept?.machine ?? MACHINES[0]?.name ?? 'the pool';
}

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
    // LOOK418 (D779): the pull request is a step of Turn on, not a step of its own after it.
    if (r.pull_request)
      s(
        'check_runs_on',
        `Open a pull request: change ${r.pull_request.lines} runs-on ${r.pull_request.lines === 1 ? 'line' : 'lines'} of ${r.full_name} to crsp's labels`,
      );
    // LOOK422 (D781): crsp sets up and sizes the runners itself: no step asks the person to add one, and no job is sent to GitHub-hosted.
    let wroteLinux = false;
    for (const it of r.items) {
      if (it.kind === 'linux' && 'machine' in it && it.machine && !wroteLinux) {
        wroteLinux = true;
        s(
          'write_variable',
          `Write CRSP_RUNS_ON_LINUX: Linux jobs run in fresh containers`,
        );
      }
      if (it.kind === 'kept_ready') {
        const os = it.os as System;
        const name = String(it.machine);
        if (it.new)
          s('add_runner', `Set up a ${SYS[os]} runner on ${name}, sized by crsp`);
        s(
          'write_variable',
          `Write CRSP_RUNS_ON_${os.toUpperCase()}: ${SYS[os]} jobs run on ${name}`,
        );
      }
    }
  }
  return steps;
}

function planNow(id: string) {
  syncPlannedRunners();
  const rec = plans.get(id);
  if (!rec) return undefined;
  const { plan, started } = rec;
  if (started === undefined || plan.state === 'done' || plan.state === 'stopped')
    return plan;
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
      if (
        s.action === 'check_runs_on' &&
        s.repository_id &&
        s.text.startsWith('Open a pull request')
      )
        openSwitchPr(s.repository_id);
      // LOOK370: the settings Apply wrote are saved, so Done reads them back as saved.
      const v = /^Write (CRSP_RUNS_ON_[A-Z_]+): (.*)$/.exec(s.text);
      if (s.action === 'write_variable' && s.repository_id && v)
        saveVar(s.repository_id, v[1]!, v[2]!);
      if (s.action === 'add_runner') {
        const m = MACHINES.find((x) => s.text.includes(`on ${x.name},`));
        if (m) {
          addKept(m.id);
          // LOOK424 (R3-4, D807): the runner is made on a Ready machine now, and on a joining one the moment it is Ready.
          planRunner(m.id);
        }
      }
    }
    rec.plan = next;
  }
  return next;
}

/** Q13: the one ranked reason a queued job waits, from what the job asks and what the pool has. */
function waitOf(
  j: Schemas['JobDetail'],
  forced: string | null,
): Record<string, unknown> | undefined {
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
      return { id: 'too_large', size: 'large', largest: 'medium', system: os };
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
  if (os !== 'linux' && !MACHINES.some((m) => m.os === os))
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
  installRunnerProposal(mock);
  installDependencies(mock, (id) => MACHINES.find((x) => x.id === id)?.name ?? id);
  mock
    // LOOK372 (D646): the machine page saves the CI budget (sent as shares until the contract takes CPUs and GB).
    .on(
      'PATCH',
      '/api/v1/machines/:id',
      (
        c: {
          body?: {
            budget_cpu_pct?: number;
            budget_memory_pct?: number;
            job_limits?: Partial<Record<System, number>>;
          };
        },
        p: P,
      ) => {
        const m = MACHINES.find((x) => x.id === decodeURIComponent(p.id ?? ''));
        if (!m)
          return {
            status: 404,
            error: { code: 'not_found', message: 'No such machine' },
          };
        BUDGET_SAVED.set(m.id, {
          cpu: c.body?.budget_cpu_pct ?? cpuBudgetOf(m),
          memory: c.body?.budget_memory_pct ?? memoryBudgetOf(m),
        });
        if (c.body?.job_limits) setLimits(m.id, c.body.job_limits);
        return apiMachine(m, protoClock.t);
      },
    )
    .on('GET', '/api/v1/machines/:id/jobs-model', (_c: unknown, p: P) => {
      const m = jobsModel(decodeURIComponent(p.id ?? ''));
      return (
        m ?? { status: 404, error: { code: 'not_found', message: 'No such machine' } }
      );
    })
    .on(
      'PUT',
      '/api/v1/machines/:id/linux-containers',
      (c: { body?: { on?: boolean } }, p: P) => {
        linuxContainers.set(decodeURIComponent(p.id ?? ''), c.body?.on !== false);
        return jobsModel(decodeURIComponent(p.id ?? ''));
      },
    )
    .on('GET', '/api/v1/repositories/:id/pool-review', (_c: unknown, p: P) => {
      const r = reviewOf(Number(p.id));
      return (
        r ?? { status: 404, error: { code: 'not_found', message: 'No such repository' } }
      );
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
        if (!now)
          return {
            status: 404,
            error: { code: 'not_found', message: 'No such repository' },
          };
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
    // LOOK408 (D747): the switch is kept for this tab; turning it off stops the pool of every public repository on it.
    .on('GET', '/api/v1/settings/public-repositories', () => ({
      enabled: publicOn(),
      public_on_pool: publicOn() ? publicOnPool() : 0,
    }))
    .on(
      'PUT',
      '/api/v1/settings/public-repositories',
      (c: { body?: { enabled?: boolean } }) => {
        const stopped = publicOn() ? publicOnPool() : 0;
        const enabled = c.body?.enabled !== false;
        setPublicOn(enabled);
        return {
          enabled,
          public_on_pool: enabled ? publicOnPool() : 0,
          stopped: enabled ? 0 : stopped,
        };
      },
    )
    .on('GET', '/api/v1/join-codes/:id', (_c: unknown, p: P) => {
      // LOOK369: a code the Add a machine wizard made stays waiting; only the review ids are a joined machine.
      if (!p.id?.startsWith('review-')) {
        const made = joinCodeOf(p.id ?? '');
        if (made) return made;
      }
      // LOOK372 (D650): `review-wsl` is GameRoomPC, a Windows PC with Docker in WSL2 (full demo pool only).
      const which =
        p.id === 'review-windows'
          ? 'winbuild'
          : p.id === 'review-wsl'
            ? 'gameroompc'
            : p.id === 'review-macos'
              ? 'macmini'
              : 'linuxsrv';
      return {
        id: p.id,
        state: 'joined',
        created_at: isoOf(protoClock.t - 120),
        expires_at: isoOf(protoClock.t + 780),
        machine_id: which,
      };
    })
    .on('GET', '/api/v1/repositories/:id/needs', (_c: unknown, p: P) =>
      needsOf(Number(p.id), false),
    )
    // LOOK397: Scan again reads the workflow files; a repository that is off the pool is read as if it were on.
    .on('POST', '/api/v1/repositories/:id/needs/scan', (_c: unknown, p: P) =>
      needsOf(Number(p.id), true),
    )
    // LOOK397: the Switch to crsp runners step. padevia still routes its jobs by name, so it has one change to open; the other
    // repositories were switched already. Opening the pull request is remembered for this tab (the owner merges it on GitHub).
    .on('GET', '/api/v1/runs-on-pr', (c: { query: URLSearchParams }) => {
      const id = Number(c.query.get('repository_id'));
      const full = repoOfId(id) ?? 'octo/app';
      // LOOK418 (D779): the pull request is part of Turn on. A repository turned on has it open or merged; one that has
      // runs-on lines to change and no pull request yet (turned on another way) still has the change to open.
      const lines = RUNS_ON_LINES[full] ?? 0;
      const change =
        (full === 'luis-mc/padevia' && !switched.has(id)) ||
        (lines > 0 && turnedOn(id) && switchPrOf(id, full).state === 'none');
      return {
        items: [
          {
            repository_id: id,
            full_name: full,
            state: change ? 'change' : 'nothing_to_change',
            mode: 'pr',
            files: change
              ? [
                  {
                    path: '.github/workflows/ci.yml',
                    diff: '-    runs-on: [self-hosted, linux]\n+    runs-on: ${{ vars.CRSP_RUNS_ON_LINUX }}',
                  },
                ]
              : [],
            diff: change
              ? '-    runs-on: [self-hosted, linux]\n+    runs-on: ${{ vars.CRSP_RUNS_ON_LINUX }}'
              : '',
            skipped: [],
          },
        ],
      };
    })
    // LOOK397: the Save of the Policy tab, the extra packages and the image profile stay for this tab.
    .on(
      'PATCH',
      '/api/v1/repositories/:id/policy',
      (c: { body?: Record<string, unknown> }, p: P) => {
        const {
          confirm_fork_risk: _f,
          confirm_fallback_cost: _c,
          ...patch
        } = c.body ?? {};
        void _f;
        void _c;
        savePolicy(Number(p.id), patch);
        return apiRepository(repoOfId(Number(p.id)) ?? 'octo/app').policy;
      },
    )
    .on(
      'PUT',
      '/api/v1/repositories/:id/extra-packages',
      (c: { body?: { text?: string } }, p: P) => {
        const text = (c.body?.text ?? '').trim();
        savePolicy(Number(p.id), {
          extra_packages:
            text === ''
              ? []
              : text
                  .split(/\r?\n/)
                  .map((l) => l.trim())
                  .filter(Boolean),
        });
        return { text };
      },
    )
    .on(
      'PUT',
      '/api/v1/repositories/:id/image-profile',
      (c: { body?: { profile_id?: string } }, p: P) => {
        savePolicy(Number(p.id), { image_profile: c.body?.profile_id ?? '' });
        return {};
      },
    )
    .on('GET', '/api/v1/repositories/:id/image-profile', (_c: unknown, p: P) => {
      const base = { layers: [], toolchains: [], services: [], repositories: [] };
      const choices = [
        { id: 'base', title: 'Base', kind: 'standard', ...base },
        {
          id: 'rust-cross',
          title: 'Rust and cross builds',
          kind: 'standard',
          ...base,
          layers: [{ id: 'llvm', name: 'LLVM cross-compiler', purpose: 'clang-cl' }],
          services: [
            { name: 'postgres', image: 'postgres:16' },
            { name: 'redis', image: 'redis:7' },
          ],
        },
      ];
      const chosen = String(savedPolicy(Number(p.id))['image_profile'] ?? '');
      return {
        chosen,
        profile: choices.find((x) => x.id === chosen) ?? choices[0],
        choices,
      };
    })
    .on('POST', '/api/v1/runs-on-pr', (c: { body?: { repository_id?: number } }) => {
      const id = c.body?.repository_id ?? 0;
      switched.add(id);
      openSwitchPr(id);
      return {
        items: [
          {
            repository_id: id,
            full_name: repoOfId(id) ?? 'octo/app',
            state: 'opened',
            number: 41,
            url: `https://github.com/${repoOfId(id) ?? 'octo/app'}/pull/41`,
          },
        ],
      };
    })
    // LOOK418 (D779): the state of the pull request of Turn on: none, open (merge it on GitHub) or merged (the webhook said so).
    .on('GET', '/api/v1/repositories/:id/switch-pr', (_c: unknown, p: P) =>
      switchPrOf(Number(p.id), repoOfId(Number(p.id)) ?? 'octo/app'),
    )
    // LOOK422 (D805): "Merge them for me": crsp merges each open pull request it opened; one whose repository needs a review stays open.
    .on(
      'POST',
      '/api/v1/switch-prs/merge',
      (c: { body?: { repository_ids?: number[] } }) => ({
        items: mergeSwitchPrs(
          (c.body?.repository_ids ?? []).map((id) => ({
            id,
            full: repoOfId(id) ?? 'octo/app',
          })),
        ).map((x) => ({
          repository_id: x.id,
          ...x.state,
        })),
      }),
    )
    // LOOK418 (D800): "Run a test job now": one small job per repository, read again until it has passed.
    .on('POST', '/api/v1/test-jobs', (c: { body?: { repository_ids?: number[] } }) => {
      startTestJobs(c.body?.repository_ids ?? [], testMachineOf, protoClock.t);
      return { items: testJobsOf(c.body?.repository_ids ?? []) };
    })
    .on('GET', '/api/v1/test-jobs', (c: { query: URLSearchParams }) => {
      const ids = (c.query.get('repository_ids') ?? '')
        .split(',')
        .filter(Boolean)
        .map(Number);
      return { items: testJobsOf(ids.length > 0 ? ids : undefined) };
    })
    // LOOK411 (D762): Job sizes is read only; the row menu overrides a size (PUT) or goes back to Automatic (DELETE).
    .on('GET', '/api/v1/job-sizes', (c: { query: URLSearchParams }) =>
      jobSizesOf(c.query.get('repository') ?? 'luis-mc/moobable'),
    )
    .on(
      'PUT',
      '/api/v1/job-sizes',
      (c: {
        body?: {
          repository?: string;
          pattern?: string;
          class?: 'light' | 'normal' | 'heavy';
        };
      }) => {
        if (c.body?.repository && c.body.pattern && c.body.class)
          sizeOverrides.set(`${c.body.repository}|${c.body.pattern}`, c.body.class);
        return jobSizesOf(c.body?.repository ?? 'luis-mc/moobable');
      },
    )
    .on('DELETE', '/api/v1/job-sizes', (c: { query: URLSearchParams }) => {
      sizeOverrides.delete(`${c.query.get('repository')}|${c.query.get('pattern')}`);
      return jobSizesOf(c.query.get('repository') ?? 'luis-mc/moobable');
    })
    // LOOK411 (D765, D766): the Image tab is read only: the layers the image holds and why, and the quiet history of heals.
    .on('GET', '/api/v1/repositories/:id/image-layers', (_c: unknown, p: P) =>
      imageLayersOf(repoOfId(Number(p.id)) ?? 'luis-mc/moobable'),
    )
    .on('GET', '/api/v1/repositories/:id', (_c: unknown, p: P) => {
      const full = repoOfId(Number(p.id));
      return full ? apiRepository(full) : repository();
    })
    .on(
      'POST',
      '/api/v1/repository-plans',
      (c: { body?: { changes?: { repository_id: number }[] } }) => {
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
        plans.set(id, {
          plan,
          repos: (c.body?.changes ?? []).map((x) => x.repository_id),
        });
        return plan;
      },
    )
    .on('POST', '/api/v1/repository-plans/:id/apply', (_c: unknown, p: P) => {
      const rec = plans.get(p.id ?? '');
      if (!rec)
        return { status: 404, error: { code: 'not_found', message: 'No such plan' } };
      rec.started = Date.now();
      // The ticks may have changed after the plan was made: Apply does what the Review shows now.
      rec.plan = { ...rec.plan, state: 'applying', steps: planSteps(rec.repos) };
      return planNow(p.id ?? '');
    })
    .on('GET', '/api/v1/repository-plans/:id', (_c: unknown, p: P) => {
      return (
        planNow(p.id ?? '') ?? {
          status: 404,
          error: { code: 'not_found', message: 'No such plan' },
        }
      );
    })
    .on('POST', '/api/v1/repository-plans/:id/stop', (_c: unknown, p: P) => {
      const rec = plans.get(p.id ?? '');
      const now = planNow(p.id ?? '');
      if (!rec || !now)
        return {
          status: 409,
          error: { code: 'conflict', message: 'The plan has ended.' },
        };
      rec.plan = { ...now, state: 'stopped' };
      return rec.plan;
    })
    .on('GET', '/api/v1/jobs/:id', (c: { query: Q }, p: P) => {
      const def = jobRec(Number(p.id));
      if (!def)
        return { status: 404, error: { code: 'not_found', message: 'No such job' } };
      const forced = new URL(window.location.href).searchParams.get('wait');
      let j = apiJobDetail(jobAt(def, protoClock.t), protoClock.t);
      if (forced && WAIT_REASON[forced]) {
        const q: Record<string, unknown> = {
          ...j,
          state: 'queued',
          wait_reason: WAIT_REASON[forced],
        };
        for (const k of [
          'result',
          'wait_text',
          'slot_at',
          'started_at',
          'finished_at',
          'runner_id',
          'runner_name',
        ])
          delete q[k];
        j = q as unknown as Schemas['JobDetail'];
      }
      const wait = waitOf(j, forced);
      void c;
      return wait ? { ...j, wait_model: wait } : j;
    });
  void repoId;
}
