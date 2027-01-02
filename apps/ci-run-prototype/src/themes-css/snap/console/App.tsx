// The route table of the console (web-console section 7). Every signed-in screen sits in the shell (R5.3).
import {
  ArrowNavigation,
  Button,
  ClockProvider,
  LayoutProvider,
  Failed,
  Loading,
  Page,
  PageHeader,
} from '@snap/ui';
import type { ApiClient } from '@snap/contract';
import { Suspense, type ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ApiProvider } from './api/api';
import { SignInPage, NoAccess } from './auth/SignIn';
import { SessionProvider, rememberReturnPath, useSession } from './auth/session';
import { LiveProvider } from './live/LiveProvider';
import type { EventSourceFactory } from './live/store';
import { AppShell } from './shell/Shell';
import { FaultBoundary } from './screens/common';
import { later, onDemand } from './screens/lazy';
import { analyticsRoutes } from './screens/analytics/routes';
import { doctorRoutes } from './screens/doctor/routes';
import { helpRoutes } from './screens/help/routes';
import { crspRoutes } from './screens/crsp/routes';
import { queueRoute } from './screens/analytics/queueRoute';
import { settingsRoutes } from './screens/settings/routes';
import { NotFound } from './screens/Later';
import { ThemeApplier } from './shell/ThemeApplier';
import { SHARED_LAYOUT } from '../../sharedLayout';

// Settings loads on demand as one chunk (web-console R6.14); its flows outside /settings name the same chunk.
const loadSettings = () => import('./screens/settings/SettingsScreens');
// The setup wizards load on demand as one chunk (web-console R6.14, CRSP501); a wizard opened by a deep link fetches it on arrival.
const loadWizards = () => import('./screens/wizards/WizardScreens');

// Screens that are not the first page load on their own, so the first JavaScript stays within its budget (R6.12).
const NoticesScreen = later(
  () => import('./screens/notices/Notices').then((m) => m.NoticesScreen),
  { heading: 'Notices' },
);
// LOOK390 (D698): the page a join link opens on the machine to be added; no sign-in, so it sits outside the Gate.
const JoinLinkPage = later(
  () => import('./screens/machines/JoinLinkPage').then((m) => m.JoinLinkPage),
  { heading: 'Add a machine' },
);
const TrayLinkPage = later(() => import('./auth/TrayLink').then((m) => m.TrayLinkPage), {
  heading: 'Link this tray',
});
// Nested in Setup, whose h1 is the page's: the fallback draws no heading of its own (one h1).
const SetupEntry = onDemand(() => loadWizards().then((m) => m.SetupEntry), {
  loading: 'Loading the page',
});
const UpdateCompactPage = onDemand(
  () => loadSettings().then((m) => m.UpdateCompactPage),
  { heading: 'Update', compact: true },
);
// Settings loads on demand as one chunk (web-console R6.14).

// Help is not a first screen: its pictures load with the page, so the first JavaScript stays within its budget (R6.12).

/** No valid session: every path but /sign-in and /setup goes to /sign-in and keeps the path (R5.8). */
function Gate({ factory }: { factory: EventSourceFactory | undefined }) {
  const session = useSession();
  const location = useLocation();
  const s = session.state;
  if (s.status === 'loading')
    return (
      <main>
        <Page>
          <PageHeader title="CI Runners Shared Pool" />
          <Loading what="Loading your session" />
        </Page>
      </main>
    );
  if (s.status === 'signed-out') {
    rememberReturnPath(location.pathname + location.search);
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  if (s.status === 'no-access')
    return <NoAccess login={s.login} onSignOut={() => void session.signOut()} />;
  if (s.status === 'failed')
    return (
      <main>
        <Page>
          <PageHeader title="CI Runners Shared Pool" />
          <Failed
            what="Could not load your session."
            why={`${s.message} Try again.`}
            action={<Button onPress={session.refresh}>Try again</Button>}
          />
        </Page>
      </main>
    );
  return (
    <LiveProvider {...(factory ? { factory } : {})} onDrop={session.recheck}>
      <ThemeApplier />
      <AppShell>
        <FaultBoundary key={location.pathname}>
          <Suspense fallback={<Loading what="Loading the page" />}>
            <Suspense fallback={<Loading what="Loading the page" />}>
              <Outlet />
            </Suspense>
          </Suspense>
        </FaultBoundary>
      </AppShell>
    </LiveProvider>
  );
}

/** The compact pages the tray opens in a small window: a session, the theme, and no shell (TRAY4). */
function CompactGate() {
  const session = useSession();
  const location = useLocation();
  const s = session.state;
  if (s.status === 'loading')
    return (
      <main>
        <Page frame="compact">
          <PageHeader title="CI Runners Shared Pool" />
          <Loading what="Loading your session" />
        </Page>
      </main>
    );
  if (s.status === 'signed-out') {
    rememberReturnPath(location.pathname + location.search);
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  if (s.status === 'no-access')
    return <NoAccess login={s.login} onSignOut={() => void session.signOut()} />;
  if (s.status === 'failed')
    return (
      <main>
        <Page frame="compact">
          <PageHeader title="CI Runners Shared Pool" />
          <Failed
            what="Could not load your session."
            why={`${s.message} Try again.`}
            action={<Button onPress={session.refresh}>Try again</Button>}
          />
        </Page>
      </main>
    );
  return (
    <>
      <ThemeApplier />
      <FaultBoundary key={location.pathname}>
        <Suspense fallback={<Loading what="Loading the page" />}>
          <Outlet />
        </Suspense>
      </FaultBoundary>
    </>
  );
}

/**
 * The chosen layout of the console (CRSP467): the app frame mounts its Frame and the page root carries its class and
 * `data-layout`. The layout is the one of the saved look (`lookPreferences.ts`, CRSP469); with no record it is
 * `bulletin` (CRSP558).
 */
function LayoutRoot({ children }: { children: ReactNode }) {
  // LOOK240 (D442): one layout for the React tree whatever the Theme; the Theme is root attributes only (`themeRoot.ts`).
  return <LayoutProvider layout={SHARED_LAYOUT}>{children}</LayoutProvider>;
}

export function App({
  client,
  eventSource,
}: {
  client?: ApiClient;
  /** A stream factory for tests; the browser's EventSource is used when it is not given. */
  eventSource?: EventSourceFactory;
}) {
  return (
    <ApiProvider {...(client ? { client } : {})}>
      <LayoutRoot>
        <ClockProvider>
          <SessionProvider>
            <ArrowNavigation>
              <Routes>
                <Route path="/sign-in" element={<SignInPage />} />
                <Route path="/add/:code" element={<JoinLinkPage />} />
                <Route
                  path="/setup"
                  element={
                    <Suspense fallback={<Loading what="Loading the page" />}>
                      <SetupEntry />
                    </Suspense>
                  }
                />
                <Route element={<CompactGate />}>
                  <Route path="update" element={<UpdateCompactPage />} />
                </Route>
                <Route element={<Gate factory={eventSource} />}>
                  <Route path="tray/link" element={<TrayLinkPage />} />
                  {crspRoutes}
                  {queueRoute}
                  {analyticsRoutes}
                  {doctorRoutes}
                  {settingsRoutes}
                  {helpRoutes}
                  <Route path="notices" element={<NoticesScreen />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </ArrowNavigation>
          </SessionProvider>
        </ClockProvider>
      </LayoutRoot>
    </ApiProvider>
  );
}
