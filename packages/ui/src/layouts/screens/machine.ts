// CRSP508: the machine route as a layout template reads it.
import type { ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

/** What the console's machine screen reads: which machine, and the pool as the map draws it. */
export interface MachineScreenData {
  readonly machineId: string;
  readonly name: string;
  /** The one line beside the action: what Stop new jobs or Resume does. */
  readonly hint: string;
  readonly pool: OverviewScreenData | undefined;
}

/** The console's own machine parts, drawn by the console with its data. */
export interface MachineSlots {
  /** The page's one action: Stop new jobs, or Resume. */
  readonly action: ReactNode;
  /** The notices above the sections: a failed resume, the jobs the machine is waiting for. */
  readonly notices: ReactNode;
  /** The sections, each a titled pane (an h2), in the order the page has them. */
  readonly sections: ReactNode;
  /** The edit bar: unsaved changes, Cancel and Save. */
  readonly edit: ReactNode;
  /** The questions that ask before a change (Stop new jobs, Save). */
  readonly dialogs: ReactNode;
}

export type MachineTemplateProps = RouteTemplateProps<MachineScreenData, MachineSlots>;
