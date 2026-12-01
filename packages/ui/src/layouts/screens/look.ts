// CRSP508: the look route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's look screen reads, when it has arrived. */
export interface LookScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own look parts, drawn by the console with its data. */
export interface LookSlots {
  readonly page?: ReactNode;
}

export type LookTemplateProps = RouteTemplateProps<LookScreenData, LookSlots>;
