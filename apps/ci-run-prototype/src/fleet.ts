// LOOK121: the machines and runners of the demo pool. Eight machines with different systems (LOOK461 added three: every mix of Windows, Linux and macOS); times are simulated
// seconds (t = 0 is 07:53:32). A machine may be offline or draining in a time window. `data.ts` re-exports all of
// this, so other pages import from './data'.

export type Backend =
  'container' | 'tart-vm' | 'host' | 'native' | 'kvm-vm' | 'hyperv-vm';
export type MachineState = 'online' | 'draining' | 'offline';

export interface RunnerDef {
  /** The runner name GitHub shows, e.g. `macmini-tart-1-r1298240101`. */
  name: string;
  machineId: string;
  /** 1-based; a job holds the slot that its runner owns. */
  slot: number;
  backend: Backend;
  /** The system the runner runs jobs for, when it is not the machine's own (a Windows VM on a Linux host, LOOK461). */
  os?: 'windows' | 'macos' | 'linux';
  /** What the runner offers, without `self-hosted`. */
  labels: readonly string[];
  /** One line on how crsp prepares it for each job. */
  note: string;
}

export interface MachineWindow {
  from: number;
  to: number;
  state: 'offline' | 'draining';
  why: string;
}

export interface MachineDef {
  id: string;
  name: string;
  os: 'windows' | 'macos' | 'linux';
  osLabel: string;
  arch: 'amd64' | 'arm64';
  /** One line for a header: system and how the runners live on it. */
  host: string;
  hardware: string;
  cores: number;
  memoryGb: number;
  slots: number;
  memoryBudget: number;
  cpuBudget: number;
  backendText: string;
  labels: readonly string[];
  runners: readonly RunnerDef[];
  /** Load without jobs, and added by each running job (percent). */
  base: { memory: number; cpu: number };
  perJob: { memory: number; cpu: number };
  phase: number;
  windows: readonly MachineWindow[];
}

const rn = (
  machineId: string,
  kind: string,
  n: number,
  id: number,
  backend: Backend,
  labels: readonly string[],
  note: string,
): RunnerDef => ({
  name: `${machineId}-${kind}-${n}-r${id}`,
  machineId,
  slot: n,
  backend,
  labels,
  note,
});

const GRP_LABELS = ['linux', 'x64', 'crsp-pool'] as const;
const grpNote = 'Docker container, cleaned before each job';
const GRP_IDS = [1298238811, 1298239042, 1298230001, 1298239077, 1298239310, 1298239455];

