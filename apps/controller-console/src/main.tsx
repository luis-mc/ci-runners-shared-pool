import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './App';
import { RouteError } from './screens/common';
import '@crsp/ui/ui.css';
// The Radar layout's own type face (CRSP508). The console imports it here, not through ui.css, so the website never ships it.
import '@crsp/ui/radar-font.css';
// The Mission Control layout's own type face (CRSP509). The console imports it here, not through ui.css, so the website never ships it.
import '@crsp/ui/mission-font.css';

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
