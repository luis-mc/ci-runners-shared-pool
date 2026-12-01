// CRSP508: the suggestions route as a layout template reads it. Filled in by the agent that ports the route.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's suggestions screen reads, when it has arrived. */
export interface SuggestionsScreenData {
  readonly asOf?: number | undefined;
}

/** The console's own suggestions parts, drawn by the console with its data. */
export interface SuggestionsSlots {
  readonly page?: ReactNode;
}

export type SuggestionsTemplateProps = RouteTemplateProps<
  SuggestionsScreenData,
  SuggestionsSlots
>;
