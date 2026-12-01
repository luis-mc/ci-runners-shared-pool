// CRSP508: the pool route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's pool screen reads, when it has arrived. */
export interface PoolScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own pool parts, drawn by the console with its data. */
export interface PoolSlots {
  readonly page?: ReactNode;
}

export type PoolTemplateProps = RouteTemplateProps<PoolScreenData, PoolSlots>;
