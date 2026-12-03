// CRSP508: the pool route as a layout template reads it. The Pool section holds five tabs; the template draws the
// head, the tabs and the four counts, and the map on the Overview tab; the open tab is the `outlet`.
import type { ReactNode } from 'react';
import type { OverviewScreenData } from '../registry';
import type { RouteTemplateProps } from './template';

export type PoolTab = 'overview' | 'live' | 'queue' | 'jobs' | 'machines';

/** What the console's pool section reads, when it has arrived. */
export interface PoolScreenData {
  /** The tab that is open. */
  readonly tab: PoolTab;
  /** The `crsp` command of the open tab, for a layout that shows command lines under the title (CRSP511). */
  readonly cli?: string | undefined;
  /** The live pool (the same data as the Overview), for the map; undefined until it has arrived. */
  readonly overview?: OverviewScreenData | undefined;
  /** The four counts, for a layout that draws its own tiles (LOOK101); undefined until the pool has arrived. */
  readonly counts?:
    { running: number; starting: number; queued: number; noRunner: number } | undefined;
}

/** The console's own pool parts, drawn by the console with its data. */
export interface PoolSlots {
  /** The row of tabs. */
  readonly tabs?: ReactNode;
  /** The four counts (Running, Starting, Queued, No runner fits); null on the tabs that do not show them. */
  readonly tiles?: ReactNode;
  /** The open tab. */
  readonly outlet?: ReactNode;
}

export type PoolTemplateProps = RouteTemplateProps<PoolScreenData, PoolSlots>;
