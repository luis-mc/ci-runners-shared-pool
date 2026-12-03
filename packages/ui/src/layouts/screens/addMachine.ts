// CRSP508: the addMachine route as a layout template reads it.
import type { ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

/** What the console's Add a machine screen reads: the pool as the map draws it, or undefined while it has not arrived. */
export interface AddMachineScreenData {
  readonly pool: OverviewScreenData | undefined;
}

/** The console's own Add a machine parts, drawn by the console with its data. */
export interface AddMachineSlots {
  /** The way back: Machines, then this page. */
  readonly crumbs: ReactNode;
  /** The Setup sections with Machines open, for a layout that shows them above the wizard (opt-in, LOOK92). */
  readonly tabs?: ReactNode;
  /** The Setup sections row (Summary, Machines, ...) with Machines open, for a frame that draws the sections above the page. */
  readonly sections?: ReactNode;
  /**
   * The wizard in its pane: its steps, its locks, Stop and busy state come from the shared wizard part and are
   * drawn whole; a template places it and never redraws a step.
   */
  readonly wizard: ReactNode;
}

export type AddMachineTemplateProps = RouteTemplateProps<
  AddMachineScreenData,
  AddMachineSlots
>;
