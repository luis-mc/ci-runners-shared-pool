// LOOK423 (R3-1, R3-2, D807): the one contract between the first run's Add machines (builder A writes it) and the Turn on plan
// (builder B reads it). A machine that Add a machine has added is in one of three states while its join goes on in the background:
//   joining   the agent is joining, Get ready is installing, or the check is running; nothing is asked of the person;
//   needs_you something waits for the person: Check again (a Proxmox setting or a check that failed), Restart now, or a setup that failed;
//   ready     the check passed: the machine can run jobs, and Turn on may create its runners.
// A machine that was not added in this tab (the full demo pool of fleet.ts, and This PC in every moment but the first run) has no entry:
// `isReadyMachine` reads it as ready. The state is computed on every read from the records of the fake controller (join.ts registers its
// source), so it moves on by itself while nothing polls.

export type MachineState = 'joining' | 'needs_you' | 'ready';
/** What a machine in `needs_you` waits for, as the row's own next action. */
export type NeedsYou = 'check_again' | 'restart_now' | 'proxmox_setting' | 'try_again';

export interface AddedMachineState {
  /** The fleet id (`added-<slug>`). */
  id: string;
  name: string;
  state: MachineState;
  needs?: NeedsYou;
}

type Source = () => AddedMachineState[];
const sources: Source[] = [];

/** The fake controller registers how it reads the state of the machines it joined (once). */
export function registerMachineStates(src: Source): void {
  if (!sources.includes(src)) sources.push(src);
}

/** Every machine the person added in this tab, with its state now. A later source wins for the same id. */
export function addedMachineStates(): AddedMachineState[] {
  const byId = new Map<string, AddedMachineState>();
  for (const s of sources) for (const m of s()) byId.set(m.id, m);
  return [...byId.values()];
}

/** The state of one added machine; undefined for a machine that was not added in this tab. */
export function machineStateOf(id: string): MachineState | undefined {
  return addedMachineStates().find((m) => m.id === id)?.state;
}

/** True for a machine that is Ready, and for a machine that was never added in this tab (it is part of the demo pool). */
export function isReadyMachine(id: string): boolean {
  const s = machineStateOf(id);
  return s === undefined || s === 'ready';
}

/** The ids of the added machines that are Ready now. */
export function readyAddedIds(): string[] {
  return addedMachineStates()
    .filter((m) => m.state === 'ready')
    .map((m) => m.id);
}
