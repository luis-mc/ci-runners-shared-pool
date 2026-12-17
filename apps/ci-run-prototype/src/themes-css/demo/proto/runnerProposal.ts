// LOOK461 (owner D821, D822): the fake controller side of the runner proposal. crsp does not make runners by itself: for each machine it
// SUGGESTS the runners it could make (system, kind, how it runs, how many, the size of a job, and why), the person looks at them, changes
// the counts and sizes, and approves; nothing is made before that. A line that cannot exist on the machine is returned too, with its
// reason (macOS on a PC, Linux without WSL 2, Windows without KVM, Windows on ARM), so the person sees why it is not offered.
//   GET  /api/v1/machines/{id}/runner-proposal         the lines, what is made now, and what changed since the person approved
//   POST /api/v1/machines/{id}/runner-proposal/make    { lines: { <line id>: { count, size } } } makes (or changes) the runners
//   POST /api/v1/machines/{id}/runner-proposal/keep    "Keep as is": the machine stays as it is for the share it has now
// The runners made are the machine's runner list in `fleet.ts`, so every page counts them. A line's id: `<system>-<how>`.
import { MACHINES, type MachineDef, type RunnerDef } from '../../../fleet';
import type { Mock } from '../fixtures';
import { backendsOf } from './backends';
import { baseSize, cpuBudgetOf, fitSize, memoryBudgetOf } from './build';
import { addedDocker } from './added';
import { setRunnerSize, sizeOfRunner, type SizeName } from './runnerState';

type System = 'linux' | 'windows' | 'macos';
type Kind = 'persistent' | 'ephemeral';
type P = Record<string, string>;

/** The machines that have /dev/kvm (the Android emulator, Windows virtual machines). Also read by the runner model. */
export const HAS_KVM = new Set(['linuxsrv', 'kvmhost', 'added-win-vm']);

/** The machines where a repository keeps caches between jobs on Linux, so one persistent Linux runner is suggested beside the containers. */
const KEEPS_CACHES = new Set(['linuxsrv']);

export interface ProposalLine {
  id: string;
  system: System;
  kind: Kind;
  /** How the runner runs: on the machine, a container per job, a VM per job. */
  how: string;
  /** False: the machine cannot run it. `why` is then the reason. */
  available: boolean;
  /** What crsp found that led to the suggestion, or why the line cannot exist. */
  why: string;
  /** What fixes a reason (Turn on WSL): a label and an address of the console. */
  fix?: { label: string; to: string };
  /** The most it can be set to; `up_to`: the count is how many may run at once, not how many exist. */
  max: number;
  up_to: boolean;
  suggested: { count: number; size: SizeName };
  made: { count: number; size: SizeName };
}

export interface RunnerProposal {
  machine_id: string;
  machine_name: string;
  /** pending: nothing is made yet; approved: the person approved, the lines hold what is made now. */
  state: 'pending' | 'approved';
  share_pct: number;
  budget: { cpus: number; memory_gb: number };
  lines: ProposalLine[];
  /** The share moved since the person approved and crsp now suggests another count: asked again, never changed by itself. */
  difference?: { text: string[]; ids: string[] };
}

export const SIZES: Record<SizeName, { cpus: number; gb: number }> = {
  small: { cpus: 2, gb: 4 },
  medium: { cpus: 4, gb: 8 },
  large: { cpus: 8, gb: 16 },
};
const ORDER: readonly SizeName[] = ['small', 'medium', 'large'];

/** The share (percent of the machine's CPUs) at which the person last approved, and the share they said "Keep as is" at. */
const approvedAt = new Map<string, number>();
const keptAt = new Map<string, number>();
/** The size of the containers of a machine (they are not runner objects with a size of their own). */
const containerSize = new Map<string, SizeName>();
let seq = 0;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const SYSTEM_WORD: Record<System, string> = { linux: 'Linux', windows: 'Windows', macos: 'macOS' };

function budgetAt(m: MachineDef, pct: number): { cpus: number; gb: number } {
  return { cpus: Math.round((m.cores * pct) / 100), gb: Math.round((m.memoryGb * memoryBudgetOf(m)) / 100) };
}

