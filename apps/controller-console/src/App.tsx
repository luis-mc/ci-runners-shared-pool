// The route table of the console (web-console section 7). Every signed-in screen sits in the shell (R5.3).
import {
  ArrowNavigation,
  Button,
  ClockProvider,
  LayoutProvider,
  applyLayoutRoot,
  Failed,
  Loading,
  Page,
  PageHeader,
} from '@crsp/ui';
import type { ApiClient } from '@crsp/contract';
import { Suspense, useEffect, type ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ApiProvider } from './api/api';
import { SignInPage, NoAccess } from './auth/SignIn';
import { SessionProvider, useSession } from './auth/session';
import { LiveProvider } from './live/LiveProvider';
import type { EventSourceFactory } from './live/store';
import { AppShell } from './shell/Shell';
import { FaultBoundary } from './screens/common';
import { later, onDemand } from './screens/lazy';
import { jobsRoutes } from './screens/jobs/routes';
import { SetupLayout } from './screens/setup/SetupLayout';
import { SizePage } from './screens/setup/SizePage';
import { SetupSummary } from './screens/setup/SetupSummary';
import { NotFound } from './screens/Later';
import { ImagesAndCaches } from './screens/images/ImagesAndCaches';
import { MachineDetail, MachinesList } from './screens/machines/Machines';
import { Overview } from './screens/overview/Overview';
import { RunnersList } from './screens/runners/Runners';
import { ThemeApplier } from './shell/ThemeApplier';
import { useLook } from './shell/lookPreferences';

// Settings loads on demand as one chunk (web-console R6.14); its flows outside /settings name the same chunk.
const loadSettings = () => import('./screens/settings/SettingsScreens');
// The setup wizards load on demand as one chunk (web-console R6.14, CRSP501); a wizard opened by a deep link fetches it on arrival.
const loadWizards = () => import('./screens/wizards/WizardScreens');

