// LOOK368: the small pool of the runner model review (RES23 D87 to D96). Review switch `?world=res23` turns it on for
// this tab (kept in sessionStorage, so the app's own links keep it); `?world=all` goes back to the full demo pool.
// In it: one Linux machine with Docker (Linux server), one Windows machine (Windows build box), no Mac, one private
// repository (luis-mc/padevia) and one public one (luis-mc/lan-link), both with the pool off so Turn on can be shown.
import { MACHINES } from '../../../fleet';

const KEY = 'crsp-proto-world';

export function res23(): boolean {
  const asked = new URL(window.location.href).searchParams.get('world');
  try {
    if (asked === 'res23') window.sessionStorage.setItem(KEY, 'res23');
    else if (asked === 'all') window.sessionStorage.removeItem(KEY);
    return window.sessionStorage.getItem(KEY) === 'res23';
  } catch {
    return asked === 'res23';
  }
}

export const WORLD_MACHINES: readonly string[] = ['linuxsrv', 'winbuild'];
export const WORLD_REPOS: Readonly<Record<string, 'public' | 'private'>> = {
  'luis-mc/padevia': 'private',
  'luis-mc/lan-link': 'public',
};

export const machineInWorld = (id: string): boolean =>
  !res23() || WORLD_MACHINES.includes(id);
export const repoInWorld = (full: string): boolean => !res23() || full in WORLD_REPOS;

/** A kept Windows runner added by the Review's Apply (D90), kept for this tab. */
const ADDED = 'crsp-proto-kept-added';
export function keptAdded(): string[] {
  try {
    return JSON.parse(window.sessionStorage.getItem(ADDED) ?? '[]') as string[];
  } catch {
    return [];
  }
}
export function addKept(machineId: string): void {
  const now = keptAdded();
  if (now.includes(machineId)) return;
  try {
    window.sessionStorage.setItem(ADDED, JSON.stringify([...now, machineId]));
  } catch {
    // A tab without storage keeps nothing; the review still reads.
  }
}

/**
 * In the small pool Linux server has no runner objects (D89) and Windows build box only what Apply added. LOOK372 (D651):
 * the full demo pool has the runner model too: a Linux job in a fresh container is no runner object, so only the kept
 * runners (on the machine itself or in a VM) are listed.
 */
export function runnerInWorld(machineId: string, slot: number): boolean {
  if (!res23())
    return (
      MACHINES.find((m) => m.id === machineId)?.runners.find((r) => r.slot === slot)?.backend !==
      'container'
    );
  if (machineId === 'winbuild') return keptAdded().includes('winbuild') && slot === 1;
  return false;
}

/** Repositories whose pool the Review's Apply turned on, kept for this tab. */
const ON = 'crsp-proto-pool-on';
export function turnedOn(id: number): boolean {
  try {
    return (JSON.parse(window.sessionStorage.getItem(ON) ?? '[]') as number[]).includes(id);
  } catch {
    return false;
  }
}
export function turnOn(id: number): void {
  try {
    const now = JSON.parse(window.sessionStorage.getItem(ON) ?? '[]') as number[];
    if (!now.includes(id)) window.sessionStorage.setItem(ON, JSON.stringify([...now, id]));
  } catch {
    // A tab without storage keeps nothing.
  }
}

/** LOOK370: the CRSP_RUNS_ON_* settings the Review's Apply wrote, per repository, kept for this tab. */
const VARS = 'crsp-proto-vars';
type SavedVars = Record<string, { name: string; value: string }[]>;
export function savedVars(id: number): { name: string; value: string }[] {
  try {
    return (JSON.parse(window.sessionStorage.getItem(VARS) ?? '{}') as SavedVars)[String(id)] ?? [];
  } catch {
    return [];
  }
}
export function saveVar(id: number, name: string, value: string): void {
  try {
    const all = JSON.parse(window.sessionStorage.getItem(VARS) ?? '{}') as SavedVars;
    const list = (all[String(id)] ?? []).filter((v) => v.name !== name);
    all[String(id)] = [...list, { name, value }];
    window.sessionStorage.setItem(VARS, JSON.stringify(all));
  } catch {
    // A tab without storage keeps nothing.
  }
}
