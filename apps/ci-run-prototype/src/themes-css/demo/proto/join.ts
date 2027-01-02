// LOOK390 (D697 to D709): the fake controller side of the new steps of Add a machine (the API asks are in the PORT-LEDGER
// LOOK390 section). One demo world: the machines are the LOOK389 found ones (`scan.ts`) and the fleet's. Nothing is installed.
//   GET  /api/v1/join-plan?os=&arch=           what the join installs and does
//   POST /api/v1/join-codes/ssh                signs in once: the host key is asked first (409 host_key_changed when it is not the scanned one), a password
//                                              of `wrong` is refused; the typed password is never kept
//   POST /api/v1/join-links { name, os }       a short link; GET /api/v1/join-links/:id reads the wait (it turns green by itself
//                                              about 11 seconds after the link is made)
//   GET  /api/v1/join-pages/:code              what the no-sign-in page shows
//   POST /api/v1/machine-setups, GET /:id, POST /:id/install|restart|later|skip   Get ready (Docker; on Windows WSL 2 and Docker
//                                              and a restart; none on macOS)
//   POST /api/v1/machine-checks, GET /:id, POST /:id/retry   Check: self-test then one real job, about 10 seconds
// Review switch `?check=fail` makes the first real job of the tab fail, and a Proxmox guest's first setting check (retry passes); `?check=reset` clears it.
import type { Mock } from '../fixtures';
import { failure } from '../fixtures';
import type {
  CheckRow,
  JoinLink,
  JoinPage,
  JoinPlan,
  MachineCheck,
  MachineSetup,
  SetupItem,
  OsName,
} from '../../snap/console/screens/machines/addApi';
import { newJoin } from './core';
import { THIS_PC, addMachineDemo, addThisPcDemo, addedIdOf, setupAdded } from './added';
import { MACHINES } from '../../../fleet';
import { foundAt, hostPrintOf } from './scan';
import {
  addedMachineStates,
  registerMachineStates,
  type AddedMachineState,
} from './machineState';

const KEY = 'crsp-proto-check';
const ASKED = new URL(window.location.href).searchParams.get('check');
try {
  if (ASKED === 'reset') window.sessionStorage.removeItem(KEY);
  else if (ASKED === 'fail') window.sessionStorage.setItem(KEY, 'fail');
} catch {
  // No storage: the switch then holds for this load only.
}
// LOOK391: `?hostkey=changed` makes every machine show another SSH host key than the scan saw; `?hostkey=reset` clears it.
const HK = 'crsp-proto-hostkey';
const HK_ASKED = new URL(window.location.href).searchParams.get('hostkey');
try {
  if (HK_ASKED === 'reset') window.sessionStorage.removeItem(HK);
  else if (HK_ASKED === 'changed') window.sessionStorage.setItem(HK, 'changed');
} catch {
  // No storage: the switch then holds for this load only.
}
const hostKeyChanged = (): boolean => {
  try {
    return window.sessionStorage.getItem(HK) === 'changed';
  } catch {
    return HK_ASKED === 'changed';
  }
};
const failFirst = (): boolean => {
  try {
    return window.sessionStorage.getItem(KEY) === 'fail';
  } catch {
    return ASKED === 'fail';
  }
};

const CONTROLLER = {
  name: 'Home lab',
  address: 'crsp.lan:8443',
  fingerprint: 'SHA256 A4F2 91CC 07BE',
};
const VERSION = '0.1.96';
const SYSTEM: Record<OsName, string> = {
  linux: 'Linux',
  macos: 'macOS',
  windows: 'Windows',
};
const JOINED_AS: Record<OsName, string> = {
  linux: 'linuxsrv',
  macos: 'macmini',
  windows: 'winbuild',
};
/** The pool's own repository runs the check workflow; the job link opens a sample job page of the prototype. */
const CHECK_JOB = {
  repo: 'luis-mc/ci-runners-shared-pool',
  workflow: 'crsp check',
  to: '/runs/46929870120/jobs/2001',
};

