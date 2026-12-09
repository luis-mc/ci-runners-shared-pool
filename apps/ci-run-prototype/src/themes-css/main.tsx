// LOOK240 (owner decision D442): the Review app's fourth section, Themes as CSS. Its own page (`/themes-css/`), so the
// snapshot of main's console and its stylesheets load only here and the other sections do not grow. The console is
// main's (`snap/`, imports rewritten to `@snap/*`) on main's e2e fixtures (`demo/`, behind a fetch shim).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { installDemoApi } from './demo/api';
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
    <ThemesPage>
      <RouterProvider router={router} />
    </ThemesPage>
  </StrictMode>,
);
