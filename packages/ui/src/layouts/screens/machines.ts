// CRSP508: the machines route as a layout template reads it.
import type { ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

/** What the console's machines screen reads: the pool as the map draws it, or undefined while it has not arrived. */
export interface MachinesScreenData {
  readonly pool: OverviewScreenData | undefined;
}

/** The console's own machines parts, drawn by the console with its data. */
export interface MachinesSlots {
  /** The list: its search, its filter and its table (or the loading, failed and empty states). */
  readonly list: ReactNode;
  /**
   * The same list with an Action column (Change the pool size), the number of machines on each filter and the command
   * that reads the list in the head of the pane, for a layout that draws them (CRSP511). Absent: use `list`.
   */
  readonly listWithActions?: ReactNode;
  /**
   * `listWithActions` with the search, the filters and the count above the box instead of inside it (Classic, LOOK91).
   * Absent: use `listWithActions`.
   */
  readonly listToolbarOutside?: ReactNode;
  /**
   * The same list as `listWithActions`, with the search and the filter above the table instead of inside its pane, the
   * table titled in its own pane (CRSP575). Absent: use `listWithActions`.
   */
  readonly listOutside?: ReactNode;
  /** The pool size card of each machine. */
  readonly sizes: ReactNode;
  /** The page's one action: Add a machine. */
  readonly actions: ReactNode;
}

export type MachinesTemplateProps = RouteTemplateProps<MachinesScreenData, MachinesSlots>;
