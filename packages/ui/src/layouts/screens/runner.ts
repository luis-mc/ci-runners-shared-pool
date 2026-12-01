// CRSP508: the runner route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's runner screen reads, when it has arrived. */
export interface RunnerScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own runner parts, drawn by the console with its data. */
export interface RunnerSlots {
  readonly page?: ReactNode;
}

export type RunnerTemplateProps = RouteTemplateProps<RunnerScreenData, RunnerSlots>;
