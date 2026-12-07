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
  Header,
  KeyHintsProvider,
  LayoutProvider,
  Tabs,
  TopMenu,
  TopMenuButton,
  useLayout,
  useMenuPlacement,
  type NavItem,
} from '@crsp/ui';
import '@crsp/ui/ui.css';
import '@crsp/ui/radar-font.css';
import '@crsp/ui/mission-font.css';
import './proto.css';
import { JobScreen, MachineScreen, NowScreen, RunScreen } from './screens';
import { VisualScreen } from './visual';
import {
  AddMachineScreen,
  AddRepoScreen,
  ImagesScreen,
  MachineSetupScreen,
  RepoSetupScreen,
  SizesScreen,
} from './setup6';
import { HISTORY_PATH, HistoryScreen } from './history6';
import { RUNS_PATH, RunsScreen } from './runs10';
import { DoctorScreen, problemsAt } from './doctor6';
import { HeaderNeeds, HeaderUpdate, ServiceBanner } from './ui6';
import { DEMO_OPEN, demoOn } from './demo';
import { serviceOf, useStore } from './store';
import { MachinesScreen } from './machines8';
import {
  GithubScreen,
  NotFoundScreen,
  PoolScreen,
  RepositoriesScreen,
  RunnerScreen,
  SetupIndex,
  SharedScreen,
} from './elements9';
import { CloudScreen, RegistryScreen } from './setup8';
import {
  AnalyticsScreen,
  ChartsScreen,
  CompareScreen,
  ElsewhereScreen,
  SavingsScreen,
  SuggestionScreen,
  SuggestionsScreen,
} from './analytics6';
import { AuditScreen, SettingScreen, SettingsScreen } from './settings6';
import { HelpScreen } from './help6';
import {
  Checks7Screen,
  Failures7Screen,
  Job7Screen,
  Notices7Screen,
  Run7Screen,
  Runs7Entry,
} from './runs7';
import { VISUALS } from './visuals';
import { SimProvider, useSim } from './sim';
import { clock, machinesOnline } from './data';
import { applyChosenLook } from './look';
import { MACHINES_PATH, NOW_PATH } from './pool';
import {
  CLOUD_PATH,
  GITHUB_PATH,
  IMAGES_PATH,
  MACHINES_SETUP_PATH,
  POOL_PATH,
  REGISTRY_PATH,
  REPOSITORIES_PATH,
  SHARED_PATH,
  SIZES_PATH,
} from './places';

const LAYOUT = applyChosenLook();
const VISUAL = VISUALS[LAYOUT.slug];
const VISUAL_PATH = `/pool/${VISUAL.path}`;

/** Pool's pages: Now (Run and Job live under it), the layout's visual, Machines. Each tab marks its address and all
 * under it (the shared menu's route prefix match), so Now stays marked on a run or a job. */
const POOL_PAGES = [
  { to: NOW_PATH, label: 'Now' },
  { to: HISTORY_PATH, label: 'History' },
  { to: VISUAL_PATH, label: VISUAL.name },
  { to: MACHINES_PATH, label: 'Machines' },
] as const;

/** LOOK155: Setup's three tabs. Every Setup address lives under one of them, so the tab row marks the right one. */
const SETUP_PAGES = [
  { to: REPOSITORIES_PATH, label: 'Repositories' },
  { to: POOL_PATH, label: 'Pool' },
  { to: SHARED_PATH, label: 'Shared services' },
] as const;

