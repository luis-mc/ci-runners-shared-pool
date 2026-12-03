// The pool as a layout's map draws it, for the pages that carry a local piece of the map (CRSP508). It reads the live
// overview the stream keeps; when the stream has none yet, the machines the page already holds, without jobs.
import type { OverviewScreenData } from '@crsp/ui';
import { useMemo } from 'react';
import type { Schemas } from '../../api/api';
import { useLiveState } from '../../live/LiveProvider';
import { overviewData } from '../overview/Overview';

type Machine = Schemas['Machine'];

/** The data of the map: the live overview (with the machine list when the page has one), else only the machines. */
export function usePoolMap(
  machines?: readonly Machine[],
): OverviewScreenData | undefined {
  const live = useLiveState();
  const o = live.overview;
  const at = live.lastEventAt;
  return useMemo(() => {
    if (o)
      return overviewData(
        o,
        machines
          ? { state: 'ready', data: { items: [...machines] }, loadedAt: 0 }
          : { state: 'loading' },
        at,
      );
    if (!machines) return undefined;
    return {
      machines,
      running: [],
      queued: [],
      queuedCount: 0,
      asOf: at ?? 0,
    };
  }, [o, machines, at]);
}
