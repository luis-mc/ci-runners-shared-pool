// CRSP724 WP0: how a page names its own place in the frame's ONE breadcrumb (CRSP715, UX-112). The frame draws the trail
// once, from `place`; a page never draws a trail or a "Back to" link. By default the shell derives the trail from the
// address (`placeOf`); a page that knows better words (a run is "#2731 Fix cache key", not "Run 4693", a runner has a
// name) hands its trail up with `usePageCrumbs`, and the shell uses it instead until the page goes.
import { createContext, useContext, useEffect } from 'react';

export interface Crumb {
  label: string;
  to?: string | undefined;
}

export type SetCrumbs = (trail: readonly Crumb[] | null) => void;
export const CrumbContext = createContext<SetCrumbs>(() => undefined);

/** The page's trail for the frame's breadcrumb; cleared when the page goes. The last step is the page itself. */
export function usePageCrumbs(trail: readonly Crumb[] | undefined): void {
  const set = useContext(CrumbContext);
  const key = trail ? JSON.stringify(trail) : '';
  useEffect(() => {
    if (!key) return;
    set(JSON.parse(key) as Crumb[]);
    return () => set(null);
  }, [key, set]);
}
