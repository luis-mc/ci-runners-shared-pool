// LOOK509: the GitHub runner registrations of the one demo world, beside the pool slots. A pool slot is a runner crsp made and runs; a
// registration is the entry GitHub lists for a runner on a repository (or the whole organisation). Ten of them, on five repositories:
// most belong to a pool slot, three belong to a slot that is gone (one fix: Remove registration), two were made by hand on GitHub.
// Four repositories need the person because of them (Repositories > Needs you). Mock data only.
import type { Mock } from '../fixtures';
import { runnerApiName, machineOf } from './build';
import { isPaused } from './runnerState';

export type RegState = 'online' | 'busy' | 'offline' | 'paused';

export interface Registration {
  id: string;
  name: string;
  /** Full name of the repository; absent for a whole-organisation registration. */
  repository?: string;
  machine_id: string;
  machine_name: string;
  os: 'windows' | 'macos' | 'linux';
  state: RegState;
  labels: string[];
  last_job: string;
  /** The api id of the pool slot this registration belongs to, when crsp made it and the slot still exists. */
  slot_id?: string;
  /** True when crsp made the registration (its slot may be gone). */
  made_by_crsp: boolean;
  /** One line: why the state is not online. */
  why?: string;
  /** The one button that fixes it. */
  fix?: 'remove_registration';
}

interface Def {
  id: string;
  name: string;
  repo?: string;
  machine: string;
  /** The slot number on the machine; `gone` when crsp made it and the slot was removed; absent when made by hand. */
  slot?: number | 'gone';
  state?: RegState;
  labels: string[];
  last: string;
}

const O = 'luis-mc/';
const DEFS: readonly Def[] = [
  {
    id: 'reg-1',
    name: 'gameroompc-win-moobable-1',
    repo: `${O}moobable`,
    machine: 'gameroompc',
    slot: 7,
    labels: ['windows', 'x64'],
    last: 'moobable CI / build, 12 min ago',
  },
  {
    id: 'reg-2',
    name: 'gameroompc-win-moobable-2',
    repo: `${O}moobable`,
    machine: 'gameroompc',
    slot: 8,
    state: 'busy',
    labels: ['windows', 'x64'],
    last: 'moobable CI / test, running now',
  },
  {
    id: 'reg-3',
    name: 'macmini-host-moobable',
    repo: `${O}moobable`,
    machine: 'macmini',
    slot: 3,
    labels: ['macos', 'arm64', 'host'],
    last: 'moobable CI / ios, 1 h ago',
  },
  {
    id: 'reg-4',
    name: 'winbuild-org-signing',
    machine: 'winbuild',
    state: 'online',
    labels: ['windows', 'x64', 'signing'],
    last: 'dev-standards / sign, yesterday',
  },
  {
    id: 'reg-5',
    name: 'linuxsrv-old-pool',
    repo: `${O}ci-runners-shared-pool`,
    machine: 'linuxsrv',
    slot: 'gone',
    labels: ['linux', 'x64'],
    last: 'ci-runners-shared-pool CI / go, 9 days ago',
  },
  {
    id: 'reg-6',
    name: 'macmini-tart-comics',
    repo: `${O}comics-organizer`,
    machine: 'macmini',
    slot: 1,
    labels: ['macos', 'arm64', 'tart'],
    last: 'comics-organizer CI / mac, 40 min ago',
  },
  {
    id: 'reg-7',
    name: 'winbuild-comics-old',
    repo: `${O}comics-organizer`,
    machine: 'winbuild',
    slot: 'gone',
    labels: ['windows', 'x64'],
    last: 'comics-organizer CI / win, 6 days ago',
  },
  {
    id: 'reg-8',
    name: 'rpi5-host-home',
    repo: `${O}home-automation`,
    machine: 'rpi5',
    slot: 1,
    labels: ['linux', 'arm64', 'rpi'],
    last: 'home-automation CI / lint, 3 h ago',
  },
  {
    id: 'reg-9',
    name: 'rpi5-by-hand-home',
    repo: `${O}home-automation`,
    machine: 'rpi5',
    state: 'offline',
    labels: ['linux', 'arm64'],
    last: 'home-automation CI / deploy, 12 days ago',
  },
  {
    id: 'reg-10',
    name: 'studiopc-finance-old',
    repo: `${O}personal-finances-management`,
    machine: 'studiopc',
    slot: 'gone',
    labels: ['windows', 'x64'],
    last: 'personal-finances-management CI / test, 20 days ago',
  },
];

const removed = new Set<string>();

const nameOfMachine = (id: string): string => machineOf(id)?.name ?? id;

function build(d: Def): Registration {
  const m = machineOf(d.machine);
  const base = {
    id: d.id,
    name: d.name,
    ...(d.repo ? { repository: d.repo } : {}),
    machine_id: d.machine,
    machine_name: nameOfMachine(d.machine),
    os: m?.os ?? 'linux',
    labels: ['self-hosted', ...d.labels],
    last_job: d.last,
  };
  if (d.slot === undefined) {
    // Made by hand on GitHub: crsp does not own it, cannot start it, clean it or remove its record.
    return {
      ...base,
      state: d.state ?? 'online',
      made_by_crsp: false,
      ...((d.state ?? 'online') === 'offline'
        ? {
            why: 'Made by hand on GitHub. It has not reported for 12 days, and crsp cannot start or clean it.',
          }
        : {}),
    };
  }
  if (d.slot === 'gone') {
    return {
      ...base,
      state: 'offline',
      made_by_crsp: true,
      why: `Its pool slot on ${nameOfMachine(d.machine)} was removed, so nothing runs this registration.`,
      fix: 'remove_registration',
    };
  }
  const slot = m?.runners.find((r) => r.slot === d.slot);
  const slotName = slot ? runnerApiName(slot) : undefined;
  const state: RegState =
    slotName && isPaused(slotName) ? 'paused' : (d.state ?? 'online');
  return {
    ...base,
    state,
    made_by_crsp: true,
    ...(slotName ? { slot_id: slotName } : {}),
    ...(state === 'paused'
      ? { why: 'Its pool slot is paused. It takes no new job until you resume it.' }
      : {}),
  };
}

/** The registrations that are still listed (a removed one is gone from GitHub). */
export const registrationsNow = (): Registration[] =>
  DEFS.filter((d) => !removed.has(d.id)).map(build);

/** Repositories where a registration needs the person: the slot is gone, or it was made by hand and is offline. */
export function registrationProblemOf(full: string): string | undefined {
  const bad = registrationsNow().filter(
    (r) =>
      r.repository === full &&
      (r.fix !== undefined || (!r.made_by_crsp && r.state === 'offline')),
  );
  if (bad.length === 0) return undefined;
  return `${bad.length === 1 ? 'A runner registration' : `${bad.length} runner registrations`} for this repository need${bad.length === 1 ? 's' : ''} you. Open Runners and read the Why column.`;
}

export function installRegistrations(mock: Mock): void {
  mock
    .on('GET', '/api/v1/runner-registrations', () => ({ items: registrationsNow() }))
    .on(
      'POST',
      '/api/v1/runner-registrations/:id/remove',
      (_c: unknown, p: Record<string, string>) => {
        const id = decodeURIComponent(p.id ?? '');
        if (!DEFS.some((d) => d.id === id))
          return {
            status: 404,
            error: { code: 'not_found', message: 'No such registration' },
          };
        removed.add(id);
        return { id };
      },
    );
}
