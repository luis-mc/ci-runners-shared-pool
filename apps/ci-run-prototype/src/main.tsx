// LOOK119 review prototype: the CI-run path (Now, Run, Job, Machine). LOOK120: in any of the 16 layouts
// (`?layout=<slug>`, default Radar) with its default theme, and a page for the layout's own visual (Pool > <visual>).
// The window is the layout's Frame from the registry, as the console mounts it; the parts are @crsp/ui shared parts.
// Demo data only; it never calls a controller.
import { StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  Breadcrumbs,
  Header,
  KeyHintsProvider,
  LayoutProvider,
  Tabs,
  TopMenu,
  TextLink,
  PhoneMenu,
  usePhone,
  useLayout,
  useMenuPlacement,
  type LayoutInfo,
  type NavItem,
} from '@crsp/ui';
import '@crsp/ui/ui.css';
import '@crsp/ui/radar-font.css';
import '@crsp/ui/mission-font.css';
import './proto.css';
import { JobScreen, RunScreen } from './screens';
import { CrumbContext, type Crumb } from './crumbs207';
import {
  AddMachineScreen,
  AddRunnersScreen,
  MachineSetupScreen,
  RepoSetupScreen,
  SizesScreen,
} from './setup6';
import { DoctorScreen } from './doctor214';
import { ServiceBanner } from './ui6';
import { DEMO_OPEN } from './demo';
import { serviceOf, useStore } from './store';
import { NotFoundScreen, RepositoriesScreen } from './elements9';
import { OldSharedRedirect, RegistryRedirect } from './services217';
import { OldRunnerRedirect } from './objectactions';
import { CloudPageScreen, GithubAppScreen, ImagesScreen } from './pages217';
import {
  AnalyticsScreen,
  ChartsScreen,
  CompareScreen,
  ElsewhereScreen,
  SavingsScreen,
  SuggestionScreen,
  SuggestionsScreen,
} from './analytics215';
import { AuditScreen, SettingsScreen } from './settings215';
import { HelpScreen } from './help214';
import {
  Checks7Screen,
  Failures7Screen,
  Job7Screen,
  Notices7Screen,
  Run7Screen,
  Runs7Entry,
} from './runs7';
import { VISUALS } from './visuals';
import { SimProvider } from './sim';
import { ProtoDumpProbe } from './protodump';
import { applyChosenLook, loadedLayout } from './look';
import {
  JOBS_HISTORY,
  JOBS_ISSUES,
  JOBS_LIVE,
  JobsScreen,
  REPOSITORIES_HISTORY,
  REPOSITORIES_LIVE,
  RUNNERS_PATH,
  RUNS_HISTORY,
  RUNS_LIVE,
  RepositoriesHistoryScreen,
  RepositoriesLiveScreen,
  RunsHistoryScreen,
  RunsLiveScreen,
} from './reporting11';
import {
  MACHINES_DEFAULTS_PATH,
  MACHINES_ISSUES_PATH,
  RUNNERS_ADD_PATH,
  RUNNERS_ISSUES_PATH,
  SHARED_SERVICES_PATH,
  UPDATES_PATH,
} from './links';
import { APP_VERSION, MENU_WORDS } from './words';
import { SharedServicesScreen } from './shared213';
import { AddRepoWizardScreen, RemoveRepoWizardScreen } from './wizards213';
import { MachinesScreen, PoolConfigScreen, RunnersScreen } from './pool11';
import { RunnerPageScreen } from './runner12';
import { RemoveMachineScreen, RemoveRunnerScreen } from './removewizards229';
import { MACHINES_PATH } from './pool';
import {
  CLOUD_PATH,
  GITHUB_PATH,
  IMAGES_PATH,
  MACHINES_SETUP_PATH,
  POOL_PATH,
  REGISTRY_PATH,
  REPOSITORIES_PATH,
  OLD_SHARED_PATH,
  SIZES_PATH,
} from './places';
import { RESEARCH_PATH, ResearchShell } from './research/research';
import { OVERVIEW_PATH, OverviewScreen } from './overview205';
import { STATES_PATH, StatesScreen } from './states209';

const CHOSEN = applyChosenLook();
// LOOK231: the layout's own Frame, not Terminal's stand-in (see loadedLayout). Assigned before the first render.
let LAYOUT: LayoutInfo = CHOSEN;
const VISUAL = VISUALS[CHOSEN.slug];
/** LOOK210 (owner, 07 Dec): the menu has two levels. Pool is the reporting area (Repositories, Runs, Jobs, States); Live and
 * History are a switch inside each page, not menu pages. Setup is the management area that was called Pool (Repositories,
 * Pool configuration, Machines, Runners; its /pool/... addresses stay). A page with `end` is current at its own address only. */
type AreaPage = { to: string; label: string; end?: boolean };

