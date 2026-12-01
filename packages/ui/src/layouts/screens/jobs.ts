// CRSP508: the jobs route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's jobs screen reads, when it has arrived. */
export interface JobsScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own jobs parts, drawn by the console with its data. */
export interface JobsSlots {
  readonly page?: ReactNode;
}

export type JobsTemplateProps = RouteTemplateProps<JobsScreenData, JobsSlots>;