export const MACHINES: readonly MachineDef[] = [
  {
    id: 'gameroompc',
    name: 'GameRoomPC',
    os: 'windows',
    osLabel: 'Windows 11',
    arch: 'amd64',
    host: 'Windows 11, Linux containers in WSL2',
    hardware: 'Ryzen 7 7800X3D, 8 cores',
    cores: 8,
    memoryGb: 64,
    slots: 6,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Docker containers in WSL2',
    labels: GRP_LABELS,
    runners: [
      ...GRP_IDS.map((id, i) =>
        rn('gameroompc', 'pool', i + 1, id, 'container', GRP_LABELS, grpNote),
      ),
      // LOOK394: two kept Windows runners (Largest job Medium), so Windows jobs run beside the Linux ones from the start.
      ...[1298241101, 1298241102].map((id, i) =>
        rn(
          'gameroompc',
          'native',
          i + 7,
          id,
          'native',
          ['windows', 'x64'],
          'Windows service; D:\\work wiped before each job',
        ),
      ),
      // CRSP921: the Windows VM backend (RELEASE-195, off by default): a Hyper-V VM made from the image for each job. Its page shows
      // the start stage times.
      rn(
        'gameroompc',
        'vm',
        9,
        1298241201,
        'hyperv-vm',
        ['windows', 'x64', 'hyperv'],
        'Windows 11 VM on Hyper-V, made from the image for each job and deleted after it',
      ),
    ],
    base: { memory: 41, cpu: 8 },
    perJob: { memory: 7, cpu: 6 },
    phase: 0,
    windows: [],
  },
  {
    id: 'macmini',
    name: 'Mac mini',
    os: 'macos',
    osLabel: 'macOS 15 Sequoia',
    arch: 'arm64',
    host: 'macOS 15, Apple silicon, Tart VMs and one host runner',
    hardware: 'Mac mini M4, 10 cores',
    cores: 10,
    memoryGb: 24,
    slots: 3,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Tart VMs (2 at a time, an Apple limit) and one host runner',
    labels: ['macos', 'arm64'],
    runners: [
      rn(
        'macmini',
        'tart',
        1,
        1298240101,
        'tart-vm',
        ['macos', 'arm64', 'tart'],
        'Tart VM cloned from macos15-xcode16, deleted after the job',
      ),
      rn(
        'macmini',
        'tart',
        2,
        1298240102,
        'tart-vm',
        ['macos', 'arm64', 'tart'],
        'Tart VM cloned from macos15-xcode16, deleted after the job',
      ),
      rn(
        'macmini',
        'host',
        3,
        1298240103,
        'host',
        ['macos', 'arm64', 'host'],
        'Runs on the host as a launchd service; workspace wiped before each job',
      ),
    ],
    base: { memory: 30, cpu: 5 },
    perJob: { memory: 17, cpu: 14 },
    phase: 1.3,
    windows: [],
  },
  {
    id: 'linuxsrv',
    name: 'Linux server',
    os: 'linux',
    osLabel: 'Ubuntu 24.04 LTS',
    arch: 'amd64',
    host: 'Ubuntu 24.04, x64, Docker runners and one GPU runner',
    hardware: 'EPYC 7443P, 24 cores, RTX 3060',
    cores: 24,
    memoryGb: 128,
    slots: 6,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Docker containers',
    labels: ['linux', 'x64'],
    runners: [
      ...[1, 2, 3, 4, 5, 6].map((n) =>
        rn(
          'linuxsrv',
          'docker',
          n,
          1298240200 + n,
          'container',
          n === 6 ? ['linux', 'x64', 'gpu'] : ['linux', 'x64'],
          n === 6
            ? 'Docker container with the NVIDIA runtime, cleaned before each job'
            : 'Docker container, cleaned before each job',
        ),
      ),
      // LOOK393 (D717): a repository that keeps caches between jobs has one kept Linux runner; crsp places it itself.
      rn(
        'linuxsrv',
        'cache',
        7,
        1298240260,
        'host',
        ['linux', 'x64', 'keep-caches'],
        'systemd service; kept for repositories that keep caches between jobs',
      ),
    ],
    base: { memory: 12, cpu: 6 },
    perJob: { memory: 10, cpu: 9 },
    phase: 2.1,
    windows: [],
  },
  {
    id: 'winbuild',
    name: 'Windows build box',
    os: 'windows',
    osLabel: 'Windows Server 2025',
    arch: 'amd64',
    host: 'Windows Server 2025, x64, native Windows runners',
    hardware: 'Ryzen 9 7900, 12 cores',
    cores: 12,
    memoryGb: 32,
    slots: 3,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Native Windows services (no containers)',
    labels: ['windows', 'x64'],
    runners: [1, 2, 3].map((n) =>
      rn(
        'winbuild',
        'native',
        n,
        1298240300 + n,
        'native',
        ['windows', 'x64', 'msbuild'],
        'Windows service; D:\\work wiped before each job',
      ),
    ),
    base: { memory: 22, cpu: 6 },
    perJob: { memory: 20, cpu: 15 },
    phase: 3.4,
    windows: [
      { from: 640, to: 730, state: 'draining', why: 'restart for Windows updates' },
      { from: 730, to: 790, state: 'offline', why: 'restarting for Windows updates' },
    ],
  },
  {
    id: 'rpi5',
    name: 'Raspberry Pi 5',
    os: 'linux',
    osLabel: 'Debian 13 (arm64)',
    arch: 'arm64',
    host: 'Debian 13, arm64, host runners',
    hardware: 'Raspberry Pi 5, 4 cores',
    cores: 4,
    memoryGb: 8,
    slots: 2,
    memoryBudget: 85,
    cpuBudget: 70,
    backendText: 'Host runners (systemd)',
    labels: ['linux', 'arm64', 'rpi'],
    runners: [1, 2].map((n) =>
      rn(
        'rpi5',
        'host',
        n,
        1298240400 + n,
        'host',
        ['linux', 'arm64', 'rpi'],
        'systemd service; workspace on NVMe wiped before each job',
      ),
    ),
    base: { memory: 18, cpu: 4 },
    perJob: { memory: 25, cpu: 24 },
    phase: 4.2,
    windows: [
      { from: 450, to: 780, state: 'offline', why: 'no heartbeat, probably unplugged' },
    ],
  },
  // LOOK461 (D822): the other mixes of systems, so every case of the runner proposal shows in the one demo world.
  // Windows with WSL 2 installed but not ready: only Windows runners; the Linux line waits for WSL.
  {
    id: 'studiopc',
    name: 'Studio PC',
    os: 'windows',
    osLabel: 'Windows 11 Pro',
    arch: 'amd64',
    host: 'Windows 11, x64, native Windows runners (WSL 2 not ready)',
    hardware: 'Ryzen 7 5800X, 8 cores',
    cores: 8,
    memoryGb: 32,
    slots: 2,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Native Windows services',
    labels: ['windows', 'x64'],
    runners: [1, 2].map((n) =>
      rn(
        'studiopc',
        'native',
        n,
        1298240500 + n,
        'native',
        ['windows', 'x64'],
        'Windows service; D:\\work wiped before each job',
      ),
    ),
    base: { memory: 24, cpu: 5 },
    perJob: { memory: 20, cpu: 15 },
    phase: 2.7,
    windows: [],
  },
  // Linux with KVM: Linux containers per job and Windows virtual machines (one per job).
  {
    id: 'kvmhost',
    name: 'KVM host',
    os: 'linux',
    osLabel: 'Ubuntu 24.04 LTS',
    arch: 'amd64',
    host: 'Ubuntu 24.04, x64, Docker containers and Windows VMs on KVM',
    hardware: 'Ryzen 9 5950X, 16 cores',
    cores: 16,
    memoryGb: 64,
    slots: 4,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Docker containers and KVM virtual machines',
    labels: ['linux', 'x64'],
    runners: [
      ...[1, 2, 3, 4].map((n) =>
        rn(
          'kvmhost',
          'docker',
          n,
          1298240600 + n,
          'container',
          ['linux', 'x64'],
          'Docker container, cleaned before each job',
        ),
      ),
      ...[5, 6].map((n) => ({
        ...rn(
          'kvmhost',
          'vm',
          n,
          1298240600 + n,
          'kvm-vm',
          ['windows', 'x64', 'kvm'],
          'Windows VM on KVM, made from the image for each job and deleted after it',
        ),
        os: 'windows' as const,
      })),
    ],
    base: { memory: 14, cpu: 5 },
    perJob: { memory: 12, cpu: 10 },
    phase: 3.1,
    windows: [],
  },
  // macOS with Docker (colima) for Linux containers. It has just joined: crsp suggests its runners and waits for the person.
  {
    id: 'macstudio',
    name: 'Mac Studio',
    os: 'macos',
    osLabel: 'macOS 15 Sequoia',
    arch: 'arm64',
    host: 'macOS 15, Apple silicon, Tart VMs, one host runner and Linux containers',
    hardware: 'Mac Studio M2 Ultra, 24 cores',
    cores: 24,
    memoryGb: 64,
    slots: 2,
    memoryBudget: 85,
    cpuBudget: 60,
    backendText: 'Tart VMs and Docker (colima)',
    labels: ['macos', 'arm64'],
    runners: [],
    base: { memory: 20, cpu: 4 },
    perJob: { memory: 15, cpu: 8 },
    phase: 0.7,
    windows: [],
  },
];

