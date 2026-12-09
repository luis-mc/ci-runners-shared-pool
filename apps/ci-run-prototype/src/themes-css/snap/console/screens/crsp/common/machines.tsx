// CRSP735 (prototype `machines8.tsx`): the rows of the Setup > Machines table, one per machine: what each cell shows,
// from what the machine reports. The words of the state are the console's (one word, UX-58): the problem first, else
// whether the machine takes jobs. A value the machine did not report reads "no data", never 0. The load bars (CPU,
// Memory, Disk used) are drawn with the shared PercentMeter and only on this list (owner D327).
import { PercentMeter, Status, type StatusKind } from '@snap/ui';
import type { ReactNode } from 'react';
import type { Schemas } from '../../../api/api';
import { PolicyStatus } from '../../machines/MachinePolicy';
import { machineProblem, machineRank } from '../../pool/machineProblems';
import { machineStatus } from '../../pool/poolShared';

type Machine = Schemas['Machine'];
type Runner = Schemas['Runner'];

export const OS_WORD: Record<string, string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
};

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

export interface MachineRow {
  m: Machine;
  kind: StatusKind;
  word: string;
  /** Why it needs a look, or nothing when it is fine. */
  problem: string | undefined;
  cpu: number | undefined;
  mem: number | undefined;
  disk: number | undefined;
  runners: Runner[];
}

/** The state of a machine as one status: a problem or a stop first, else what the policy says it is doing. */
export function MachineStatusCell({ m }: { m: Machine }): ReactNode {
  const s = machineStatus(m);
  if (s.kind === 'ok') {
    if (m.problem) return <Status kind="failed" word="Needs a look" />;
    return <PolicyStatus m={m} />;
  }
  return <Status kind={s.kind} word={capital(s.word)} />;
}

/** One row per machine, problems first. */
export function machineRows(
  items: readonly Machine[],
  runners: readonly Runner[],
): MachineRow[] {
  const rows = items.map((m): MachineRow => {
    const s = machineStatus(m);
    return {
      m,
      kind: s.kind === 'ok' && m.problem ? 'failed' : s.kind,
      word: s.kind === 'ok' && m.problem ? 'needs a look' : s.word,
      problem: machineProblem(m)?.reason,
      cpu: m.online && m.load?.cpu_known ? m.load.cpu_pct : undefined,
      mem: m.online && m.load?.memory_known ? m.load.memory_pct : undefined,
      disk: m.worst_disk_used_pct,
      runners: runners.filter((r) => r.machine_id === m.id),
    };
  });
  return rows.sort(
    (a, b) => machineRank(a.m) - machineRank(b.m) || a.m.name.localeCompare(b.m.name),
  );
}

/** A load cell: the bar with its number, or "no data" when the machine did not report it. */
export function LoadCell({
  label,
  value,
  warnAt,
}: {
  label: string;
  value: number | undefined;
  warnAt?: number | undefined;
}) {
  return value === undefined ? (
    <>no data</>
  ) : (
    <PercentMeter label={label} value={Math.round(value)} warnAt={warnAt} />
  );
}

/** The mean of the values that exist, or 0 when no machine reported one. */
export function average(values: readonly (number | undefined)[]): number {
  const v = values.filter((x): x is number => x !== undefined);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
}

/** The System column: the system and arch, or, when the engine runs another system's containers (Docker Desktop on
 * WSL2), "Windows, runs Linux containers". */
export function systemText(m: Machine): string {
  if (m.container_os && m.container_os !== m.os)
    return `${OS_WORD[m.os] ?? m.os}, runs ${OS_WORD[m.container_os] ?? m.container_os} containers`;
  return `${OS_WORD[m.os] ?? m.os} ${m.arch}`;
}
