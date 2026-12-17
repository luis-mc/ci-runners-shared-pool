import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './App';
import { installPageReady } from './api/pageReady';
import { RouteError, reloadOnceForNewBuild } from './screens/common';
import '@crsp/ui/ui.css';
// The Radar layout's own type face (CRSP508). The console imports it here, not through ui.css, so the website never ships it.
import '@crsp/ui/radar-font.css';
// The Mission Control layout's own type face (CRSP509). The console imports it here, not through ui.css, so the website never ships it.
import '@crsp/ui/mission-font.css';

// CRSP723: Vite sends this when a file of a lazy screen is gone (the service was updated). Reload once; the guard stops a loop.
// When it does not reload, the error goes on to the fault page, which says the service was updated.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnceForNewBuild()) event.preventDefault();
});

// OPS131: the page-ready signal (data-page-ready on <html>) the e2e helpers wait for.
installPageReady();

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');

// A data router, so a screen with unsaved changes can hold a move out of it (LOOK21, `LeaveGuard`).
const router = createBrowserRouter([
  { path: '*', element: <App />, errorElement: <RouteError /> },
]);

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
