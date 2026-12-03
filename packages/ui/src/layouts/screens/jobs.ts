// CRSP508: the jobs route as a layout template reads it. The console draws the list (search, state, filters, table
// and its detail pane) and the export; the template adds what the layout shows around them.
import type { ComponentType, ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

/** What the console's jobs screen reads, when it has arrived. */
export interface JobsScreenData {
  /** The live pool, for the seven gates above the list; undefined until it has arrived. */
  readonly overview?: OverviewScreenData | undefined;
}

/** The console's own jobs parts, drawn by the console with its data. */
export interface JobsSlots {
  /** The list of jobs or of runs, with the note about a filter and the grouped view. */
  readonly list?: ReactNode;
  /** The action bar (Export CSV). */
  readonly actions?: ReactNode;
}

export type JobsTemplateProps = RouteTemplateProps<JobsScreenData, JobsSlots>;

/**
 * A layout's jobs template. `listsJobs` is the opt-in seam (LOOK90): the list opens as one row per job (the prototype's
 * Classic list) instead of one row per run; `?view=runs` still shows the runs. A template without it changes nothing.
 */
export type JobsTemplate = ComponentType<JobsTemplateProps> & {
  readonly listsJobs?: boolean;
};