const POOL_PAGES: readonly AreaPage[] = [
  { to: REPOSITORIES_LIVE, label: 'Repositories' },
  { to: RUNS_LIVE, label: 'Runs' },
  { to: JOBS_LIVE, label: 'Jobs' },
  // LOOK209: every state of a run and a job with a real example.
];

const SETUP_PAGES: readonly AreaPage[] = [
  { to: REPOSITORIES_PATH, label: 'Repositories' },
  { to: POOL_PATH, label: 'Pool configuration' },
  { to: MACHINES_PATH, label: 'Machines' },
  { to: RUNNERS_PATH, label: 'Runners' },
  // LOOK213 (D324): Shared services is Setup's fifth tab.
  { to: SHARED_SERVICES_PATH, label: 'Shared services' },
];

const ANALYTICS_PAGES: readonly AreaPage[] = [
  { to: '/analytics', label: 'Overview', end: true },
  { to: '/analytics/suggestions', label: 'Suggestions' },
  { to: '/analytics/savings', label: 'Savings' },
  { to: '/analytics/compare', label: 'Compare' },
  { to: '/analytics/charts', label: 'Charts' },
  { to: '/analytics/elsewhere', label: 'Run elsewhere' },
  { to: '/analytics/failures', label: 'Run failures' },
];

const AREAS: readonly NavItem[] = [
  // LOOK205: the CRSP overview is the first area and the landing page.
  // LOOK224 (D367): `icon` is the area's slot in the phone tab bar (shared icon set); the first four have a slot, the rest are under More.
  { to: OVERVIEW_PATH, label: 'CRSP', icon: 'home' },
  // LOOK210: Pool lands on Runs (live).
  { to: REPOSITORIES_LIVE, label: 'Pool', icon: 'pool', pages: POOL_PAGES },
  { to: '/pool', label: 'Setup', icon: 'setup', pages: SETUP_PAGES },
  { to: '/doctor', label: 'Doctor', icon: 'doctor' },
  // LOOK215: Analytics has its pages as a second row, as Pool and Setup.
  { to: '/analytics', label: 'Analytics', icon: 'analytics', pages: ANALYTICS_PAGES },
  { to: '/settings', label: 'Settings' },
  { to: '/help', label: 'Help' },
];

/** The layouts whose frame draws the area's pages as its own second menu row (as `useFrameDrawsPages` in the console). */
const FRAME_DRAWS_PAGES = CHOSEN.slug === 'radar' || CHOSEN.slug === 'prompt';

/** The areas, as the console's `AreaMenu`: a row, the shared phone menu on a phone, the rail where the layout asks for it. */
function AreaMenu() {
  const { numberKeys } = useLayout();
  const phone = usePhone();
  const rail = useMenuPlacement() === 'rail';
  if (!phone || rail) return <TopMenu items={AREAS} numberKeys={numberKeys === true} />;
  // LOOK224: the More sheet keeps Commands (the same palette as the header's) and the app version.
  return (
    <PhoneMenu
      items={AREAS}
      words={MENU_WORDS}
      onCommands={() => undefined}
      footer={<TextLink to={UPDATES_PATH}>{APP_VERSION}</TextLink>}
    />
  );
}

/** The area's second row for a layout whose frame does not draw it: the shared `Tabs`, current by the address. */
function AreaTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // A rail menu (Gate Board, Mission Control) lists the area's pages under the area itself.
  const rail = useMenuPlacement() === 'rail';
  // On a phone the shared phone menu draws this row under its button.
  const phone = usePhone();
  if (FRAME_DRAWS_PAGES || rail || phone) return null;
  const area = AREAS.find(
    (a) =>
      a.pages &&
      a.pages.some((p) => pathname === p.to || pathname.startsWith(`${p.to}/`)),
  );
  if (!area?.pages) return null;
  const hit = [...area.pages]
    .filter((p) =>
      p.end ? pathname === p.to : pathname === p.to || pathname.startsWith(`${p.to}/`),
    )
    .sort((a, b) => b.to.length - a.to.length)[0];
  // A run or a job page belongs to the area's first page (Live).
  const current = hit?.to ?? area.pages[0]?.to ?? '';
  return (
    <Tabs
      label={`${area.label} sections`}
      section
      tabs={area.pages.map((p) => ({ id: p.to, label: p.label }))}
      current={current}
      onChange={(to) => void navigate(to)}
    />
  );
}

/** `/?preset=<id>` opens the element the preset is about; any other address stays where it is. */
function PresetOpen() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (DEMO_OPEN && pathname === '/') void navigate(DEMO_OPEN, { replace: true });
  }, [pathname, navigate]);
  return null;
}