const plan = (os: OsName, arch: string): JoinPlan => {
  const a = arch === 'arm64' ? 'arm64' : 'x64';
  return {
    installer: {
      system: SYSTEM[os],
      arch: a,
      version: VERSION,
      file: `crsp-agent-${os}-${a}${os === 'windows' ? '.exe' : '.sh'}`,
    },
    actions:
      os === 'windows'
        ? [
            'Install the crsp agent as a Windows service (administrator).',
            'Add a firewall rule for the agent to reach the controller. No port is opened inward.',
            'Create a local user the runners work as.',
          ]
        : os === 'macos'
          ? [
              'Install the crsp agent as a launch daemon (sudo).',
              'Create a standard user the runners work as.',
              'Install Tart for macOS jobs, if it is not there.',
            ]
          : [
              'Install the crsp agent as a systemd service (sudo).',
              'Create a user the runners work as, without a login.',
              'Add that user to the docker group, if Docker is there.',
            ],
    runner_types:
      os === 'windows'
        ? ['Windows native', 'Linux containers (WSL 2)']
        : os === 'macos'
          ? ['macOS in Tart']
          : ['Linux containers'],
    controller: CONTROLLER,
  };
};

// Join links
const links = new Map<string, { link: JoinLink; at: number }>();
const linkMachine = new Map<string, string>();
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let linkSeq = 0;
const codeNext = (): string => {
  if (linkSeq++ === 0) return '7KQ-2MD';
  const pick = () => ALPHA[Math.floor(Math.random() * ALPHA.length)] ?? 'A';
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
};
const linkNow = (rec: { link: JoinLink; at: number }): JoinLink => {
  const age = Date.now() - rec.at;
  const progress: JoinLink['progress'] =
    age > 11000
      ? 'ready'
      : age > 9000
        ? 'runners_ready'
        : age > 6000
          ? 'connected'
          : 'waiting';
  const state: JoinLink['state'] =
    age > 11000
      ? 'joined'
      : age > 6000
        ? 'installing'
        : age > 3500
          ? 'opened'
          : 'waiting';
  return {
    ...rec.link,
    state,
    progress,
    ...(state === 'joined'
      ? { machine_id: linkMachine.get(rec.link.id) ?? JOINED_AS[rec.link.os] }
      : {}),
  };
};

// Get ready (LOOK391: each item has its own steps with the time they took, what is installed and from where, the last
// lines of the output, and a failure that names the step; `?setup=fail` makes the first install of Docker fail once)
interface SetupRec {
  id: string;
  name: string;
  os: OsName;
  installAt?: number;
  restartAt?: number;
  later?: boolean;
  skipped?: boolean;
  /** The first install fails once (`?setup=fail`); Try again then works. */
  failOnce?: boolean;
  /** D711: the answer of Review: Linux jobs in fresh containers; and whether Docker is installed at all. */
  containers: boolean;
  docker: boolean;
  /** LOOK417 (D801): the machine is a Proxmox container or VM; its setting is not set until Check again passes. */
  proxmox?: 'container' | 'vm';
  proxFail?: boolean;
}
const setups = new Map<string, SetupRec>();
const SETUP_ASKED = new URL(window.location.href).searchParams.get('setup');
const RESTART_MS = 6500;

