// CRSP508: the run route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's run screen reads, when it has arrived. */
export interface RunScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own run parts, drawn by the console with its data. */
export interface RunSlots {
  readonly page?: ReactNode;
}

export type RunTemplateProps = RouteTemplateProps<RunScreenData, RunSlots>;
