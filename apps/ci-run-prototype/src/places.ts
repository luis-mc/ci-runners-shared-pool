// LOOK155: Setup has three tabs (Repositories, Pool, Shared services); every address lives under its tab.
// LOOK153: where a Doctor problem lives. Every problem belongs to one element of Setup: a repository, a machine, a
// runner (it lives on a machine) or a pool setting. The element's page shows the problem with the same title, fix text
// and Fix button as Doctor; Doctor says "Where" and opens the element at the problem (`#problem-<id>`).
// Demo data only.
import { MACHINES, repoShort, runnerShort, type MachineDef } from './data';

export type Place =
  | { kind: 'repo'; repo: string; via?: string }
  | { kind: 'machine'; id: string }
  | { kind: 'runner'; machine: string; runner: string }
  | { kind: 'pool'; page: 'github' };

export const REPOSITORIES_PATH = '/pool/repositories';
export const POOL_PATH = '/pool/configuration';
// LOOK217 (D306): shared services live under Setup only; the old /settings/shared/* addresses redirect (main.tsx).
export const SHARED_PATH = '/pool/shared';
export const OLD_SHARED_PATH = '/settings/shared';
export const MACHINES_SETUP_PATH = `${POOL_PATH}/machines`;
export const SIZES_PATH = `${POOL_PATH}/sizes`;
export const CLOUD_PATH = `${SHARED_PATH}/cloud`;
export const REGISTRY_PATH = `${SHARED_PATH}/registry`;
export const IMAGES_PATH = `${SHARED_PATH}/images`;
/** Add a machine, opened on its installer files (the live console's Settings > Agent installers). */
export const INSTALLERS_PATH = `${MACHINES_SETUP_PATH}/add?way=installer`;
export const repositoryPath = (repo: string) => `${REPOSITORIES_PATH}/${repo}`;
export const machineSetup = (id: string) => `${MACHINES_SETUP_PATH}/${id}`;
// LOOK228 (D378): one runner page, under Pool > Runners; the old Setup address redirects there.
export const runnerPath = (machine: string, runner: string) =>
  `/pool/runners/${machine}/${runner}`;
export const GITHUB_PATH = `${SHARED_PATH}/github`;

const machineName = (id: string) => MACHINES.find((m) => m.id === id)?.name ?? id;

/** The page of an element, ending at the problem. */
export function placePath(pl: Place, problemId?: string): string {
  const hash = problemId ? `#problem-${problemId}` : '';
  switch (pl.kind) {
    case 'repo':
      return `${repositoryPath(pl.repo)}${hash}`;
    case 'machine':
      return `${machineSetup(pl.id)}${hash}`;
    case 'runner':
      return `${runnerPath(pl.machine, pl.runner)}${hash}`;
    case 'pool':
      return `${GITHUB_PATH}${hash}`;
  }
}

/** The kind and name of the element, as Doctor's Where column says it. */
export function placeName(pl: Place): string {
  switch (pl.kind) {
    case 'repo':
      return `Repository ${repoShort(pl.repo)}`;
    case 'machine':
      return `Machine ${machineName(pl.id)}`;
    case 'runner':
      return `Runner ${pl.runner} (${machineName(pl.machine)})`;
    case 'pool':
      return 'Shared services: GitHub App';
  }
}

/** The runner of a machine by its short name (`docker-4`). */
export function runnerOfMachine(m: MachineDef, short: string) {
  return m.runners.find((r) => runnerShort(r.name, m.id) === short);
}

/** The element a problem belongs to, by the problem's id. A problem may also show on a repository it hurts. */
export function placesOf(id: string): Place[] {
  const machine = /^(?:m|drain)-(.+)$/.exec(id);
  if (machine?.[1]) return [{ kind: 'machine', id: machine[1] }];
  switch (id) {
    case 'docker':
      return [{ kind: 'machine', id: 'gameroompc' }];
    case 'disk':
      return [{ kind: 'machine', id: 'linuxsrv' }];
    case 'cpucap':
      return [{ kind: 'machine', id: 'winbuild' }];
    case 'mac-queue':
      return [{ kind: 'machine', id: 'macmini' }];
    case 'leftovers':
      return [
        { kind: 'machine', id: 'gameroompc' },
        { kind: 'machine', id: 'winbuild' },
        { kind: 'machine', id: 'linuxsrv' },
      ];
    case 'service':
      return [{ kind: 'runner', machine: 'winbuild', runner: 'native-1' }];
    case 'crsp-only':
      return [{ kind: 'runner', machine: 'linuxsrv', runner: 'docker-4' }];
    case 'rt-reg':
      return [{ kind: 'runner', machine: 'gameroompc', runner: 'pool-6' }];
    case 'rt-rec':
      return [{ kind: 'runner', machine: 'macmini', runner: 'tart-2' }];
    case 'rt-lab':
      return [{ kind: 'runner', machine: 'rpi5', runner: 'host-2' }];
    case 'perm-padevia':
      return [{ kind: 'repo', repo: 'luis-mc/padevia' }];
    // On GitHub only, or the whole pool: no machine owns them.
    case 'gh-only':
    case 'rt-gh':
    case 'webhook':
      return [{ kind: 'pool', page: 'github' }];
    default:
      return [];
  }
}

export const samePlace = (a: Place, b: Place): boolean => {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'repo':
      return b.kind === 'repo' && a.repo === b.repo;
    case 'machine':
      return b.kind === 'machine' && a.id === b.id;
    case 'runner':
      return b.kind === 'runner' && a.machine === b.machine && a.runner === b.runner;
    case 'pool':
      return b.kind === 'pool';
  }
};
