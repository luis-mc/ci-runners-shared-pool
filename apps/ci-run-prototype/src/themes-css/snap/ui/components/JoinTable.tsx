// LOOK439 (console port T11, D807): the shared "Machines in the pool" table of the first run and of Add a machine. One row per
// machine: Machine, State (Joining, Needs you, Ready), What is happening, and the row's own Next step button. The page passes
// the rows and the words (from content); this part draws them with the shared Table and Status, so a button that starts work
// is locked and says so while it runs (UX-13).
import { Status } from './Status';
import { Table } from './Table';
import type { JoinTableProps, JoinTableRow } from './JoinTable.types';

export function JoinTable({ rows, labels }: JoinTableProps) {
  return (
    <Table
      caption={labels.caption}
      columns={[
        { id: 'name', header: labels.colName, cell: (r: JoinTableRow) => r.name },
        {
          id: 'state',
          header: labels.colState,
          cell: (r: JoinTableRow) =>
            r.state === 'ready' ? (
              <Status kind="ok" word={labels.stateReady} />
            ) : r.state === 'needs_you' ? (
              <Status kind="waiting" word={labels.stateNeedsYou} />
            ) : (
              <Status kind="running" word={labels.stateJoining} />
            ),
        },
        {
          id: 'now',
          header: labels.colNow,
          cell: (r: JoinTableRow) => r.detail,
          wrap: true,
        },
      ]}
      rows={[...rows]}
      rowKey={(r: JoinTableRow) => r.id}
      rowLabel={(r: JoinTableRow) => r.name}
      fold="lines"
      action={{
        label: labels.rowAction,
        name: (r: JoinTableRow) => r.name,
        wide: true,
        press: (r: JoinTableRow) =>
          r.action && r.onAct
            ? { label: labels.actions[r.action], onPress: r.onAct, busy: r.busy }
            : null,
      }}
    />
  );
}
