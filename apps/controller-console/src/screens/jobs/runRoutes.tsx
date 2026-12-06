// The route of the run page at its address in Now: `/pool/now/runs/:runId`. Built beside the old route
// (`pool/runs/:runId`); the switch task of the release wires it into the app and drops the old one (port2/common.md).
import { ClockProvider } from '@crsp/ui';
import { Route } from 'react-router-dom';
import { RunPage } from './RunPage';

/** The run page counts its timers every second (R5.150). */
function EverySecond() {
  return (
    <ClockProvider tickMs={1000}>
      <RunPage />
    </ClockProvider>
  );
}

export const runRoute = <Route path="pool/now/runs/:runId" element={<EverySecond />} />;
