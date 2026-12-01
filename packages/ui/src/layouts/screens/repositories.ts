// CRSP508: the repositories route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's repositories screen reads, when it has arrived. */
export interface RepositoriesScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own repositories parts, drawn by the console with its data. */
export interface RepositoriesSlots {
  readonly page?: ReactNode;
}

export type RepositoriesTemplateProps = RouteTemplateProps<
  RepositoriesScreenData,
  RepositoriesSlots
>;
