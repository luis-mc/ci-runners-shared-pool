// The route of Now (LOOK164). It is exported, not mounted: the switch task (P16) wires `App.tsx` and the navigation.
import { ClockProvider } from '@crsp/ui';
import { Route } from 'react-router-dom';
import { later } from '../lazy';

const NowPage = later(() => import('./NowPage').then((m) => m.NowPage));

/** Every second the timers of the rows count in the browser (R5.150). */
function EverySecond() {
  return (
    <ClockProvider tickMs={1000}>
      <NowPage />
    </ClockProvider>
  );
}

export const NOW_PATH = '/pool/now';
export const nowRoute = <Route path="pool/now" element={<EverySecond />} />;
