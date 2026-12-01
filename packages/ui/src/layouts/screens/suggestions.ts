// CRSP508: the suggestions route (Analytics, Do next) as a layout template reads it.
import type { ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

/** What the console's suggestions screen reads, when it has arrived. */
export interface SuggestionsScreenData {
  /** The suggestions, best first: the repository each one acts on, in the order of the table. */
  readonly rows: readonly {
    readonly rank: number;
    readonly repository: string | undefined;
  }[];
  /** The live pool, for the map beside the list; undefined while it loads. */
  readonly pool: OverviewScreenData | undefined;
}

/** The console's own suggestions parts, drawn by the console with its data. */
export interface SuggestionsSlots {
  /** The backlog note, the table with its heading, the button, the weekly digest. */
  readonly page?: ReactNode;
}

export type SuggestionsTemplateProps = RouteTemplateProps<
  SuggestionsScreenData,
  SuggestionsSlots
>;
