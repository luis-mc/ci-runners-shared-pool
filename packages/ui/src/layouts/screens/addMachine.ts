// CRSP508: the addMachine route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's addMachine screen reads, when it has arrived. */
export interface AddMachineScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own addMachine parts, drawn by the console with its data. */
export interface AddMachineSlots {
  readonly page?: ReactNode;
}

export type AddMachineTemplateProps = RouteTemplateProps<
  AddMachineScreenData,
  AddMachineSlots
>;
