// CRSP508: the runner route (the pool's page of one machine) as a layout template reads it.
import type { ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

/** What the console's runner screen reads: the machine in the address and the pool as the board draws it. */
export interface RunnerScreenData {
  readonly machineId: string;
  /** The pool, or undefined while it has not arrived. */
  readonly pool: OverviewScreenData | undefined;
}

/** The console's own runner parts, drawn by the console with its data. */
export interface RunnerSlots {
  /** The way back: Machines, then this machine. */
  readonly crumbs: ReactNode;
  /** The title and the health, stats and timeline sections, with their loading and failed states. */
  readonly content: ReactNode;
}

export type RunnerTemplateProps = RouteTemplateProps<RunnerScreenData, RunnerSlots>;
