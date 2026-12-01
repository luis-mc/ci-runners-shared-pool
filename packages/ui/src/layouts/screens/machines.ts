// CRSP508: the machines route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's machines screen reads, when it has arrived. */
export interface MachinesScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own machines parts, drawn by the console with its data. */
export interface MachinesSlots {
  readonly page?: ReactNode;
}

export type MachinesTemplateProps = RouteTemplateProps<MachinesScreenData, MachinesSlots>;