interface StepDef {
  name: string;
  ms: number;
  /** The megabytes of a download step. */
  mb?: number;
  lines: string[];
}
interface ItemDef {
  id: string;
  name: string;
  from: string;
  version: string;
  /** The step after which the version is known. */
  knownAt: number;
  steps: StepDef[];
  /** LOOK417 (D801): the step this item fails at, with what to do; `when` says what makes it fail (the `?setup=fail` switch or a Proxmox setting that is not set yet). */
  fail?: { step: string; reason: string; when: 'switch' | 'proxmox'; setting?: boolean };
}
const DOCKER_LINUX: ItemDef = {
  id: 'docker',
  name: 'Docker engine',
  from: 'Docker Engine 27.x from download.docker.com',
  version: '27.1.1',
  knownAt: 2,
  fail: {
    step: 'Install the packages',
    reason:
      'The package manager is locked by another process (apt is running an update on this machine). Wait a minute and try again.',
    when: 'switch',
  },
  steps: [
    {
      name: "Add Docker's package source",
      ms: 900,
      lines: [
        '$ curl -fsSL https://download.docker.com/linux/ubuntu/gpg',
        'OK',
        'Hit:1 https://download.docker.com/linux/ubuntu jammy InRelease',
      ],
    },
    {
      name: 'Download',
      ms: 2600,
      mb: 118,
      lines: [
        'Get:2 https://download.docker.com/linux/ubuntu jammy/stable amd64 docker-ce 5:27.1.1 [26.4 MB]',
        'Get:3 .../containerd.io 1.7.19 [29.5 MB]',
        'Fetched 118 MB',
      ],
    },
    {
      name: 'Install the packages',
      ms: 1800,
      lines: [
        'Unpacking docker-ce (5:27.1.1) ...',
        'Setting up containerd.io (1.7.19) ...',
        'Setting up docker-ce (5:27.1.1) ...',
      ],
    },
    {
      name: 'Start the service',
      ms: 700,
      lines: [
        '$ systemctl enable --now docker',
        'Created symlink /etc/systemd/system/multi-user.target.wants/docker.service',
      ],
    },
    {
      name: 'Let the runner user use Docker',
      ms: 600,
      lines: ['$ usermod -aG docker crsp-runner'],
    },
    {
      name: 'Test: run a small container',
      ms: 1200,
      lines: [
        '$ docker run --rm hello-world',
        'Hello from Docker!',
        'This message shows that your installation appears to be working correctly.',
      ],
    },
  ],
};
// LOOK417 (D801): the one Proxmox setting each guest needs. The check fails until it is set; Check again then goes on.
const PROX_CONTAINER: ItemDef = {
  id: 'proxmox',
  name: 'Docker can run in this container',
  from: 'A Proxmox container needs Nesting and keyctl for Docker',
  version: '',
  knownAt: 99,
  fail: {
    step: 'Look at the container',
    reason:
      'Turn on Nesting and keyctl for this container in Proxmox (Options > Features), then press Check again.',
    when: 'proxmox',
    setting: true,
  },
  steps: [
    {
      name: 'Look at the container',
      ms: 1000,
      lines: ['$ systemd-detect-virt', 'lxc', '$ docker info', 'Nesting and keyctl: on'],
    },
  ],
};
const PROX_VM: ItemDef = {
  id: 'proxmox',
  name: 'Windows can run virtual machines here',
  from: 'A Proxmox VM needs the processor type host for WSL 2 and for Windows VM jobs',
  version: '',
  knownAt: 99,
  fail: {
    step: 'Look at the processor',
    reason:
      "Set the VM's processor type to host in Proxmox (Hardware > Processors), restart the VM, then press Check again.",
    when: 'proxmox',
    setting: true,
  },
  steps: [
    {
      name: 'Look at the processor',
      ms: 1000,
      lines: [
        '> systeminfo',
        'Hyper-V Requirements: Virtualization Enabled In Firmware: Yes',
      ],
    },
  ],
};
const WSL2: ItemDef = {
  id: 'wsl2',
  name: 'WSL 2',
  from: 'WSL 2 from Microsoft (a Windows feature and its Linux kernel update)',
  version: '2.4.8',
  knownAt: 1,
  steps: [
    {
      name: 'Turn on WSL',
      ms: 1000,
      lines: [
        '> dism /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux',
        'The operation completed successfully.',
      ],
    },
    {
      name: 'Install the Linux kernel update',
      ms: 1800,
      lines: [
        '> wsl --update',
        'Downloading: WSL 2.4.8',
        'Installing: WSL 2.4.8',
        'WSL 2.4.8 has been installed.',
      ],
    },
  ],
};
const DOCKER_WSL: ItemDef = {
  id: 'docker',
  name: 'Docker in WSL 2',
  from: 'Docker Engine 27.x from download.docker.com, inside WSL 2',
  version: '27.1.1',
  knownAt: 1,
  steps: [
    {
      name: 'Install Docker Engine in WSL 2',
      ms: 2200,
      lines: [
        '> wsl -d Ubuntu -- sh get-docker.sh',
        'Setting up docker-ce (5:27.1.1) ...',
        'Setting up containerd.io (1.7.19) ...',
      ],
    },
    {
      name: 'Test: run a small container',
      ms: 1200,
      lines: ['> wsl -d Ubuntu -- docker run --rm hello-world', 'Hello from Docker!'],
    },
  ],
};
const TART: ItemDef = {
  id: 'tart',
  name: 'Tart for macOS jobs',
  from: 'Tart from the Homebrew cask cirruslabs/cli',
  version: '2.20',
  knownAt: 0,
  steps: [],
};
const RUNNER_LINUX: ItemDef = {
  id: 'runner',
  name: 'Linux runner',
  from: 'The crsp runner for GitHub, from the controller',
  version: '2.321.0',
  knownAt: 0,
  steps: [
    {
      name: 'Register the Linux runner',
      ms: 1200,
      lines: [
        '$ crsp-agent runner register --persistent',
        'Runner registered with GitHub: ready',
      ],
    },
  ],
};
const defsOf = (r: SetupRec): ItemDef[] =>
  r.os === 'windows'
    ? r.docker
      ? [...(r.proxmox === 'vm' ? [PROX_VM] : []), WSL2, DOCKER_WSL]
      : []
    : r.os === 'macos'
      ? [TART]
      : [
          ...(r.proxmox === 'container' ? [PROX_CONTAINER] : []),
          ...(r.docker ? [DOCKER_LINUX] : []),
          ...(r.containers ? [] : [RUNNER_LINUX]),
        ];
