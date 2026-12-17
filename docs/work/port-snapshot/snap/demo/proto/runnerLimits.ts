// LOOK394 (owner D718, D721): how many jobs of each system may run at once on a machine. The CI budget is one pool of CPUs and GB
// shared by all its jobs; these limits only cap how many jobs of one system run together. Nothing is reserved by them.
// Mock data only. The values the owner changes on a machine's Settings tab are kept here for the page.
import { MACHINES, type MachineDef } from '../../../fleet';

export type LimitSystem = 'windows' | 'macos' | 'linux';
const saved = new Map<string, Partial<Record<LimitSystem, number>>>();

/** A machine with one system runs that many jobs at once as it has slots; a Windows host shares them (a third for Windows). */
function defaultOf(m: MachineDef, os: LimitSystem): number {
  if (m.os !== 'windows') return m.slots;
  const win = Math.max(1, Math.floor(m.slots / 3));
  return os === 'windows' ? win : Math.max(1, m.slots - win);
}

export function limitOf(machineId: string, os: LimitSystem): number {
  const m = MACHINES.find((x) => x.id === machineId);
  if (!m) return 2;
  return saved.get(machineId)?.[os] ?? defaultOf(m, os);
}

export function setLimits(machineId: string, next: Partial<Record<LimitSystem, number>>): void {
  saved.set(machineId, { ...saved.get(machineId), ...next });
}