// Screens that are not the first page load on their own, so the first JavaScript stays within its budget (R6.12).
const NoticesScreen = later(
  () => import('./screens/notices/Notices').then((m) => m.NoticesScreen),
  { heading: 'Notices' },
);
const DoctorScreen = later(
  () => import('./screens/doctor/Doctor').then((m) => m.DoctorScreen),
  { heading: 'Doctor' },
);
const RegistryBudgetsPage = later(
  () =>
    import('./screens/registry/RegistryBudgetsPage').then((m) => m.RegistryBudgetsPage),
  { heading: 'Registry budgets' },
);
const RegistryImagePage = later(
  () => import('./screens/registry/RegistryImagePage').then((m) => m.RegistryImagePage),
  { heading: 'Image' },
);
const RegistryMirrorPage = later(
  () => import('./screens/registry/RegistryMirrorPage').then((m) => m.RegistryMirrorPage),
  { heading: 'Mirror of upstream images' },
);
const RegistryReplacePage = later(
  () =>
    import('./screens/registry/RegistryReplacePage').then((m) => m.RegistryReplacePage),
  { heading: 'Replace an image' },
);
const ImageDetail = later(
  () => import('./screens/images/ImageDetail').then((m) => m.ImageDetail),
  { heading: 'Image' },
);
const RepositoriesList = later(() =>
  import('./screens/repositories/Repositories').then((m) => m.RepositoriesList),
);
const RepositoryDetail = later(
  () => import('./screens/repositories/Repositories').then((m) => m.RepositoryDetail),
  { heading: 'Repository' },
);
const AddMachinePage = onDemand(() => loadWizards().then((m) => m.AddMachinePage), {
  heading: 'Add a machine',
});
const GetReadyPage = onDemand(() => loadWizards().then((m) => m.GetReadyPage), {
  heading: 'Get this machine ready',
});
const MachineRestartPage = onDemand(
  () => loadWizards().then((m) => m.MachineRestartPage),
  { heading: 'Restart the service' },
);
const TrayLinkPage = later(() => import('./auth/TrayLink').then((m) => m.TrayLinkPage), {
  heading: 'Link this tray',
});
const ConfigApplyPage = onDemand(() => loadSettings().then((m) => m.ConfigApplyPage), {
  heading: 'Apply a config file',
});
// Nested in Setup, whose h1 is the page's: the fallback draws no heading of its own (one h1).
const ChangePoolPage = onDemand(() => loadWizards().then((m) => m.ChangePoolWizard), {
  loading: 'Loading',
});
const PoolRenamePage = onDemand(() => loadWizards().then((m) => m.PoolRenamePage), {
  heading: 'Rename the pool',
});
const TurnOnPoolPage = onDemand(() => loadWizards().then((m) => m.TurnOnPoolPage), {
  heading: 'Turn on the pool',
});
const AddRunnersPage = onDemand(() => loadWizards().then((m) => m.AddRunnersPage), {
  heading: 'Add runners',
});
const RunnerPage = later(
  () => import('./screens/runners/RunnerPage').then((m) => m.RunnerPage),
  { heading: 'Runner' },
);
const SetupEntry = onDemand(() => loadWizards().then((m) => m.SetupEntry), {
  loading: 'Loading the page',
});
const UpdateCompactPage = onDemand(
  () => loadSettings().then((m) => m.UpdateCompactPage),
  { heading: 'Update', compact: true },
);
const UpdateReviewPage = onDemand(() => loadSettings().then((m) => m.UpdateReviewPage), {
  heading: (params) =>
    params.get('kind') === 'restart' ? 'Restart the service' : 'Update',
});
const AgentInstallersImportPage = onDemand(
  () => loadSettings().then((m) => m.AgentInstallersImportPage),
  { heading: 'Import agent installers' },
);
// Settings loads on demand as one chunk (web-console R6.14).
const SettingsLayout = onDemand(() => loadSettings().then((m) => m.SettingsLayout), {
  heading: 'Settings',
});
const AccessTab = onDemand(() => loadSettings().then((m) => m.AccessTab), {
  loading: 'Loading',
});
const RepositoriesTab = onDemand(() => loadSettings().then((m) => m.RepositoriesTab), {
  loading: 'Loading',
});
const ConsoleTab = onDemand(() => loadSettings().then((m) => m.ConsoleTab), {
  loading: 'Loading',
});
const ThemesTab = onDemand(() => loadSettings().then((m) => m.ThemesTab), {
  loading: 'Loading',
});
const NetworkingTab = onDemand(() => loadSettings().then((m) => m.NetworkingTab), {
  loading: 'Loading',
});
const UpdatesTab = onDemand(() => loadSettings().then((m) => m.UpdatesTab), {
  loading: 'Loading',
});
const DataTab = onDemand(() => loadSettings().then((m) => m.DataTab), {
  loading: 'Loading',
});
const AuditTab = onDemand(() => loadSettings().then((m) => m.AuditTab), {
  loading: 'Loading',
});
const OldSettingsAddress = onDemand(
  () => loadSettings().then((m) => m.OldSettingsAddress),
  { loading: 'Loading' },
);