const AREAS: readonly NavItem[] = [
  { to: RUNS_PATH, label: 'Runs' },
  { to: '/pool', label: 'Now', pages: POOL_PAGES },
  { to: '/setup', label: 'Setup', pages: SETUP_PAGES },
  { to: '/doctor', label: 'Doctor' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/settings', label: 'Settings' },
  { to: '/help', label: 'Help' },
];

/** The layouts whose frame draws the area's pages as its own second menu row (as `useFrameDrawsPages` in the console). */
const FRAME_DRAWS_PAGES = LAYOUT.slug === 'radar' || LAYOUT.slug === 'prompt';

function useNarrow(): boolean {
  const q = '(max-width: 720px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

/** The areas, as the console's `AreaMenu`: a row, one Menu button on a phone, the rail where the layout asks for it. */
function AreaMenu() {
  const { numberKeys } = useLayout();
  const narrow = useNarrow();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const rail = useMenuPlacement() === 'rail';
  if (!narrow || rail) return <TopMenu items={AREAS} numberKeys={numberKeys === true} />;
  const here = AREAS.find((a) => pathname.startsWith(a.to));
  return (
    <>
      <TopMenuButton
        open={open}
        here={here?.label ?? 'Areas'}
        onToggle={() => setOpen((o) => !o)}
      />
      {open ? <TopMenu items={AREAS} numberKeys={numberKeys === true} /> : null}
    </>
  );
}

/** Pool's section row for a layout whose frame does not draw it: the shared `Tabs`, current by the same prefix match. */
function PoolTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // A rail menu (Gate Board, Mission Control) lists the area's pages under the area itself.
  const rail = useMenuPlacement() === 'rail';
  if (FRAME_DRAWS_PAGES || rail || !pathname.startsWith('/pool')) return null;
  const current =
    [...POOL_PAGES]
      .filter((p) => pathname === p.to || pathname.startsWith(`${p.to}/`))
      .sort((a, b) => b.to.length - a.to.length)[0]?.to ?? NOW_PATH;
  return (
    <Tabs
      label="Pool sections"
      section
      tabs={POOL_PAGES.map((p) => ({ id: p.to, label: p.label }))}
      current={current}
      onChange={(to) => void navigate(to)}
    />
  );
}

/** Setup's tab row for a layout whose frame does not draw it: the shared `Tabs`, current by the address prefix. */
function SetupTabs() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const rail = useMenuPlacement() === 'rail';
  if (FRAME_DRAWS_PAGES || rail || !pathname.startsWith('/setup')) return null;
  const current = SETUP_PAGES.find(
    (p) => pathname === p.to || pathname.startsWith(`${p.to}/`),
  )?.to;
  if (!current) return null;
  return (
    <Tabs
      label="Setup sections"
      section
      tabs={SETUP_PAGES.map((p) => ({ id: p.to, label: p.label }))}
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
  const { t } = useSim();
  const on = machinesOnline(t);
  const store = useStore();
  const needs = problemsAt(t, store).length;
  const Frame = LAYOUT.Frame;
  return (
    <Frame
      areas={AREAS}
      header={
        <Header
          product="CI Runners Shared Pool"
          status={
            <>
              {`${on.online} of ${on.all} machines online${on.draining ? `, ${on.draining} draining` : ''}. `}
              <HeaderUpdate ready={demoOn('update')} />
            </>
          }
          live={`✓ live, ${clock(t)}`}
          needs={<HeaderNeeds count={needs} />}
          paletteHint="Ctrl+K"
          onPalette={() => undefined}
        />
      }
      menu={<AreaMenu />}
      hints={
        <span className="p-demo">
          Prototype LOOK122, layout {LAYOUT.slug}. Demo data modelled on run #777; log
          lines are illustrative.
        </span>
      }
    >
      <PresetOpen />
      <ServiceBanner service={serviceOf(store)} />
      <PoolTabs />
      <SetupTabs />
      <Routes>
        {/* Runs is the first screen: the root address opens it; /pool shows Now; every other unknown address answers Not found. */}
        <Route
          path="/"
          element={DEMO_OPEN ? <NowScreen /> : <Navigate to={RUNS_PATH} replace />}
        />
        <Route path="/pool" element={<NowScreen />} />
        <Route path={NOW_PATH} element={<NowScreen />} />
        <Route path={`${NOW_PATH}/runs/:id`} element={<RunScreen />} />
        <Route path={`${NOW_PATH}/jobs/:id`} element={<JobScreen />} />
        <Route path={RUNS_PATH} element={<RunsScreen />} />
        <Route path={HISTORY_PATH} element={<HistoryScreen />} />
        {/* LOOK142: run and job pages with logs, checks, notices (runs7); ?preset=runfail|runlive|runwait|runok|checks. */}
        <Route path="/pool/runs7" element={<Runs7Entry />} />
        <Route path="/pool/runs7/notices" element={<Notices7Screen />} />
        <Route path="/pool/runs7/checks/:sha" element={<Checks7Screen />} />
        <Route path="/pool/runs7/:rid" element={<Run7Screen />} />
        <Route path="/pool/runs7/:rid/jobs/:jid" element={<Job7Screen />} />
        <Route path={VISUAL_PATH} element={<VisualScreen visual={VISUAL} />} />
        <Route path={`${MACHINES_PATH}/:id`} element={<MachineScreen />} />
        <Route path={MACHINES_PATH} element={<MachinesScreen />} />
        {/* LOOK122: Setup, Doctor, Analytics, Settings and Help, round 2 (setup6, doctor6, analytics6, settings6, help6). */}
        {/* LOOK155: Setup has three tabs, each with its own addresses; an address that is gone answers Not found. */}
        <Route path="/setup" element={<SetupIndex />} />
        <Route path={REPOSITORIES_PATH} element={<RepositoriesScreen />} />
        <Route path={`${REPOSITORIES_PATH}/add`} element={<AddRepoScreen />} />
        <Route path={`${REPOSITORIES_PATH}/:owner/:name`} element={<RepoSetupScreen />} />
        <Route path={POOL_PATH} element={<PoolScreen />} />
        <Route path={SIZES_PATH} element={<SizesScreen />} />
        <Route path={`${MACHINES_SETUP_PATH}/add`} element={<AddMachineScreen />} />
        <Route path={`${MACHINES_SETUP_PATH}/:id`} element={<MachineSetupScreen />} />
        <Route
          path={`${MACHINES_SETUP_PATH}/:id/runners/:runner`}
          element={<RunnerScreen />}
        />
        <Route path={SHARED_PATH} element={<SharedScreen />} />
        <Route path={CLOUD_PATH} element={<CloudScreen />} />
        <Route path={REGISTRY_PATH} element={<RegistryScreen />} />
        <Route path={IMAGES_PATH} element={<ImagesScreen />} />
        <Route path={GITHUB_PATH} element={<GithubScreen />} />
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
        <Route path="/settings/:key" element={<SettingScreen />} />
        <Route path="/help" element={<HelpScreen />} />
        <Route path="*" element={<NotFoundScreen />} />
      </Routes>
    </Frame>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');
createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <LayoutProvider layout={LAYOUT}>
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