const totalMs = (r: SetupRec): number =>
  defsOf(r).reduce((n, d) => n + d.steps.reduce((m, st) => m + st.ms, 0), 0);

type StepState = NonNullable<SetupItem['steps']>[number];
function itemNow(
  d: ItemDef,
  base: number,
  aged: number,
  failing: boolean,
): { item: SetupItem; lines: string[]; bytes?: { done: number; total: number } } {
  let at = base;
  const steps: StepState[] = [];
  const lines: string[] = [];
  let bytes: { done: number; total: number } | undefined;
  let failure: SetupItem['failure'];
  d.steps.forEach((st, i) => {
    const start = at;
    at += st.ms;
    if (failure) {
      steps.push({ name: st.name, state: 'waiting' });
      return;
    }
    // A failing step stays failed from the moment it fails, until Check again or Try again makes a new attempt.
    if (failing && d.fail && st.name === d.fail.step && aged >= start + st.ms * 0.4) {
      failure = {
        step: st.name,
        reason: d.fail.reason,
        ...(d.fail.setting ? { setting: true } : {}),
      };
      steps.push({
        name: st.name,
        state: 'failed',
        seconds: Math.max(1, Math.round(Math.min(aged - start, st.ms) / 1000)),
        detail: 'Failed',
      });
      lines.push(
        st.lines[0] ?? '',
        ...(d.fail.setting
          ? ['The setting is not set yet. Nothing was changed.']
          : [
              'E: Could not get lock /var/lib/dpkg/lock-frontend. It is held by process 2381 (apt)',
              'E: Unable to acquire the dpkg frontend lock, is another process using it?',
            ]),
      );
      return;
    }
    if (aged >= at) {
      steps.push({
        name: st.name,
        state: 'done',
        seconds: Math.max(1, Math.round(st.ms / 1000)),
      });
      lines.push(...st.lines);
      return;
    }
    if (aged >= start) {
      const frac = (aged - start) / st.ms;
      const shown = Math.max(1, Math.ceil(st.lines.length * frac));
      lines.push(...st.lines.slice(0, shown));
      const detail = st.mb ? `${Math.round(st.mb * frac)} of ${st.mb} MB` : undefined;
      if (st.mb)
        bytes = { done: Math.round(st.mb * frac * 1048576), total: st.mb * 1048576 };
      steps.push({
        name: st.name,
        state: 'running',
        seconds: Math.max(0, Math.round((aged - start) / 1000)),
        ...(detail ? { detail } : {}),
      });
      return;
    }
    steps.push({ name: st.name, state: 'waiting' });
    void i;
  });
  const done = steps.every((x) => x.state === 'done');
  const started = steps.some((x) => x.state !== 'waiting');
  const known = steps.slice(0, d.knownAt + 1).every((x) => x.state === 'done');
  const state: SetupItem['state'] = failure
    ? 'failed'
    : done
      ? 'ready'
      : started
        ? 'installing'
        : 'missing';
  return {
    item: {
      id: d.id,
      name: d.name,
      from: d.from,
      ...(known ? { version: d.version } : {}),
      steps,
      ...(failure ? { failure } : {}),
      state,
    },
    lines,
    ...(bytes ? { bytes } : {}),
  };
}

