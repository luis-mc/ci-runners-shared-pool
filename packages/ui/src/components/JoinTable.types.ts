// LOOK438 (console port T0, D807): the props of the shared JoinTable, the "Machines in the pool" table of the first
// run and of Add a machine. Type only: port T11 builds the component in packages/ui/src/components/JoinTable.tsx with
// these props, and T12 imports it by this signature. The words come from the page (content), never from here.

/** Where a machine's join is (Machine.join_state of the contract). */
export type JoinTableState = 'joining' | 'needs_you' | 'ready';

/** The row's Next step button (MachineNeed.action of the contract). */
export type JoinTableAction = 'check_again' | 'restart_now' | 'try_again' | 'copy_link';

export interface JoinTableRow {
  id: string;
  name: string;
  state: JoinTableState;
  /** What is happening, in plain words (the What is happening column). */
  detail: string;
  /** The Next step of a row that needs the person; absent for a joining or ready row. */
  action?: JoinTableAction;
  /** Pressed with the row's action; absent hides the button. */
  onAct?: () => void;
  /** The action runs: the button is disabled and says so. */
  busy?: boolean;
}

/** The words of the table, from the page's content. */
export interface JoinTableLabels {
  caption: string;
  colName: string;
  colState: string;
  colNow: string;
  /** The heading of the Next step column. */
  rowAction: string;
  stateJoining: string;
  stateNeedsYou: string;
  stateReady: string;
  actions: Record<JoinTableAction, string>;
}

export interface JoinTableProps {
  rows: readonly JoinTableRow[];
  labels: JoinTableLabels;
}
