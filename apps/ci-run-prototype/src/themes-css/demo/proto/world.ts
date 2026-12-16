// LOOK388: the prototype has ONE demo world, the full pool of `fleet.ts` (five machines, their runners, the repositories of
// `data.ts`). LOOK368 had a second, small pool behind `?world=res23`, kept in the tab; it showed two machines on the
// Machines list while the machine pages and other pages knew five, so it is gone. What stays here is what the Review's
// Apply keeps for this tab (persistent runners added, repositories turned on, the settings written).
import { MACHINES } from '../../../fleet';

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

/** Only persistent runners (on the machine itself or in a VM) are runner objects: a Linux job in a fresh container is none (D651). */
export function runnerInWorld(machineId: string, slot: number): boolean {
  return (
    MACHINES.find((m) => m.id === machineId)?.runners.find((r) => r.slot === slot)?.backend !==
    'container'
  );
}

/** LOOK408 (D747): the pool switch "Public repositories", kept for this tab. On until the person turns it off on the Pool tab. */
const PUBLIC = 'crsp-proto-public-repos';
export function publicOn(): boolean {
  try {
    return window.sessionStorage.getItem(PUBLIC) !== 'off';
  } catch {
    return true;
  }
}
export function setPublicOn(on: boolean): void {
  try {
    if (on) window.sessionStorage.removeItem(PUBLIC);
    else window.sessionStorage.setItem(PUBLIC, 'off');
  } catch {
    // A tab without storage keeps nothing; the switch then reads On.
  }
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

/** LOOK397: the policy, extra packages and image profile a repository page saved, per repository, kept for this tab. */
const POLICY = 'crsp-proto-policy';
type Saved = Record<string, Record<string, unknown>>;
export function savedPolicy(id: number): Record<string, unknown> {
  try {
    return (JSON.parse(window.sessionStorage.getItem(POLICY) ?? '{}') as Saved)[String(id)] ?? {};
  } catch {
    return {};
  }
}
export function savePolicy(id: number, patch: Record<string, unknown>): void {
  try {
    const all = JSON.parse(window.sessionStorage.getItem(POLICY) ?? '{}') as Saved;
    all[String(id)] = { ...(all[String(id)] ?? {}), ...patch };
    window.sessionStorage.setItem(POLICY, JSON.stringify(all));
  } catch {
    // A tab without storage keeps nothing; the page reads the sample values.
  }
}
