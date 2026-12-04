// LOOK119 review prototype: the CI-run path in the Radar layout (the layout of the owner's console in the recording).
// It reuses the shared window (RadarFrame, Header) and parts (StatTile, Status, Pane, Meter, Message, ActionBar,
// Button) from @crsp/ui. Demo data only; it never calls a controller.
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Header,
  KeyHintsProvider,
  LayoutProvider,
  layoutOf,
  type NavItem,
} from '@crsp/ui';
import '@crsp/ui/ui.css';
import '@crsp/ui/radar-font.css';
import './proto.css';
import { JobScreen, MachineScreen, NowScreen, RunScreen } from './screens';
import { SimProvider, useSim } from './sim';
import { clock } from './data';

const RADAR_LAYOUT = layoutOf('radar');

const AREAS: readonly NavItem[] = [
  { to: '/overview', label: 'Overview' },
  {
    to: '/pool',
    label: 'Pool',
    pages: [
      { to: '/pool', label: 'Now', end: true },
      { to: '/pool/machines/gameroompc', label: 'Machines' },
    ],
  },
  { to: '/setup', label: 'Setup' },
  { to: '/doctor', label: 'Doctor' },
  { to: '/analytics', label: 'Analytics' },
];

function Shell() {
  const { t } = useSim();
  const Frame = RADAR_LAYOUT.Frame;
  return (
    <Frame
      areas={AREAS}
      header={
        <Header
          product="CI Runners Shared Pool"
          status="1 of 1 machine online"
          live={`✓ live, ${clock(t)}`}
          paletteHint="Ctrl+K"
          onPalette={() => undefined}
        />
      }
      menu={null}
      hints={
        <span className="p-demo">
          Prototype LOOK119. Demo data modelled on run #777; log lines are illustrative.
        </span>
      }
    >
      <Routes>
        <Route path="/pool" element={<NowScreen />} />
        <Route path="/pool/runs/:id" element={<RunScreen />} />
        <Route path="/pool/jobs/:id" element={<JobScreen />} />
        <Route path="/pool/machines/:id" element={<MachineScreen />} />
        <Route path="*" element={<Navigate to="/pool" replace />} />
      </Routes>
    </Frame>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <LayoutProvider layout={RADAR_LAYOUT}>
        <KeyHintsProvider>
          <SimProvider>
            <Suspense fallback={null}>
              <Shell />
            </Suspense>
          </SimProvider>
        </KeyHintsProvider>
      </LayoutProvider>
    </BrowserRouter>
  </StrictMode>,
);