function setupNow(r: SetupRec): MachineSetup {
  const win = r.os === 'windows';
  const defs = defsOf(r);
  const base = { id: r.id, machine_name: r.name, ...(win ? { signed_in: 'Luis' } : {}) };
  const plain = (state: SetupItem['state']): SetupItem[] =>
    defs.map((d) => ({ id: d.id, name: d.name, from: d.from, state }));
  if (r.os === 'macos') return { ...base, phase: 'ready', items: plain('ready') };
  if (defs.length === 0) return { ...base, phase: 'ready', items: [] };
  if (r.skipped) return { ...base, phase: 'skipped', items: plain('missing') };
  if (r.installAt === undefined)
    return { ...base, phase: 'asking', items: plain('missing') };
  const aged = Date.now() - r.installAt;
  const total = totalMs(r);
  let offset = 0;
  let blocked = false;
  const parts = defs.map((d) => {
    const failing = d.fail
      ? d.fail.when === 'proxmox'
        ? Boolean(r.proxFail)
        : Boolean(r.failOnce) && d.id === 'docker'
      : false;
    // Items after a failed one wait: nothing goes on until it is fixed.
    const part = itemNow(d, offset, blocked ? -1 : aged, failing);
    if (part.item.state === 'failed') blocked = true;
    offset += d.steps.reduce((m, st) => m + st.ms, 0);
    return part;
  });
  const items = parts.map((x) => x.item);
  const lines = parts.flatMap((x) => x.lines);
  const bytes = parts.find((x) => x.bytes)?.bytes;
  if (items.some((i) => i.state === 'failed')) {
    return {
      ...base,
      phase: 'failed',
      items,
      elapsed_s: Math.round(aged / 1000),
      output: lines.slice(-12),
    };
  }
  if (aged < total) {
    return {
      ...base,
      phase: 'installing',
      items,
      elapsed_s: Math.round(aged / 1000),
      output: lines.slice(-12),
      ...(bytes ? { bytes } : {}),
    };
  }
  const withText = items.map((i) => ({
    ...i,
    state: win ? ('needs_restart' as const) : i.state,
  }));
  if (!win) return { ...base, phase: 'ready', items, output: lines.slice(-12) };
  if (r.restartAt !== undefined) {
    return Date.now() - r.restartAt < RESTART_MS
      ? { ...base, phase: 'restarting', items: withText }
      : {
          ...base,
          phase: 'ready',
          items: items.map((i) => ({ ...i, state: 'ready' as const })),
        };
  }
  return {
    ...base,
    phase: r.later ? 'later' : 'needs_restart',
    items: withText,
    output: lines.slice(-12),
  };
}

// Check
interface CheckRec {
  id: string;
  name: string;
  at: number;
  attempt: number;
}
const checks = new Map<string, CheckRec>();
const SELF = [1200, 2800, 4500];
const REAL_END = 10000;
const FAIL_AT = 8500;
function checkNow(r: CheckRec): MachineCheck {
  const age = Date.now() - r.at;
  const fails = failFirst() && r.attempt === 1;
  const names = [
    'The agent is connected',
    'A runner is registered with GitHub',
    'A tiny job ran on the machine',
  ];
  const rows: CheckRow[] = names.map((name, i) => ({
    name,
    status:
      age >= (SELF[i] ?? 0) ? 'done' : age >= (SELF[i - 1] ?? 0) ? 'active' : 'later',
  }));
  const real = 'A real GitHub job ran on the machine';
  let state: MachineCheck['state'] = 'running';
  let problem: string | undefined;
  if (age >= REAL_END && !fails) {
    state = 'passed';
    rows.push({
      name: real,
      status: 'done',
      detail: `${CHECK_JOB.workflow} passed in ${CHECK_JOB.repo}`,
    });
  } else if (age >= FAIL_AT && fails) {
    state = 'failed';
    problem = `GitHub did not hand the job to ${r.name} within 60 seconds. Check that its runner shows as online in GitHub, then check again.`;
    rows.push({ name: real, status: 'failed', detail: 'The job never started' });
  } else if (age >= SELF[2]!) {
    rows.push({
      name: real,
      status: 'active',
      detail:
        age >= 6500
          ? `Running ${CHECK_JOB.workflow} on ${r.name}`
          : `Waiting for GitHub to hand the job to ${r.name}`,
    });
  } else rows.push({ name: real, status: 'later' });
  return { id: r.id, state, rows, job: CHECK_JOB, ...(problem ? { problem } : {}) };
}