export const MACHINE = MACHINES[0] as MachineDef;

/** LOOK207: the place of a job GitHub ran on its own hosted runner (the lists' `github` machine). Never in MACHINES:
 * it is not part of the pool; machineById answers it so a job page can name where such a job ran. */
export const GITHUB_HOSTED_MACHINE: MachineDef = {
  id: 'github',
  name: 'GitHub-hosted',
  os: 'linux',
  osLabel: 'Ubuntu 24.04 (GitHub-hosted)',
  arch: 'amd64',
  host: 'GitHub-hosted runner, outside the pool',
  hardware: 'GitHub standard runner, 4 cores',
  cores: 4,
  memoryGb: 16,
  slots: 1,
  memoryBudget: 100,
  cpuBudget: 100,
  backendText: 'GitHub-hosted',
  labels: ['ubuntu-latest'],
  runners: [],
  base: { memory: 10, cpu: 5 },
  perJob: { memory: 30, cpu: 40 },
  phase: 0,
  windows: [],
};

/** LOOK212: the machine id of a job GitHub ran on its own hosted runner (never part of the pool). */
export const GITHUB_HOSTED = 'github';

/** Where a job ran: the pool machine's name, or `GitHub-hosted`. */
export const machineLabel = (id: string): string => machineById(id)?.name ?? id;

export function machineById(id: string): MachineDef | undefined {
  return (
    MACHINES.find((m) => m.id === id) ??
    (id === 'github' ? GITHUB_HOSTED_MACHINE : undefined)
  );
}

export function machineWindowAt(m: MachineDef, t: number): MachineWindow | undefined {
  return m.windows.find((w) => t >= w.from && t < w.to);
}

export function machineStateAt(m: MachineDef, t: number): MachineState {
  return machineWindowAt(m, t)?.state ?? 'online';
}

/** A clock time for a simulated second: the recording started at 07:53:32. */
export function clock(t: number): string {
  const base = 7 * 3600 + 53 * 60 + 32 + Math.floor(t);
  const h = Math.floor(base / 3600) % 24;
  const m = Math.floor(base / 60) % 60;
  const s = base % 60;
  return [h, m, s].map((x) => String(x).padStart(2, '0')).join(':');
}

/** `pool-2` for `gameroompc-pool-2-r1298239042`. */
export function runnerShort(name: string, machineId?: string): string {
  const noId = name.replace(/-r\d+$/, '');
  return machineId && noId.startsWith(`${machineId}-`)
    ? noId.slice(machineId.length + 1)
    : noId;
}

export function runnerByName(name: string): RunnerDef | undefined {
  for (const m of MACHINES) {
    const r = m.runners.find((x) => x.name === name);
    if (r) return r;
  }
  return undefined;
}

/** LOOK212: a small deterministic random source for the demo records (the same numbers as pages5 `rand`, kept here so
 * the model files import no prototype page; WP-C1 can point pages5's copy at this one). */
export function demoRand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The seed of a text (FNV-1a), for `demoRand`. */
export function demoSeed(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
