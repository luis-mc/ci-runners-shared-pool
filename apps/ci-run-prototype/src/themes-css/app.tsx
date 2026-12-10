// LOOK240 (owner decision D442), LOOK272: the Prototype of the Review app is the Themes as CSS console, served at `/`.
// The console is main's (`snap/`, imports rewritten to `@snap/*`) on a demo controller (`demo/`, behind a fetch shim).
// The simulated clock (`sim.tsx`) wraps it; its controls sit in the Review chrome (`ThemesPage.tsx`).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { installDemoApi } from './demo/api';
import { SimProvider } from '../sim';
import { ProtoClockBridge } from './demo/proto';
import { applyThemeRoot, getTheme } from './themeRoot';
import { ThemesPage, pageOfSearch, writePage } from './ThemesPage';
import { App } from './snap/console/App';
import { RouteError } from './snap/console/screens/common';
import '@snap/ui/ui.css';
import '@snap/ui/radar-font.css';
import '@snap/ui/mission-font.css';
import './themes/index.css';

installDemoApi();
applyThemeRoot(getTheme());

const router = createMemoryRouter(
  [{ path: '*', element: <App />, errorElement: <RouteError /> }],
  { initialEntries: [pageOfSearch(window.location.search)] },
);
router.subscribe((s) => writePage(s.location.pathname + s.location.search));

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing');
createRoot(container).render(
  <StrictMode>
    <SimProvider>
      <ProtoClockBridge />
      <ThemesPage>
        <RouterProvider router={router} />
      </ThemesPage>
    </SimProvider>
  </StrictMode>,
);
