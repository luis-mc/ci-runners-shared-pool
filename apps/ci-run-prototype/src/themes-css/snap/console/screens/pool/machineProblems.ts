// LOOK168: the one place for the words of what is wrong with a machine, for the Machines table and the machine page.
// The controller says the one thing wrong (`Machine.problem`, port P8) and why a machine is offline or draining
// (`state_since`, `state_reason`); this file turns them into the sentence under a row and the order of the rows.
// A field the API leaves out reads as nothing: no problem, no reason, never a guess.
import { formatTime, type StatusKind } from '@snap/ui';
import type { Schemas } from '../../api/api';

type Machine = Schemas['Machine'];

/** The word of the state column: the machine's state, or "needs a look" for an online machine with a problem. */
export type MachineWord =
  'online' | 'draining' | 'offline' | 'needs a look' | 'paused' | 'removing';

export interface MachineProblem {
  /** The kind the controller named, or the state of the machine for offline and draining. */
  kind: Schemas['MachineProblemSummary']['kind'] | 'draining';
  /** One plain sentence: "Offline since 07:57: no heartbeat." */
  reason: string;
}

function since(m: Machine): string {
  return m.state_since ? ` since ${formatTime(m.state_since)}` : '';
}

function why(text: string | undefined, fallback: string): string {
  const t = (text ?? '').trim().replace(/[.]+$/, '');
  return t === '' ? fallback : t;
}

/** What is wrong with the machine, or undefined when nothing is. Offline first, then draining, then the controller's own. */
export function machineProblem(m: Machine): MachineProblem | undefined {
  if (!m.online) {
    return {
      kind: 'offline',
      reason: `Offline${since(m)}: ${why(m.state_reason, 'no heartbeat')}.`,
    };
  }
  if (m.state === 'draining') {
    return {
      kind: 'draining',
      reason: `Draining: ${why(m.state_reason, 'finishing its jobs')}.`,
    };
  }
  if (m.problem) return { kind: m.problem.kind, reason: m.problem.reason };
  return undefined;
}

export function machineWord(m: Machine): MachineWord {
  if (!m.online) return 'offline';
  if (m.state === 'draining') return 'draining';
  if (m.state === 'drained') return 'paused';
  if (m.state === 'removing') return 'removing';
  return m.problem ? 'needs a look' : 'online';
}

export function machineKind(m: Machine): StatusKind {
  const w = machineWord(m);
  if (w === 'online') return 'ok';
  if (w === 'offline') return 'failed';
  if (w === 'needs a look') return 'failed';
  if (w === 'draining') return 'waiting';
  return 'off';
}

/** The row order: offline, then a problem, then draining, then the rest (stopped, then fine). */
export function machineRank(m: Machine): number {
  if (!m.online) return 0;
  if (m.problem) return 1;
  if (m.state === 'draining') return 2;
  return 3;
}

/** Problems first; the same rank keeps the name order. */
export function sortMachines(list: readonly Machine[]): Machine[] {
  return [...list].sort(
    (a, b) => machineRank(a) - machineRank(b) || a.name.localeCompare(b.name),
  );
}

/** "3 of 4": busy slots of all slots. */
export function slotsWords(m: Machine): string {
  return `${m.slots_used} of ${m.settings.job_slots}`;
}

/** A percent the machine did not report reads "no data", never 0. */
export function percentWords(n: number | undefined, known = true): string {
  return n === undefined || !known ? 'no data' : `${Math.round(n)}%`;
}

/** "N machines, M need a look" or "N machines, all taking jobs". */
export function machinesLead(list: readonly Machine[]): string {
  const needs = list.filter((m) => machineProblem(m) !== undefined).length;
  const n = list.length;
  const count = `${n} ${n === 1 ? 'machine' : 'machines'}`;
  return needs > 0
    ? `${count}, ${needs} ${needs === 1 ? 'needs' : 'need'} a look.`
    : `${count}, all taking jobs.`;
}
