// CRSP508: the repositories route (Setup, Pool setup) as a layout template reads it.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** One repository of the pool route: where its jobs ask to go. */
export interface RepositoryRoute {
  readonly name: string;
  readonly poolOn: boolean;
  /** The labels its jobs ask for, `self-hosted` left out. */
  readonly labels: readonly string[];
}

/** What the console's repositories screen reads, when it has arrived. */
export interface RepositoriesScreenData {
  readonly repositories: readonly RepositoryRoute[];
  /** How many ready runners carry each label. */
  readonly carriedBy: Readonly<Record<string, number>>;
  /** True once the runner list has been read, so a label is not called loose while it loads. */
  readonly runnersKnown: boolean;
}

/** The console's own repositories parts, drawn by the console with its data. */
export interface RepositoriesSlots {
  /** The notes above the list: the return from GitHub, the check for new repositories, the loading and failed state. */
  readonly notices?: ReactNode;
  /** The four health tiles. */
  readonly health?: ReactNode;
  /** The notes about a stale list and about repositories that are not listed. */
  readonly listNotes?: ReactNode;
  readonly needsYou?: ReactNode;
  readonly using?: ReactNode;
  readonly notUsing?: ReactNode;
  readonly actionBar?: ReactNode;
  readonly githubApp?: ReactNode;
  readonly runsOnPr?: ReactNode;
  /** What stays below: the permissions guide and the organisation pools. */
  readonly more?: ReactNode;
}

export type RepositoriesTemplateProps = RouteTemplateProps<
  RepositoriesScreenData,
  RepositoriesSlots
>;
