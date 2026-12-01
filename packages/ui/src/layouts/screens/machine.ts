// CRSP508: the machine route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's machine screen reads, when it has arrived. */
export interface MachineScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own machine parts, drawn by the console with its data. */
export interface MachineSlots {
  readonly page?: ReactNode;
}

export type MachineTemplateProps = RouteTemplateProps<MachineScreenData, MachineSlots>;