/** The largest size, from `want` down, that one job of the machine's share holds. */
function fitAt(m: MachineDef, want: SizeName, pct: number): SizeName {
  const b = budgetAt(m, pct);
  const from = ORDER.indexOf(want);
  return [...ORDER].slice(0, from + 1).reverse().find((s) => SIZES[s].cpus <= b.cpus && SIZES[s].gb <= b.gb) ?? 'small';
}

interface Caps {
  wsl: 'ready' | 'not_ready' | 'none';
  wslReason: string;
  docker: boolean;
  dockerReason: string;
  tart: boolean;
  kvm: boolean;
  kvmAllowed: boolean;
}

function capsOf(m: MachineDef): Caps {
  const set = backendsOf(m.id).backends;
  const get = (name: string) => set.find((b) => b.name === name);
  const wsl = get('wsl2');
  const docker = get('docker');
  const kvm = get('kvm');
  const dockerHere =
    docker?.usable === true || m.runners.some((r) => r.backend === 'container') || addedDocker.has(m.id);
  return {
    wsl: wsl?.usable ? 'ready' : wsl?.present ? 'not_ready' : 'none',
    wslReason: wsl?.reason ?? 'WSL 2 is not installed.',
    docker: dockerHere,
    dockerReason: docker?.reason ?? 'Docker is not installed.',
    tart: get('tart')?.usable === true,
    kvm: kvm?.usable === true || HAS_KVM.has(m.id),
    kvmAllowed: kvm ? kvm.allowed : HAS_KVM.has(m.id),
  };
}

const readyPath = (m: MachineDef) => `/pool/machines/${m.id}/ready`;

/** Which runner objects of the machine belong to a line. */
function ofLine(m: MachineDef, id: string): RunnerDef[] {
  const pick = (backend: RunnerDef['backend'], os?: string) =>
    m.runners.filter((r) => r.backend === backend && (os === undefined || (r.os ?? m.os) === os));
  switch (id) {
    case 'linux-container':
      return pick('container');
    case 'linux-host':
      return pick('host', 'linux');
    case 'windows-host':
      return pick('native');
    case 'windows-vm':
      return pick('kvm-vm');
    case 'macos-tart':
      return pick('tart-vm');
    case 'macos-host':
      return pick('host', 'macos');
    default:
      return [];
  }
}

interface Template {
  id: string;
  system: System;
  kind: Kind;
  how: string;
  max: number;
  up_to: boolean;
}

const TEMPLATES: Record<string, Template> = {
  'linux-container': { id: 'linux-container', system: 'linux', kind: 'ephemeral', how: 'Container per job', max: 24, up_to: true },
  'linux-host': { id: 'linux-host', system: 'linux', kind: 'persistent', how: 'On the machine', max: 4, up_to: false },
  'windows-host': { id: 'windows-host', system: 'windows', kind: 'persistent', how: 'On the machine', max: 8, up_to: false },
  'windows-vm': { id: 'windows-vm', system: 'windows', kind: 'ephemeral', how: 'Windows VM per job (KVM)', max: 8, up_to: true },
  'macos-tart': { id: 'macos-tart', system: 'macos', kind: 'ephemeral', how: 'Tart VM per job', max: 2, up_to: true },
  'macos-host': { id: 'macos-host', system: 'macos', kind: 'persistent', how: 'On the Mac', max: 1, up_to: false },
};

/** What crsp found, in one line: the cores and memory and the share they are measured against. */
const found = (m: MachineDef, pct: number): string => {
  const b = budgetAt(m, pct);
  return `${m.cores} cores and ${m.memoryGb} GB, share ${pct}% (${b.cpus} CPUs, ${b.gb} GB).`;
};

interface Spec {
  t: Template;
  available: boolean;
  why: (pct: number) => string;
  fix?: { label: string; to: string };
  /** The count at the machine's own share (before the share scales it) and whether the share scales it. */
  base: number;
  scales: boolean;
}

