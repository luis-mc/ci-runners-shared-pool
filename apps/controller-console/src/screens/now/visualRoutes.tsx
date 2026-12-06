// LOOK167 (port round 1, P14): the route of the layout's visual page. The address is `/pool/<visual path>`, and the path
// differs per layout (`radar`, `map`, `gates`, ...), so one route takes the segment and the page checks it against the
// active layout. The release's switch task mounts `visualRoute` under the app routes and the Pool tab; this file changes no nav.
import { ClockProvider } from '@crsp/ui';
import { Route } from 'react-router-dom';
import { VisualPage } from './VisualPage';

/** The pool's visual page counts its clock every second, as the run and job pages do. */
function EverySecondVisual() {
  return (
    <ClockProvider tickMs={1000}>
      <VisualPage />
    </ClockProvider>
  );
}

export const visualRoute = <Route path="pool/:visual" element={<EverySecondVisual />} />;