// Help is not a first screen: its pictures load with the page, so the first JavaScript stays within its budget (R6.12).
const HelpScreen = later(() => import('./screens/help/Help').then((m) => m.HelpScreen), {
  loading: 'Loading the page',
});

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
  if (s.status === 'signed-out')
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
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
  if (s.status === 'signed-out')
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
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
  const { layout } = useLook();
  useEffect(() => applyLayoutRoot(layout), [layout]);
  return <LayoutProvider layout={layout}>{children}</LayoutProvider>;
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
                  <Route index element={<Overview />} />
                  <Route path="setup" element={<SetupLayout />}>
                    <Route path="summary" element={<SetupSummary />} />
                    <Route path="machines" element={<MachinesList />} />
                    <Route path="runners" element={<RunnersList />} />
                    <Route path="images" element={<ImagesAndCaches />} />
                    <Route path="size" element={<SizePage />} />
                    <Route path="pool" element={<RepositoriesList />} />
                    <Route path="pool/change" element={<ChangePoolPage />} />
                  </Route>
                  <Route path="config/apply" element={<ConfigApplyPage />} />
                  <Route path="tray/link" element={<TrayLinkPage />} />
                  <Route path="setup/pool/turn-on" element={<TurnOnPoolPage />} />
                  <Route path="setup/pool/rename" element={<PoolRenamePage />} />
                  <Route path="setup/pool/:owner/:name" element={<RepositoryDetail />} />
                  <Route path="setup/machines/add" element={<AddMachinePage />} />
                  <Route path="setup/machines/:id" element={<MachineDetail />} />
                  <Route
                    path="setup/machines/:id/restart"
                    element={<MachineRestartPage />}
                  />
                  <Route path="setup/machines/:id/ready" element={<GetReadyPage />} />
                  <Route path="setup/runners/add" element={<AddRunnersPage />} />
                  <Route path="setup/runners/:id" element={<RunnerPage />} />
                  <Route path="setup/images/:imageId" element={<ImageDetail />} />
                  <Route
                    path="setup/images/registry/budgets"
                    element={<RegistryBudgetsPage />}
                  />
                  <Route
                    path="setup/images/registry/mirror"
                    element={<RegistryMirrorPage />}
                  />
                  <Route
                    path="setup/images/registry/:id"
                    element={<RegistryImagePage />}
                  />
                  <Route
                    path="setup/images/registry/:id/replace"
                    element={<RegistryReplacePage />}
                  />
                  {jobsRoutes}
                  <Route path="doctor" element={<DoctorScreen />} />
                  <Route path="notices" element={<NoticesScreen />} />
                  <Route
                    path="help/*"
                    element={
                      <Suspense
                        fallback={
                          <Page>
                            <PageHeader title="Help" />
                            <Loading what="Loading Help" />
                          </Page>
                        }
                      >
                        <HelpScreen />
                      </Suspense>
                    }
                  />
                  <Route path="settings/updates/review" element={<UpdateReviewPage />} />
                  <Route
                    path="settings/updates/agent-installers/import"
                    element={<AgentInstallersImportPage />}
                  />
                  <Route path="settings" element={<SettingsLayout />}>
                    <Route index element={<Navigate to="access" replace />} />
                    <Route path="access" element={<AccessTab />} />
                    <Route path="repositories" element={<RepositoriesTab />} />
                    <Route path="console" element={<ConsoleTab />} />
                    <Route path="themes" element={<ThemesTab />} />
                    <Route path="networking" element={<NetworkingTab />} />
                    <Route path="updates" element={<UpdatesTab />} />
                    <Route path="data" element={<DataTab />} />
                    <Route path="audit" element={<AuditTab />} />
                    <Route path="users" element={<OldSettingsAddress old="users" />} />
                    <Route path="app" element={<OldSettingsAddress old="app" />} />
                    <Route
                      path="budgets"
                      element={<OldSettingsAddress old="budgets" />}
                    />
                    <Route
                      path="appearance"
                      element={<OldSettingsAddress old="appearance" />}
                    />
                    <Route
                      path="notifications"
                      element={<OldSettingsAddress old="notifications" />}
                    />
                    <Route
                      path="network"
                      element={<OldSettingsAddress old="network" />}
                    />
                    <Route
                      path="metrics"
                      element={<OldSettingsAddress old="metrics" />}
                    />
                    <Route
                      path="retention"
                      element={<OldSettingsAddress old="retention" />}
                    />
                    <Route
                      path="backups"
                      element={<OldSettingsAddress old="backups" />}
                    />
                    <Route path="export" element={<OldSettingsAddress old="export" />} />
                  </Route>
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