// LOOK423 (R3-1, D807): what each added machine is in, by its fleet id. The state of a machine (joining, needs_you, ready) is computed from
// these records on every read (machineState.ts), so it moves on while no page polls, and Turn on reads it to create runners on Ready machines.
interface MachineRec {
  name: string;
  os: OsName;
  /** How it joined: a link, an SSH sign-in, or the controller's own PC. */
  via: 'link' | 'ssh' | 'this-pc';
  setupId?: string;
  checkId?: string;
}
const machineRecs = new Map<string, MachineRec>();
const recOf = (name: string): MachineRec | undefined => machineRecs.get(addedIdOf(name));
const noteMachine = (name: string, os: OsName, via: MachineRec['via']): void => {
  const id = addedIdOf(name);
  if (!machineRecs.has(id)) machineRecs.set(id, { name, os, via });
};
function stateOfRec(id: string, r: MachineRec): AddedMachineState {
  const base = { id, name: r.name };
  if (r.via === 'this-pc')
    return { ...base, state: thisPcState().in_pool ? 'ready' : 'joining' };
  if (r.checkId) {
    const c = checks.get(r.checkId);
    const now = c ? checkNow(c) : undefined;
    if (now?.state === 'passed') return { ...base, state: 'ready' };
    if (now?.state === 'failed')
      return { ...base, state: 'needs_you', needs: 'check_again' };
    return { ...base, state: 'joining' };
  }
  const su = r.setupId ? setups.get(r.setupId) : undefined;
  if (su) {
    const now = setupNow(su);
    if (now.phase === 'failed')
      return {
        ...base,
        state: 'needs_you',
        needs: now.items.some((i) => i.failure?.setting)
          ? 'proxmox_setting'
          : 'try_again',
      };
    if (now.phase === 'needs_restart' || now.phase === 'later' || now.phase === 'skipped')
      return { ...base, state: 'needs_you', needs: 'restart_now' };
  }
  return { ...base, state: 'joining' };
}
registerMachineStates(() => {
  // The controller's own PC is in the fleet from the first run (or the press of Add this PC) and is no join of this tab's wizard.
  if (MACHINES.some((m) => m.id === addedIdOf(THIS_PC.name)))
    noteMachine(THIS_PC.name, THIS_PC.os, 'this-pc');
  return [...machineRecs.entries()].map(([id, r]) => stateOfRec(id, r));
});

// LOOK417 (F2, F3, D802): This PC is the controller's own PC, a Windows 11 mini-PC with its own name and size. It joins a few
// seconds after the press (or at once when the first run joined it), and Done shows these facts, not another machine's.
let thisPcAt = 0;
const thisPcId = addedIdOf(THIS_PC.name);
const thisPcState = () => {
  const exists = MACHINES.some((m) => m.id === thisPcId);
  const inPool = exists && (thisPcAt === 0 || Date.now() - thisPcAt > 3500);
  return {
    in_pool: inPool,
    can_add: !exists,
    adding: exists && !inPool,
    ...(inPool ? { machine_id: thisPcId } : {}),
  };
};