/** The lines this machine can have, then the ones it cannot but a person might expect. */
function specsOf(m: MachineDef): Spec[] {
  const c = capsOf(m);
  const out: Spec[] = [];
  const no = (id: string, why: string, fix?: { label: string; to: string }): Spec => ({
    t: TEMPLATES[id]!,
    available: false,
    why: () => why,
    base: 0,
    scales: false,
    ...(fix ? { fix } : {}),
  });
  const arm = m.arch === 'arm64';
  const winArm = 'crsp does not run Windows on ARM computers.';
  if (m.os === 'windows') {
    out.push({
      t: TEMPLATES['windows-host']!,
      available: true,
      base: clamp(Math.round(m.cores / 4), 1, 4),
      scales: true,
      why: (pct) => `About one runner for every 4 cores. ${found(m, pct)}`,
    });
    if (c.wsl === 'ready' && c.docker)
      out.push({
        t: { ...TEMPLATES['linux-container']!, how: 'Container per job (WSL 2)' },
        available: true,
        base: m.slots,
        scales: true,
        why: (pct) => `WSL 2 and Docker answer. Each Linux job gets its own container. ${found(m, pct)}`,
      });
    else if (c.wsl === 'not_ready')
      out.push(
        no('linux-container', `Linux needs WSL 2. ${c.wslReason}`, { label: 'Turn on WSL', to: readyPath(m) }),
      );
    else
      out.push(
        no('linux-container', 'Linux needs WSL 2, and it is not installed on this PC.', {
          label: 'Install WSL 2',
          to: readyPath(m),
        }),
      );
    out.push(no('macos-tart', 'macOS runs only on Apple computers.'));
  }
  if (m.os === 'linux') {
    if (c.docker)
      out.push({
        t: { ...TEMPLATES['linux-container']!, how: 'Container per job (Docker)' },
        available: true,
        base: m.slots,
        scales: true,
        why: (pct) => `Docker answers. Each Linux job gets its own container. ${found(m, pct)}`,
      });
    else out.push(no('linux-container', c.dockerReason, { label: 'Install Docker', to: readyPath(m) }));
    out.push({
      t: TEMPLATES['linux-host']!,
      available: true,
      base: c.docker ? (KEEPS_CACHES.has(m.id) ? 1 : 0) : clamp(Math.round(m.cores / 2), 1, 3),
      scales: !c.docker,
      why: (pct) =>
        c.docker
          ? KEEPS_CACHES.has(m.id)
            ? 'A repository keeps its caches between jobs, so crsp suggests one persistent Linux runner beside the containers.'
            : 'Optional. A persistent Linux runner keeps caches between jobs; crsp suggests one only when a repository asks for it.'
          : `No container engine here, so Linux jobs run on persistent runners on the machine. ${found(m, pct)}`,
    });
    if (c.kvm && !arm)
      out.push({
        t: TEMPLATES['windows-vm']!,
        available: true,
        base: c.kvmAllowed ? 2 : 0,
        scales: true,
        why: (pct) =>
          c.kvmAllowed
            ? `KVM is on, so each Windows job gets its own virtual machine. ${found(m, pct)}`
            : 'KVM is there, but Windows virtual machines are not turned on for this machine. Turn it on here by choosing a count.',
      });
    else out.push(no('windows-vm', arm ? winArm : 'Windows virtual machines need KVM, and this machine has none.'));
    out.push(no('macos-tart', 'macOS runs only on Apple computers.'));
  }
  if (m.os === 'macos') {
    if (c.tart)
      out.push({
        t: TEMPLATES['macos-tart']!,
        available: true,
        base: 2,
        scales: false,
        why: () => 'Tart is installed. Each macOS job gets its own VM; an Apple limit allows 2 at a time.',
      });
    else out.push(no('macos-tart', 'Tart is not installed on this Mac.', { label: 'Install Tart', to: readyPath(m) }));
    out.push({
      t: TEMPLATES['macos-host']!,
      available: true,
      base: 1,
      scales: false,
      why: () => 'One persistent runner on the Mac itself, for jobs that need the real desktop or hardware.',
    });
    if (c.docker)
      out.push({
        t: { ...TEMPLATES['linux-container']!, how: 'Container per job (Docker, colima)' },
        available: true,
        base: Math.max(2, m.slots),
        scales: true,
        why: (pct) => `Docker (colima) answers, so Linux jobs get their own container. ${found(m, pct)}`,
      });
    else
      out.push(
        no('linux-container', 'Docker is not installed on this Mac, so there are no Linux containers.', {
          label: 'Install Docker',
          to: readyPath(m),
        }),
      );
    out.push(no('windows-vm', winArm));
  }
  // The order of a machine: what it can run first, in the order above; what it cannot after.
  return [...out.filter((s) => s.available), ...out.filter((s) => !s.available)];
}

