// LOOK388: the prototype has ONE demo world, the full pool of `fleet.ts` (five machines, their runners, the repositories of
// `data.ts`). LOOK368 had a second, small pool behind `?world=res23`, kept in the tab; it showed two machines on the
// Machines list while the machine pages and other pages knew five, so it is gone. What stays here is what the Review's
// Apply keeps for this tab (persistent runners added, repositories turned on, the settings written).
import { MACHINES, type MachineDef } from '../../../fleet';
import { THIS_PC, addThisPcDemo } from './added';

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
/** Any repository was turned on in this tab. */
export function anyTurnedOn(): boolean {
  try {
    return (JSON.parse(window.sessionStorage.getItem(ON) ?? '[]') as number[]).length > 0;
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

/**
 * LOOK416 (F1, D802): the First run moment. A fresh install has no GitHub App, no machine in the pool and every repository off.
 * The store is kept in this tab (sessionStorage); `?preset=firstrun` starts it once, a reload goes on where it was, and the Review's
 * moment select starts it again (`restartFirstRun`). LOOK420 (N4, D806): the First run moment is its own world. The fleet array holds
 * no machine of the demo; the controller's PC joins when GitHub is connected and the first consent is on, and the machines the person
 * adds join it. The repositories are the persona's five (personaRepos.ts). The run ends on this world, never on the full demo pool;
 * the full demo pool is every other moment.
 */
const FIRST = 'crsp-proto-firstrun';
export interface FirstRunState {
  /** The App is made (the demo does it when the form goes to GitHub). */
  github: boolean;
  /** Consent 1 (D802): this PC joins the pool at first run. On by default. */
  usePc: boolean;
  /** Consent 2 (F5): crsp looks for other computers on the network. On by default. */
  scan: boolean;
  /** LOOK446 (D814): the person said "I only use this PC" on the checklist: Add machines is done with This PC alone. */
  onlyPc: boolean;
  /** The first repository is on: the run is over, and its own world stays. */
  done: boolean;
}
const FRESH: FirstRunState = { github: false, usePc: true, scan: true, onlyPc: false, done: false };

export function firstRun(): FirstRunState | undefined {
  try {
    let raw = window.sessionStorage.getItem(FIRST);
    // `?preset=firstrun` starts a fresh install once in this tab; a reload goes on where it was.
    if (!raw && new URL(window.location.href).searchParams.get('preset') === 'firstrun') {
      restartFirstRun();
      raw = window.sessionStorage.getItem(FIRST);
    }
    return raw ? ({ ...FRESH, ...(JSON.parse(raw) as Partial<FirstRunState>) }) : undefined;
  } catch {
    return undefined;
  }
}
/** True in the First run moment's own world, while it runs and after it (D806): only This PC, the machines added, the persona's repositories. */
export const firstRunWorld = (): boolean => firstRun() !== undefined;
/** True while a fresh install is being set up. */
export const firstRunOn = (): boolean => firstRun() !== undefined && firstRun()?.done !== true;
export function setFirstRun(patch: Partial<FirstRunState>): FirstRunState | undefined {
  const now = firstRun();
  if (!now) return undefined;
  const next = { ...now, ...patch };
  try {
    window.sessionStorage.setItem(FIRST, JSON.stringify(next));
  } catch {
    // A tab without storage keeps nothing.
  }
  return next;
}
/** Leaves the First run world for good in this tab: another moment is the full demo pool again (#419). */
export function leaveFirstRun(): void {
  try {
    for (const k of Object.keys(window.sessionStorage))
      if (k.startsWith('crsp-proto-')) window.sessionStorage.removeItem(k);
  } catch {
    // A tab without storage keeps nothing.
  }
}
/** Clears everything this tab kept of the demo world, then starts a fresh install. */
export function restartFirstRun(): void {
  try {
    for (const k of Object.keys(window.sessionStorage))
      if (k.startsWith('crsp-proto-')) window.sessionStorage.removeItem(k);
    window.sessionStorage.setItem(FIRST, JSON.stringify(FRESH));
    window.sessionStorage.setItem('crsp-proto-scan', 'on');
  } catch {
    // A tab without storage keeps nothing.
  }
}

const fleet = (): MachineDef[] => MACHINES as MachineDef[];

/** The controller's own PC is in the pool: the same call as Add a machine's "this PC" row (LOOK417, D802). */
export function thisPcJoin(): void {
  if (fleet().some((m) => m.name === THIS_PC.name)) return;
  addThisPcDemo();
}
/** The first repository is on: the run is over. Its world stays as it is (D806): no machine of the demo pool comes back. */
export function endFirstRun(): void {
  setFirstRun({ done: true });
}

/** Called once the whole demo is loaded (the modules read the full fleet while they load): the First run world holds no machine of the demo pool. */
export function applyFirstRunFleet(): void {
  try {
    if (firstRun()) {
      fleet().length = 0;
      if (firstRun()?.github && firstRun()?.usePc) thisPcJoin();
    }
  } catch {
    // Without storage the demo stays the full pool.
  }
}
