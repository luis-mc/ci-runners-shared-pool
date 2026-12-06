// "By machine" (LOOK185, prototype `RunnersScreen`): one row per machine with its runners counted, and Manage runners
// opening the machine page where the runners are paused, drained, removed and added. The table of every runner
// stays below it for filters and the bulk delete (Q-S9).
import { Pane, RowAction, Status, Table, Text, type Column } from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { machineStatus } from '../pool/poolShared';

type Runner = Schemas['Runner'];
type Machine = Schemas['Machine'];

export interface MachineRunnerCount {
  machine: Machine;
  total: number;
  busy: number;
  paused: number;
  backends: string[];
}

/** The lead line: "5 runners on 2 machines. crsp creates them ..." */
export function runnersLead(runners: number, machines: number): string {
  return `${runners} ${runners === 1 ? 'runner' : 'runners'} on ${machines} ${machines === 1 ? 'machine' : 'machines'}. crsp creates them when you add a machine or press Add runners, keeps them registered, and removes them when you ask.`;
}

/** One row per machine, in name order; a machine with no runner still shows. */
export function countByMachine(
  machines: readonly Machine[],
  runners: readonly Runner[],
): MachineRunnerCount[] {
  return [...machines]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((machine) => {
      const mine = runners.filter((r) => r.machine_id === machine.id);
      return {
        machine,
        total: mine.length,
        busy: mine.filter((r) => r.state === 'busy').length,
        paused: mine.filter((r) => r.state === 'stopped' || r.state === 'draining')
          .length,
        backends: [...new Set(mine.map((r) => r.backend))],
      };
    });
}

/** "3 runners, 1 busy, 2 paused or drained. docker." */
export function machineRunnersLine(c: MachineRunnerCount): string {
  const parts = [`${c.total} ${c.total === 1 ? 'runner' : 'runners'}`, `${c.busy} busy`];
  if (c.paused > 0) parts.push(`${c.paused} paused or drained`);
  return `${parts.join(', ')}.${c.backends.length > 0 ? ` ${c.backends.join(', ')}.` : ''}`;
}

const columns: Column<MachineRunnerCount>[] = [
  {
    id: 'state',
    header: 'State',
    cell: (c) => {
      const s = machineStatus(c.machine);
      return (
        <Status kind={s.kind} word={s.word.charAt(0).toUpperCase() + s.word.slice(1)} />
      );
    },
    kind: 'fit',
    sort: (c) => machineStatus(c.machine).word,
  },
  {
    id: 'name',
    header: 'Machine',
    cell: (c) => c.machine.name,
    sort: (c) => c.machine.name,
  },
  { id: 'runners', header: 'Runners', cell: (c) => <Text>{machineRunnersLine(c)}</Text> },
  {
    id: 'act',
    header: 'Action',
    cell: (c) => (
      <RowAction
        to={`/setup/pool/machines/${c.machine.id}`}
        label="Manage runners"
        name={c.machine.name}
      />
    ),
    kind: 'fit',
  },
];

export function RunnersByMachine({
  machines,
  runners,
}: {
  machines: readonly Machine[];
  runners: readonly Runner[];
}) {
  const rows = countByMachine(machines, runners);
  return (
    <Pane title="By machine" count={rows.length}>
      <Table
        caption="Runners by machine"
        columns={columns}
        rows={rows}
        rowKey={(c) => c.machine.id}
        rowLabel={(c) => c.machine.name}
      />
    </Pane>
  );
}