/** What crsp suggests for a line at a share of the machine's CPUs. */
function suggestAt(m: MachineDef, s: Spec, pct: number): { count: number; size: SizeName } {
  if (!s.available) return { count: 0, size: 'medium' };
  const factor = pct / m.cpuBudget;
  const count = s.base === 0 ? 0 : clamp(Math.round(s.scales ? s.base * factor : s.base), 1, s.t.max);
  return { count, size: fitAt(m, 'medium', pct) };
}

/** The approved state: nothing made yet and never approved is pending. */
const isApproved = (m: MachineDef): boolean => approvedAt.has(m.id) || m.runners.length > 0;

function madeOf(m: MachineDef, s: Spec): { count: number; size: SizeName } {
  const objs = ofLine(m, s.t.id);
  const first = objs[0];
  const size: SizeName =
    s.t.id === 'linux-container'
      ? (containerSize.get(m.id) ?? fitSize('medium', m.id))
      : first
        ? fitSize(sizeOfRunner(first.name, baseSize(first.backend)), m.id)
        : fitSize('medium', m.id);
  return { count: objs.length, size };
}

export function proposalOf(id: string): RunnerProposal | undefined {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  const pct = cpuBudgetOf(m);
  const specs = specsOf(m);
  const approved = isApproved(m);
  const lines: ProposalLine[] = specs.map((s) => ({
    id: s.t.id,
    system: s.t.system,
    kind: s.t.kind,
    how: s.t.how,
    available: s.available,
    why: s.why(pct),
    ...(s.fix ? { fix: s.fix } : {}),
    max: s.t.max,
    up_to: s.t.up_to,
    suggested: suggestAt(m, s, pct),
    made: s.available ? madeOf(m, s) : { count: 0, size: 'medium' },
  }));
  const out: RunnerProposal = {
    machine_id: m.id,
    machine_name: m.name,
    state: approved ? 'approved' : 'pending',
    share_pct: pct,
    budget: { cpus: budgetAt(m, pct).cpus, memory_gb: budgetAt(m, pct).gb },
    lines,
  };
  if (approved) {
    // The share the person approved or answered at: when the share moved, crsp asks again where its suggestion changed.
    const ref = keptAt.get(m.id) ?? approvedAt.get(m.id) ?? m.cpuBudget;
    if (ref !== pct) {
      const text: string[] = [];
      const ids: string[] = [];
      specs.forEach((s, i) => {
        if (!s.available) return;
        const before = suggestAt(m, s, ref).count;
        const now = lines[i]!.suggested.count;
        if (before === now || now === lines[i]!.made.count) return;
        const diff = now - lines[i]!.made.count;
        const what = `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} ${SYSTEM_WORD[s.t.system]} ${s.t.kind === 'persistent' ? 'runner' : s.t.how.toLowerCase().startsWith('container') ? 'container' : 'VM'}${Math.abs(diff) === 1 ? '' : 's'}`;
        ids.push(s.t.id);
        text.push(`crsp suggests ${what} because the share went from ${ref}% to ${pct}%.`);
      });
      if (text.length > 0) out.difference = { text, ids };
    }
  }
  return out;
}