export function installJoin(mock: Mock): void {
  let n = 0;
  mock
    // LOOK423 (R3-1, D807): the state of every machine of the pool for the first run's Add machines table: the machines this tab added
    // (joining, needs_you or ready) and the rest of the fleet, which is ready. Not in the contract yet (the machines API gets a `state`).
    .on('GET', '/api/v1/machine-joins', () => {
      const added = addedMachineStates();
      const fleet = (
        MACHINES as unknown as { id: string; name: string; os: OsName }[]
      ).map((m) => {
        const a = added.find((x) => x.id === m.id);
        return {
          id: m.id,
          name: m.name,
          os: m.os,
          state: a?.state ?? 'ready',
          ...(a?.needs ? { needs: a.needs } : {}),
        };
      });
      return { items: fleet };
    })
    .on('GET', '/api/v1/this-pc', () => thisPcState())
    .on('POST', '/api/v1/this-pc', () => {
      if (!MACHINES.some((m) => m.id === thisPcId)) {
        thisPcAt = Date.now();
        addThisPcDemo();
      }
      return thisPcState();
    })
    .on('GET', '/api/v1/join-plan', (c: { query: URLSearchParams }) =>
      plan((c.query.get('os') as OsName) ?? 'linux', c.query.get('arch') ?? 'amd64'),
    )
    .on(
      'POST',
      '/api/v1/join-codes/ssh',
      (c: {
        body?: {
          host?: string;
          password?: string;
          user?: string;
          identity?: string;
          host_fingerprint?: string;
        };
      }) => {
        const b = c.body ?? {};
        const key = hostPrintOf(b.host ?? '');
        // LOOK391: the controller compares the key itself before it sends anything. ?hostkey=changed shows another key.
        const shown = hostKeyChanged() ? `${key}-changed` : key;
        if (b.host_fingerprint && b.host_fingerprint !== shown)
          return failure(
            409,
            'host_key_changed',
            'The host key is not the one that was found.',
            [{ kind: 'ssh_print', id: b.host ?? '', text: shown }],
          );
        // LOOK507: the machine type is read at sign-in, before anything is installed. The three containers of the demo network stop here.
        if (
          [
            '192.168.1.151',
            '192.168.1.152',
            '192.168.1.153',
            '192.168.1.60',
            '192.168.1.62',
          ].includes(b.host ?? '')
        )
          return failure(
            422,
            'machine_is_container',
            `${b.host} is a container, not a machine. crsp needs a full machine or VM. Nothing was installed. Go back to Find: it is now on Found but not valid.`,
          );
        // LOOK421 (N12): lxc-debian's SSH refuses root with a password; a key file works.
        if (b.host === '192.168.1.62' && b.user === 'root' && b.password)
          return failure(
            403,
            'root_password_refused',
            'Root sign-in with a password is off in this container.',
          );
        if (b.password === 'wrong')
          return failure(
            401,
            'sign_in_failed',
            'The user or password was not accepted by the machine.',
          );
        // LOOK391: the machine that joins is the one the scan found, with its own name, system and size.
        const f = foundAt(b.host ?? '');
        if (f) noteMachine(f.name, f.os, 'ssh');
        return newJoin(
          15,
          f
            ? addMachineDemo(f.name, f.os, f.arch === 'arm64' ? 'arm64' : 'amd64')
            : undefined,
        );
      },
    )
    .on('POST', '/api/v1/join-links', (c: { body?: { name?: string; os?: OsName } }) => {
      const os = c.body?.os ?? 'windows';
      const code = codeNext();
      const link: JoinLink = {
        id: `jl-${++n}`,
        code,
        url: `https://${CONTROLLER.address}/add/${code}`,
        name: c.body?.name ?? 'New machine',
        os,
        expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
        fingerprint: CONTROLLER.fingerprint,
        state: 'waiting',
        progress: 'waiting',
      };
      links.set(link.id, { link, at: Date.now() });
      if (c.body?.name) {
        linkMachine.set(link.id, addMachineDemo(c.body.name, os));
        noteMachine(c.body.name, os, 'link');
      }
      return link;
    })
    .on('GET', '/api/v1/join-links/:id', (_c: unknown, p: Record<string, string>) => {
      const rec = links.get(p.id ?? '');
      return rec ? linkNow(rec) : failure(404, 'not_found', 'No such link');
    })
    .on('GET', '/api/v1/join-pages/:code', (_c: unknown, p: Record<string, string>) => {
      const rec = [...links.values()].find((x) => x.link.code === p.code);
      // The demo knows 7KQ-2MD (the first link of a visit, OFFICE-PC) even before one is made, so the page can be opened by hand.
      if (!rec && p.code !== '7KQ-2MD') return failure(404, 'not_found', 'No such link');
      const expired = rec ? Date.parse(rec.link.expires_at) < Date.now() : false;
      const page: JoinPage = {
        name: rec?.link.name ?? 'OFFICE-PC',
        controller: CONTROLLER.name,
        fingerprint: CONTROLLER.fingerprint,
        expired,
        installers: [
          {
            os: 'windows',
            arch: 'x64',
            system: 'Windows, Intel or AMD',
            file: 'crsp-agent-windows-x64.exe',
            size: '41 MB',
          },
          {
            os: 'windows',
            arch: 'arm64',
            system: 'Windows, ARM',
            file: 'crsp-agent-windows-arm64.exe',
            size: '39 MB',
          },
          {
            os: 'macos',
            arch: 'arm64',
            system: 'macOS, Apple silicon',
            file: 'crsp-agent-macos-arm64.pkg',
            size: '37 MB',
          },
          {
            os: 'linux',
            arch: 'x64',
            system: 'Linux, Intel or AMD',
            file: 'crsp-agent-linux-x64.sh',
            size: '36 MB',
          },
          {
            os: 'linux',
            arch: 'arm64',
            system: 'Linux, ARM',
            file: 'crsp-agent-linux-arm64.sh',
            size: '35 MB',
          },
        ],
      };
      return page;
    })
    .on(
      'POST',
      '/api/v1/machine-setups',
      (c: {
        body?: {
          name?: string;
          os?: OsName;
          containers?: boolean;
          install_docker?: boolean;
          proxmox?: 'container' | 'vm';
        };
      }) => {
        const rec: SetupRec = {
          id: `ms-${++n}`,
          name: c.body?.name ?? 'New machine',
          os: c.body?.os ?? 'linux',
          containers: c.body?.containers ?? true,
          docker: c.body?.install_docker ?? true,
          ...(SETUP_ASKED === 'fail' ? { failOnce: true } : {}),
          // LOOK425 (R4-6, D810): a guest can only be picked from its scan row, which shows its Proxmox line, so the persona has set the option
          // before this check and it passes the first time. `?check=fail` keeps the failing path: Check again passes it.
          ...(c.body?.proxmox ? { proxmox: c.body.proxmox, proxFail: failFirst() } : {}),
        };
        setups.set(rec.id, rec);
        noteMachine(rec.name, rec.os, 'link');
        const mr = recOf(rec.name);
        if (mr) mr.setupId = rec.id;
        if (defsOf(rec).length === 0)
          setupAdded(rec.name, rec.os, { containers: rec.containers, docker: false });
        return setupNow(rec);
      },
    )
    .on('GET', '/api/v1/machine-setups/:id', (_c: unknown, p: Record<string, string>) => {
      const rec = setups.get(p.id ?? '');
      return rec ? setupNow(rec) : failure(404, 'not_found', 'No such setup');
    })
    .on(
      'POST',
      '/api/v1/machine-setups/:id/:act',
      (_c: unknown, p: Record<string, string>) => {
        const rec = setups.get(p.id ?? '');
        if (!rec) return failure(404, 'not_found', 'No such setup');
        if (p.act === 'install') rec.installAt = Date.now();
        else if (p.act === 'retry') {
          rec.failOnce = false;
          rec.proxFail = false;
          rec.installAt = Date.now();
        } else if (p.act === 'restart') rec.restartAt = Date.now();
        else if (p.act === 'later') rec.later = true;
        else if (p.act === 'skip') rec.skipped = true;
        if (p.act === 'install' || p.act === 'retry')
          setupAdded(rec.name, rec.os, {
            containers: rec.containers,
            docker: rec.docker,
          });
        return setupNow(rec);
      },
    )
    .on('POST', '/api/v1/machine-checks', (c: { body?: { name?: string } }) => {
      const rec: CheckRec = {
        id: `mc-${++n}`,
        name: c.body?.name ?? 'New machine',
        at: Date.now(),
        attempt: 1,
      };
      checks.set(rec.id, rec);
      const mr = recOf(rec.name);
      if (mr) mr.checkId = rec.id;
      return checkNow(rec);
    })
    .on('GET', '/api/v1/machine-checks/:id', (_c: unknown, p: Record<string, string>) => {
      const rec = checks.get(p.id ?? '');
      return rec ? checkNow(rec) : failure(404, 'not_found', 'No such check');
    })
    .on(
      'POST',
      '/api/v1/machine-checks/:id/retry',
      (_c: unknown, p: Record<string, string>) => {
        const rec = checks.get(p.id ?? '');
        if (!rec) return failure(404, 'not_found', 'No such check');
        rec.at = Date.now();
        rec.attempt += 1;
        return checkNow(rec);
      },
    );
}