function Shell() {
  const store = useStore();
  const Frame = LAYOUT.Frame;
  // LOOK207: the frame's one breadcrumb (CRSP715). A page hands its trail up (usePageCrumbs); the frame gets it as
  // `place` (Bulletin draws it itself) and, for the other layouts, it is drawn once here with the shared Breadcrumbs.
  const [crumbs, setCrumbs] = useState<readonly Crumb[] | null>(null);
  const { pathname } = useLocation();
  return (
    <Frame
      areas={AREAS}
      place={crumbs ? { trail: crumbs, path: pathname } : undefined}
      header={
        <Header
          product="CI Runners Shared Pool"
          // LOOK213 (owner, 07 Dec): the strip is gone; the app version sits top right and opens Settings, Updates.
          menu={<TextLink to={UPDATES_PATH}>{APP_VERSION}</TextLink>}
          paletteHint="Ctrl+K"
          onPalette={() => undefined}
        />
      }
      menu={<AreaMenu />}
      hints={
        <span className="p-demo">
          Prototype LOOK122, layout {CHOSEN.slug}. Demo data modelled on run #777; log
          lines are illustrative.
        </span>
      }
    >
      <PresetOpen />
      <ServiceBanner service={serviceOf(store)} />
      <AreaTabs />
      {crumbs && CHOSEN.slug !== 'bulletin' ? <Breadcrumbs trail={crumbs} /> : null}
      <CrumbContext.Provider value={setCrumbs}>
        <Routes>
          {/* LOOK205: the CRSP overview is the first screen (was LOOK198 D303: Repositories): the root address opens it. Every unknown address answers Not found. */}
          <Route
            path="/"
            element={DEMO_OPEN ? null : <Navigate to={OVERVIEW_PATH} replace />}
          />
          <Route path={OVERVIEW_PATH} element={<OverviewScreen />} />
          <Route path={REPOSITORIES_LIVE} element={<RepositoriesLiveScreen />} />
          <Route path={REPOSITORIES_HISTORY} element={<RepositoriesHistoryScreen />} />
          <Route path={RUNS_LIVE} element={<RunsLiveScreen visual={VISUAL} />} />
          <Route path={RUNS_HISTORY} element={<RunsHistoryScreen />} />
          <Route path={`${RUNS_LIVE}/:id`} element={<RunScreen />} />
          {/* LOOK216: Jobs is one page with tabs, each at its own address (Live, History, Issues). */}
          <Route path={JOBS_LIVE} element={<JobsScreen visual={VISUAL} />} />
          <Route path={JOBS_HISTORY} element={<JobsScreen visual={VISUAL} />} />
          <Route path={JOBS_ISSUES} element={<JobsScreen visual={VISUAL} />} />
          <Route path={`${JOBS_LIVE}/:id`} element={<JobScreen />} />
          {/* LOOK142: run and job pages with logs, checks, notices (runs7); ?preset=runfail|runlive|runwait|runok|checks. */}
          <Route path="/pool/runs7" element={<Runs7Entry />} />
          <Route path="/pool/runs7/notices" element={<Notices7Screen />} />
          <Route path="/pool/runs7/checks/:sha" element={<Checks7Screen />} />
          <Route path="/pool/runs7/:rid" element={<Run7Screen />} />
          <Route path="/pool/runs7/:rid/jobs/:jid" element={<Job7Screen />} />
          {/* LOOK198 (D305), LOOK210: Setup (was Pool) is the management area: Repositories, Pool configuration, Machines, Runners. */}
          <Route path="/pool" element={<Navigate to={REPOSITORIES_PATH} replace />} />
          <Route path={REPOSITORIES_PATH} element={<RepositoriesScreen />} />
          <Route path={`${REPOSITORIES_PATH}/add`} element={<AddRepoWizardScreen />} />
          <Route
            path={`${REPOSITORIES_PATH}/:owner/:name/remove`}
            element={<RemoveRepoWizardScreen />}
          />
          <Route
            path={`${REPOSITORIES_PATH}/:owner/:name`}
            element={<RepoSetupScreen />}
          />
          <Route path={POOL_PATH} element={<PoolConfigScreen />} />
          {/* LOOK216: Machines and Runners have tabs, each at its own address (List, Default settings, Issues). */}
          <Route path={MACHINES_PATH} element={<MachinesScreen />} />
          <Route path={MACHINES_DEFAULTS_PATH} element={<MachinesScreen />} />
          <Route path={MACHINES_ISSUES_PATH} element={<MachinesScreen />} />
          <Route path={`${MACHINES_PATH}/:id`} element={<MachineSetupScreen />} />
          {/* LOOK229 (D379): Remove on a machine or runner page opens its wizard at its own address. */}
          <Route path={`${MACHINES_PATH}/:id/remove`} element={<RemoveMachineScreen />} />
          <Route path={RUNNERS_PATH} element={<RunnersScreen />} />
          <Route path={RUNNERS_ISSUES_PATH} element={<RunnersScreen />} />
          <Route path={RUNNERS_ADD_PATH} element={<AddRunnersScreen />} />
          <Route
            path={`${RUNNERS_PATH}/:machine/:runner`}
            element={<RunnerPageScreen />}
          />
          <Route
            path={`${RUNNERS_PATH}/:machine/:runner/remove`}
            element={<RemoveRunnerScreen />}
          />
          <Route path={SIZES_PATH} element={<SizesScreen />} />
          <Route path={`${MACHINES_SETUP_PATH}/add`} element={<AddMachineScreen />} />
          <Route path={`${MACHINES_SETUP_PATH}/:id`} element={<MachineSetupScreen />} />
          <Route
            path={`${MACHINES_SETUP_PATH}/:id/runners/:runner`}
            element={<OldRunnerRedirect />}
          />
          {/* LOOK217 (D306): the shared services live under Setup only; the old Settings addresses redirect. */}
          <Route path={SHARED_SERVICES_PATH} element={<SharedServicesScreen />} />
          <Route path={OLD_SHARED_PATH} element={<OldSharedRedirect />} />
          <Route path={`${OLD_SHARED_PATH}/:service`} element={<OldSharedRedirect />} />
          <Route
            path="/settings/github"
            element={<Navigate to={GITHUB_PATH} replace />}
          />
          <Route path={CLOUD_PATH} element={<CloudPageScreen />} />
          <Route path={REGISTRY_PATH} element={<RegistryRedirect />} />
          <Route path={IMAGES_PATH} element={<ImagesScreen />} />
          <Route path={GITHUB_PATH} element={<GithubAppScreen />} />
          <Route path="/doctor" element={<DoctorScreen />} />
          <Route path="/analytics" element={<AnalyticsScreen />} />
          <Route path="/analytics/suggestions" element={<SuggestionsScreen />} />
          <Route path="/analytics/suggestions/:id" element={<SuggestionScreen />} />
          <Route path="/analytics/savings" element={<SavingsScreen />} />
          <Route path="/analytics/compare" element={<CompareScreen />} />
          <Route path="/analytics/charts" element={<ChartsScreen />} />
          <Route path="/analytics/elsewhere" element={<ElsewhereScreen />} />
          <Route path="/analytics/failures" element={<Failures7Screen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="/settings/audit" element={<AuditScreen />} />
          <Route path={UPDATES_PATH} element={<SettingsScreen />} />
          <Route path="/settings/:key" element={<SettingsScreen />} />
          <Route path={STATES_PATH} element={<StatesScreen />} />
          <Route path="/help" element={<HelpScreen />} />
          <Route path="/help/:topic" element={<HelpScreen />} />
          <Route path="*" element={<NotFoundScreen />} />
        </Routes>
      </CrumbContext.Provider>
    </Frame>
  );
}

/** RES22: the Review app has two areas (LOOK240: a fourth, Themes as CSS, is its own page). Prototype is the crsp console mock (every route but /research); Research is
 * the feature research with its own shell, outside the crsp frame. One thin row above everything switches. */
function ReviewApp() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const research = pathname === RESEARCH_PATH || pathname.startsWith(`${RESEARCH_PATH}/`);
  // Owner 07 Dec: the States examples are a review aid, so they sit in the Review bar as Examples, not in the crsp menu.
  const examples = pathname === STATES_PATH;
  return (
    <>
      <div className="rs-switch">
        <span className="rs-switch__name">Review app</span>
        <Tabs
          label="Review app areas"
          tabs={[
            { id: 'prototype', label: 'Prototype' },
            { id: 'research', label: 'Research' },
            { id: 'examples', label: 'Examples' },
            { id: 'themes', label: 'Themes as CSS' },
          ]}
          current={research ? 'research' : examples ? 'examples' : 'prototype'}
          onChange={(id) => {
            // LOOK240: Themes as CSS is its own page (`themes-css/index.html`), so its snapshot of main's console and
            // stylesheets load only there: a full page load, never a route of this app.
            if (id === 'themes') window.location.assign('/themes-css/');
            else
              void navigate(
                id === 'research' ? RESEARCH_PATH : id === 'examples' ? STATES_PATH : '/',
              );
          }}
        />
      </div>
      {research ? <ResearchShell /> : <Shell />}
    </>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');
LAYOUT = await loadedLayout(CHOSEN);
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <LayoutProvider layout={LAYOUT}>
        <KeyHintsProvider>
          <SimProvider>
            <ProtoDumpProbe />
            <Suspense fallback={null}>
              <ReviewApp />
            </Suspense>
          </SimProvider>
        </KeyHintsProvider>
      </LayoutProvider>
    </BrowserRouter>
  </StrictMode>,
);