let unit = 0;
function newRunner(m: MachineDef, s: Spec): RunnerDef {
  unit += 1;
  const slot = m.runners.reduce((n, r) => Math.max(n, r.slot), 0) + 1;
  const arch = m.arch === 'arm64' ? 'arm64' : 'x64';
  const backend: Record<string, RunnerDef['backend']> = {
    'linux-container': 'container',
    'linux-host': 'host',
    'windows-host': 'native',
    'windows-vm': 'kvm-vm',
    'macos-tart': 'tart-vm',
    'macos-host': 'host',
  };
  const note: Record<string, string> = {
    'linux-container': 'Docker container, cleaned before each job',
    'linux-host': 'systemd service; for repositories that keep caches between jobs',
    'windows-host': 'Windows service; D:\\work wiped before each job',
    'windows-vm': 'Windows VM on KVM, made from the image for each job and deleted after it',
    'macos-tart': 'Tart VM cloned from the macOS image, deleted after the job',
    'macos-host': 'Runs on the host as a launchd service; workspace wiped before each job',
  };
  const b = backend[s.t.id]!;
  return {
    name: `${m.id}-${b === 'container' ? 'docker' : b === 'native' ? 'native' : b === 'tart-vm' ? 'tart' : b === 'kvm-vm' ? 'vm' : 'host'}-${slot}-r${1298260000 + unit}`,
    machineId: m.id,
    slot,
    backend: b,
    ...(s.t.system !== m.os ? { os: s.t.system } : {}),
    labels: [s.t.system, arch, ...(b === 'tart-vm' ? ['tart'] : b === 'kvm-vm' ? ['kvm'] : [])],
    note: note[s.t.id]!,
  };
}

type Wanted = Record<string, { count: number; size: SizeName }>;

/** Makes the runners the person approved: adds the missing ones, removes the extra ones, sets the sizes. */
export function makeRunners(id: string, wanted: Wanted): RunnerProposal | undefined {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  const first = !isApproved(m);
  for (const s of specsOf(m)) {
    const w = wanted[s.t.id];
    if (!s.available || !w) continue;
    const count = clamp(Math.round(w.count), 0, s.t.max);
    const size = ORDER.includes(w.size) ? w.size : 'medium';
    let list = ofLine(m, s.t.id);
    if (list.length > count) {
      const drop = new Set(list.slice(count).map((r) => r.name));
      (m as { runners: MachineDef['runners'] }).runners = m.runners.filter((r) => !drop.has(r.name));
      list = ofLine(m, s.t.id);
    }
    while (list.length < count) {
      const r = newRunner(m, s);
      (m as { runners: MachineDef['runners'] }).runners = [...m.runners, r];
      list = ofLine(m, s.t.id);
    }
    if (s.t.id === 'linux-container') containerSize.set(m.id, size);
    else for (const r of list) setRunnerSize(r.name, size);
  }
  // The job slots are the runners that start fresh per job (Tart VMs, Windows VMs); a persistent host runner is one more, not a slot of its own.
  if (first) {
    const perJob = m.runners.filter((r) => r.backend === 'tart-vm' || r.backend === 'kvm-vm' || r.backend === 'container').length;
    (m as { slots: number }).slots = Math.max(1, perJob || m.runners.length);
  }
  approvedAt.set(m.id, cpuBudgetOf(m));
  keptAt.delete(m.id);
  return proposalOf(m.id);
}

export function keepAsIs(id: string): RunnerProposal | undefined {
  const m = MACHINES.find((x) => x.id === id);
  if (!m) return undefined;
  keptAt.set(m.id, cpuBudgetOf(m));
  return proposalOf(m.id);
}

/** Whether Linux containers are made on the machine (the runner model counts the Linux system of a Mac or a PC from it). */
export const containersMade = (m: MachineDef): boolean => m.runners.some((r) => r.backend === 'container');

export function installRunnerProposal(mock: Mock): void {
  const idOf = (p: P) => decodeURIComponent(p.id ?? '');
  const gone = { status: 404, error: { code: 'not_found', message: 'No such machine' } };
  mock
    .on('GET', '/api/v1/machines/:id/runner-proposal', (_c: unknown, p: P) => proposalOf(idOf(p)) ?? gone)
    .on('POST', '/api/v1/machines/:id/runner-proposal/make', (c: { body?: { lines?: Wanted } }, p: P) =>
      makeRunners(idOf(p), c.body?.lines ?? {}) ?? gone,
    )
    .on('POST', '/api/v1/machines/:id/runner-proposal/keep', (_c: unknown, p: P) => keepAsIs(idOf(p)) ?? gone);
}
