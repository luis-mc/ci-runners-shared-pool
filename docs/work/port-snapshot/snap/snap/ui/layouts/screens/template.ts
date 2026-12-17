// CRSP508: what a layout's own arrangement of a route takes. The console screen hands over the data it reads (when it
// has arrived), its own parts as slots, and its own page as `children` (drawn while a layout chunk loads, and by a
// layout with no entry for the route). A template places the slots and may draw layout-local pieces from `data`.
import type { ReactNode } from 'react';

export interface RouteTemplateProps<D, S> {
  readonly title: string;
  readonly lead: string;
  /** Undefined while the screen loads or when it failed; the slots then hold the loading or failed state. */
  readonly data: D | undefined;
  readonly slots: S;
  /** The console's own page for the route. */
  readonly children: ReactNode;
}
