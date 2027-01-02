// LOOK393 (owner D712 to D717): what the runner commands change in the one demo world. A persistent runner added from a machine
// page or from Add a machine joins the machine's runner list (so every page counts it), a pause or a size change is kept
// here, and a size change takes a few seconds: the runner drains (a running job finishes first), then is recycled at the new
// size. Mock data only; nothing is added to a real pool.
import { MACHINES, type RunnerDef } from '../../../fleet';

export type SizeName = 'small' | 'medium' | 'large';

const paused = new Set<string>();
const sizes = new Map<string, SizeName>();
const resizing = new Map<string, { to: SizeName; at: number }>();
/** How long a size change drains before the runner is back at its new size. */
const RESIZE_MS = 7000;

function settle(): void {
  const now = Date.now();
  for (const [name, r] of resizing) {
    if (now - r.at < RESIZE_MS) continue;
    sizes.set(name, r.to);
    resizing.delete(name);
  }
}

export const isPaused = (name: string): boolean => paused.has(name);
export function setPaused(name: string, on: boolean): void {
  if (on) paused.add(name);
  else paused.delete(name);
}
export function sizeOfRunner(name: string, fallback: SizeName): SizeName {
  settle();
  return sizes.get(name) ?? fallback;
}
/** LOOK461 (D821): the person approved this size for the runner (a runner made from the proposal starts at it, no drain). */
export function setRunnerSize(name: string, size: SizeName): void {
  resizing.delete(name);
  sizes.set(name, size);
}
/** The size a runner is being recycled at, while that is on its way. */
export function resizeOf(name: string): SizeName | undefined {
  settle();
  return resizing.get(name)?.to;
}
export function startResize(name: string, to: SizeName, current: SizeName): void {
  if (to === current) {
    resizing.delete(name);
    return;
  }
  resizing.set(name, { to, at: Date.now() });
}

let seq = 0;
/** LOOK463 (D823): a runner number is never used twice on a machine, so a runner made after others were removed takes the next number, not a free old one. */
const lastSlot = new Map<string, number>();
export function nextSlotOf(m: {
  id: string;
  runners: readonly { slot: number }[];
}): number {
  const next =
    Math.max(
      lastSlot.get(m.id) ?? 0,
      m.runners.reduce((n, r) => Math.max(n, r.slot), 0),
    ) + 1;
  lastSlot.set(m.id, next);
  return next;
}
/** The highest runner number each machine had before any runner was made or removed here: numbers go on from it. */
export function noteSlots(m: { id: string; runners: readonly { slot: number }[] }): void {
  lastSlot.set(
    m.id,
    Math.max(
      lastSlot.get(m.id) ?? 0,
      m.runners.reduce((n, r) => Math.max(n, r.slot), 0),
    ),
  );
}
const NOTE: Record<string, string> = {
  windows: 'Windows service; D:\\work wiped before each job',
  macos: 'Runs on the host as a launchd service; workspace wiped before each job',
  linux: 'systemd service; workspace wiped before each job',
};

/** Adds one persistent runner to a machine of the demo fleet and returns it. */
export function addRunnerDemo(
  machineId: string,
  size: SizeName,
  extraLabels: readonly string[] = [],
): RunnerDef | undefined {
  const m = MACHINES.find((x) => x.id === machineId);
  if (!m) return undefined;
  seq += 1;
  const slot = nextSlotOf(m);
  const kind = m.os === 'windows' ? 'native' : 'host';
  const base = [m.os, m.arch === 'arm64' ? 'arm64' : 'x64'];
  const labels = [
    ...base,
    ...extraLabels.filter((l) => l && l !== 'self-hosted' && !base.includes(l)),
  ];
  const r: RunnerDef = {
    name: `${m.id}-${kind}-${slot}-r${1298250000 + seq}`,
    machineId: m.id,
    slot,
    backend: m.os === 'windows' ? 'native' : 'host',
    labels,
    note: NOTE[m.os] ?? NOTE.linux!,
  };
  (m as unknown as { runners: RunnerDef[] }).runners = [...m.runners, r];
  sizes.set(r.name, size);
  return r;
}
