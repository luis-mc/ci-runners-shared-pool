// The shell of every signed-in screen (web-console 4.0, R5.3): header, top menu, banner slot, activity strip,
// command palette, shortcut list and the session-ended dialog.
import { useNarrow } from './useNarrow';
import {
  ActivityStrip,
  BannerSlot,
  Cluster,
  Dialog,
  Header,
  Message,
  ArrowNavigation,
  SearchList,
  KeyHints,
  LinkButton,
  ShortcutTable,
  Status,
  TextLink,
  TopMenu,
  TopMenuButton,
  UserMenu,
  useLayout,
  formatAgo,
  formatDateTime,
  useMenuPlacement,
  useNow,
  formatTime,
  type ActivityJob,
  type FramePlace,
  type FrameTrailStep,
  type NavItem,
} from '@crsp/ui';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../api/api';
import { setupSteps } from '../api/setupSteps';
import { signInUrl, useSession } from '../auth/session';
import { useMachines, useRefreshTick } from '../api/machines';
import { useUpdate } from './UpdateBannerHost';
import { UpdateLine } from './UpdateLine';
import { useNewBuild } from './useNewBuild';
import {
  useLiveSelect,
  useLiveState,
  useLiveStore,
  useVersion,
} from '../live/LiveProvider';
import { attentionOf } from './attention';
import { wipingLabel } from '../screens/images/labels';
import { allRepositories } from '../screens/repositories/plans';
import { AppGoneBanner } from '../screens/pool/poolShared';
import { areasWithPages } from './areaPages';
import { analyticsArea } from './areas/analytics';
import { doctorArea } from './areas/doctor';
import { helpArea } from './areas/help';
import {
  MACHINE_ADD_PATH,
  REPOSITORIES_PATH,
  RUNNER_ADD_PATH,
  machinePath,
  repositoryPath,
  runnerPath,
} from '../screens/crsp/common/paths';
import { crspArea } from './areas/crsp';
import { poolArea } from './areas/pool';
import { AreaTabs, areaHere, pageHere } from './AreaTabs';
import { CrumbContext, type Crumb } from './pageCrumbs';
import { settingsArea } from './areas/settings';
import { setupArea } from './areas/setup';
import { RunnerProblemBanner, runnerProblems } from './RunnerProblems';
import { NeedsYou, useNeedsCount } from './NeedsCount';
import { READY_WORDS, usePoolReady } from './PoolReady';
import { useAutoDoctor } from './AutoDoctor';
import { KEY_HINTS, SHORTCUTS, handleKey, isMac } from './shortcuts';

/** The first first-run step that is still to do, in the words of the setup page; none when all are done. */
export function firstOpenStep(setup: Schemas['SetupState']): string | undefined {
  const steps = setupSteps(setup);
  if (steps.connect_github === 'todo') return 'connect GitHub';
  if (steps.first_machine === 'todo') return 'add the first machine';
  if (steps.first_repository === 'todo') return 'turn on the first repository';
  return undefined;
}

/** The first repository counts as done when any repository has the pool on, whatever the setup answer says. */
export function withFirstRepository(
  setup: Schemas['SetupState'],
  anyPoolOn: boolean,
): Schemas['SetupState'] {
  const steps = setupSteps(setup);
  if (!anyPoolOn || steps.first_repository === 'done') return setup;
  return { ...setup, steps: { ...steps, first_repository: 'done' } };
}

/**
 * The areas: a row on a wide screen; on a phone one Menu button that opens the list (UX-15, UX-16). A layout that
 * stands the menu in a rail (CRSP509, `useMenuPlacement`) gets the rail menu at every width: it has its own Menu
 * button on a phone. A layout that numbers its menu (Bulletin, CRSP511) passes `numberKeys`.
 */
function AreaMenu({
  areas,
  numberKeys = false,
}: {
  areas: readonly NavItem[];
  numberKeys?: boolean;
}) {
  const narrow = useNarrow();
  const placement = useMenuPlacement();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  if (!narrow || placement === 'rail')
    return <TopMenu items={areas} numberKeys={numberKeys} />;
  const here = areaOf(pathname, areas);
  return (
    <>
      <TopMenuButton
        open={open}
        here={here?.label ?? 'Areas'}
        onToggle={() => setOpen((o) => !o)}
      />
      {open ? <TopMenu items={areas} numberKeys={numberKeys} /> : null}
    </>
  );
}

// The sub-pages are the sections each area shows as tabs; only a rail menu draws them, under the open area (D161).
export const AREAS: readonly NavItem[] = [
  crspArea,
  poolArea,
  setupArea,
  doctorArea,
  analyticsArea,
  settingsArea,
  helpArea,
];

/** The area an address belongs to: `/` is CRSP, the overview (the console opens on it); else the area whose address or page it is in. */
function areaOf(
  pathname: string,
  areas: readonly NavItem[] = AREAS,
): NavItem | undefined {
  if (pathname === '/') return areas[0];
  return (
    areaHere(pathname, areas) ??
    areas.find((a) => pathname === a.to || pathname.startsWith(`${a.to}/`))
  );
}

/** A segment of an address as words: `add-machine` reads "Add machine" (CRSP511, the place bar of a layout). */
function segmentWords(segment: string): string {
  const words = decodeURIComponent(segment).replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Address words that only group the pages below them: they are not pages, so the trail has no step for them. */
const GROUP_PATHS = new Set(['/runs/checks', '/analytics/finding']);
/** What a name or id under a page is called, as the page says it ("Run 100"); only an id in numbers takes it. */
const ID_WORDS: Record<string, string> = {
  '/runs': 'Run ',
  '/jobs': 'Job ',
  '/runs/checks': 'Checks of ',
};
/** Pages whose last address part is a verb, not a name: `/pool/machines/:id/restart` and its kin (by the page's own title). */
const PAGE_WORDS: Record<string, string> = {
  '/pool/machines/:id/restart': 'Restart the service',
  '/pool/machines/:id/ready': 'Get this machine ready',
  '/pool/shared/registry/:id/replace': 'Replace an image',
  '/analytics/finding/:id/change': 'Review the change',
};

/**
 * Where a page is (`FramePlace`): its area, its page in the area, then each further part of the address, the last one the
 * page itself. A page that knows better words hands them up (`usePageCrumbs`, `pageCrumbs.tsx`).
 * `nameOf` turns an id in the address into the name a person knows (a machine id into its name); the address keeps the id.
 */
export function placeOf(
  pathname: string,
  nameOf: (segment: string, parent: string) => string | undefined = () => undefined,
): FramePlace {
  const area = areaOf(pathname);
  if (!area) return { trail: [], path: pathname };
  const page = pageHere(pathname, area);
  const trail: FrameTrailStep[] = [{ label: area.label, to: area.to }];
  let at = area.to;
  if (page) {
    trail.push({ label: page.label, to: page.to });
    at = page.to;
  }
  const rest = (pathname === '/' ? '' : pathname)
    .slice(at.length)
    .split('/')
    .filter((s) => s !== '');
  let owner: string | undefined;
  rest.forEach((s, i) => {
    const parent = at;
    at += `/${s}`;
    // A word that only groups the pages below it (checks/abc, finding/abc) is not a page: no step of its own (CRSP715).
    if (GROUP_PATHS.has(at) && i < rest.length - 1) return;
    const id = decodeURIComponent(s);
    // A repository is two parts of the address, owner and name: one step, `owner/name`.
    if (
      parent === '/pool/repositories' &&
      i < rest.length - 1 &&
      !PAGE_WORDS[`${parent}/${id}`]
    ) {
      owner = id;
      return;
    }
    const verb = PAGE_WORDS[`${at.split('/').slice(0, -2).join('/')}/:id/${id}`];
    const idWord =
      /^\d+$/.test(id) || parent === '/runs/checks' ? ID_WORDS[parent] : undefined;
    const label =
      verb ??
      (owner !== undefined
        ? `${owner}/${id}`
        : idWord !== undefined
          ? `${idWord}${id}`
          : i === 0 && !page
            ? segmentWords(s)
            : (nameOf(id, parent) ?? id));
    owner = undefined;
    const prev = trail[trail.length - 1];
    // A page named as its area or as the step above ("Runs" in "Runs") is said once, and the step links to the deeper page.
    if (prev && prev.label.toLowerCase() === label.toLowerCase()) {
      trail[trail.length - 1] = { label, to: at };
      return;
    }
    trail.push({ label, to: at });
  });
  const last = trail[trail.length - 1];
  if (last) trail[trail.length - 1] = { label: last.label };
  return { trail, path: pathname };
}

interface Command {
  id: string;
  label: string;
  hint?: string;
  to: string;
}

/** Pool status as a word, a glyph and a colour (UX-58). */
function PoolStatus() {
  const pool = usePoolReady();
  useAutoDoctor(pool);
  // The same list the Machines page reads (UX-19): one source of truth.
  const { result, reconnecting } = useMachines();
  const machines =
    result.state === 'loading' ? undefined : (result.data?.items ?? undefined);
  // A restart is its own state, not "no machines" (CORE-3, UX-6, UX-29).
  if (reconnecting) return <Status kind="waiting" word="reconnecting" />;
  if (!machines) return <Status kind="waiting" word="reading" />;
  if (machines.length === 0) return <Status kind="waiting" word="no machines" />;
  // Online is the heartbeat (machines R5.62, R5.83): a machine that is not taking jobs is still online. Whether it
  // takes jobs is said by its own state word (UX-58), never by this count.
  const online = machines.filter((m) => m.online).length;
  if (online === 0) return <Status kind="failed" word="machines offline" />;
  // A machine that is online can still have no usable runner (its container engine is down): say it, and link to why.
  if (pool && pool.total > 0 && pool.ready < pool.total)
    return (
      <Cluster>
        <Status
          kind={pool.ready === 0 ? 'failed' : 'waiting'}
          word={READY_WORDS.count(pool)}
        />
        <LinkButton to="/doctor">{READY_WORDS.fix}</LinkButton>
      </Cluster>
    );
  // "2 of 3 machines online, 1 draining." (Q-N8, LOOK176): a machine that finishes its jobs and takes no new ones is said.
  const draining = machines.filter((m) => m.online && m.state === 'draining').length;
  return (
    <Status
      kind="ok"
      word={`${online} of ${machines.length} ${machines.length === 1 ? 'machine' : 'machines'} online${draining > 0 ? `, ${draining} draining` : ''}.`}
    />
  );
}

function LiveState() {
  // Only a paused stream shows its age, so a live one does not render again for every event (CRSP290).
  const live = useLiveSelect((s) => ({
    status: s.status,
    lastEventAt: s.status === 'paused' ? s.lastEventAt : undefined,
  }));
  const now = useNow();
  if (live.status === 'live') return <Status kind="ok" word="live updates" />;
  if (live.status === 'connecting') return <Status kind="waiting" word="connecting" />;
  return (
    <Status
      kind="waiting"
      word={`updates paused${live.lastEventAt ? `, data from ${formatAgo(live.lastEventAt, now)}` : ''}`}
    />
  );
}

type Client = ReturnType<typeof useClient>;
type Session = ReturnType<typeof useSession>;

/** The runners and repositories the palette finds by name; a list that fails to load is left out. */
async function findNamed(client: Client): Promise<Command[]> {
  const [runners, repos] = await Promise.allSettled([
    unwrap(client.GET('/api/v1/runners')),
    unwrap(
      client.GET('/api/v1/github/repositories', { params: { query: { limit: 100 } } }),
    ),
  ]);
  const out: Command[] = [];
  if (runners.status === 'fulfilled')
    for (const r of runners.value.items)
      out.push({
        id: `runner:${r.id}`,
        label: r.name,
        hint: 'runner',
        to: runnerPath(r.id),
      });
  if (repos.status === 'fulfilled')
    for (const r of repos.value.items)
      out.push({
        id: `repo:${r.id}`,
        label: r.full_name,
        hint: 'repository',
        to: repositoryPath(`${r.owner}/${r.name}`),
      });
  return out;
}

/** What the palette and a layout's command line list: the areas, the machines, what was found by name, then the commands the role may run. */
function paletteItems(
  machines: readonly { id: string; name: string }[],
  found: readonly Command[],
  session: Session,
): Command[] {
  const items: Command[] = AREAS.map((a) => ({
    id: `area:${a.to}`,
    label: a.label,
    hint: 'area',
    to: a.to,
  }));
  for (const m of machines)
    items.push({
      id: `machine:${m.id}`,
      label: m.name,
      hint: 'machine',
      to: machinePath(m.id),
    });
  items.push(...found);
  if (session.can('admin')) {
    items.push(
      {
        id: 'cmd:add-machine',
        label: 'Add a machine',
        hint: 'command',
        to: MACHINE_ADD_PATH,
      },
      {
        id: 'cmd:add-runners',
        label: 'Add runners',
        hint: 'command',
        to: RUNNER_ADD_PATH,
      },
      {
        id: 'cmd:pool-on',
        label: 'Turn on the pool',
        hint: 'command',
        to: REPOSITORIES_PATH,
      },
    );
  }
  if (session.can('owner'))
    items.push({
      id: 'cmd:users',
      label: 'Add a user',
      hint: 'command',
      to: '/settings/users',
    });
  return items;
}

/** "Data as of 2026-11-29 14:32": when the data on screen arrived (the last live event, else the page's own load). The
 * header shows it where the layout asks for it (`FrameExtras.headerFacts`, Bulletin). */
function DataAsOfDate() {
  const lastEventAt = useLiveSelect((s) => s.lastEventAt);
  const [loaded] = useState(() => Date.now());
  return <>{`Data as of ${formatDateTime(lastEventAt ?? loaded)}`}</>;
}

function Palette({ onClose }: { onClose: () => void }) {
  const session = useSession();
  const client = useClient();
  const navigate = useNavigate();
  const live = useLiveState();
  const [found, setFound] = useState<Command[]>([]);

  useEffect(() => {
    let on = true;
    void findNamed(client).then((out) => on && setFound(out));
    return () => {
      on = false;
    };
  }, [client]);

  const all = useMemo(
    () => paletteItems(live.overview?.machines ?? [], found, session),
    [live.overview, found, session],
  );

  const go = (id: string) => {
    const hit = all.find((i) => i.id === id);
    if (hit) {
      onClose();
      void navigate(hit.to);
    }
  };

  // Focus starts in the search box: the user opened the palette to type (UX-35, UX-57).
  return (
    <Dialog title="Commands" onClose={onClose} initialFocus="first">
      <SearchList
        items={all}
        onPick={go}
        label="Search areas, items and commands"
        empty="Nothing matches. Clear the search to see every area."
        autoFocus
      />
    </Dialog>
  );
}

/** When the data on screen is from: the last event of the live stream. Only this part draws again when one arrives. */
function DataAsOf() {
  const at = useLiveSelect((s) => s.lastEventAt);
  if (at === undefined) return null;
  return (
    <>
      Data as of <b>{formatTime(at)}</b>
    </>
  );
}

export function AppShell({ children }: { children?: ReactNode }) {
  // The window comes from the chosen layout (CRSP467); Terminal until another is chosen.
  const { Frame, numberKeys } = useLayout();
  // Needs you shows in the header of every layout and links to Doctor (Q-N9, LOOK176).
  const needs = useNeedsCount(true);
  // The console opens on `/`, which is CRSP: its item is the open one there (and links to `/`).
  const atRoot = useLocation().pathname === '/';
  const areas = useMemo(
    () =>
      areasWithPages(AREAS).map((a) =>
        atRoot && a.to === crspArea.to ? { ...a, to: '/', end: true } : a,
      ),
    [atRoot],
  );
  const session = useSession();
  const live = useLiveSelect((s) => ({ progress: s.progress, status: s.status }));
  const queued = useLiveSelect((s) => s.overview?.queued);
  const navigate = useNavigate();
  const location = useLocation();
  // A page may hand its own trail up (`usePageCrumbs`); the address is the default (CRSP715).
  const [crumbs, setCrumbs] = useState<readonly Crumb[] | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signingInAgain, setSigningInAgain] = useState(false);
  const [setup, setSetup] = useState<Schemas['SetupState'] | undefined>(undefined);
  const client = useClient();
  // The machines list is the one the header reads (UX-19); a runner service that did not start shows on it.
  const machineList = useMachines();
  // The place bar names a machine as a person knows it, not by its id (the address keeps the id).
  const machineName = (segment: string, parent: string) =>
    parent.split('/').pop() === 'machines' && machineList.result.state !== 'loading'
      ? machineList.result.data?.items.find((m) => m.id === segment)?.name
      : undefined;
  // The first-run steps change when a machine joins or a repository's pool turns on.
  const machinesVersion = useVersion('machines');
  const repositoriesVersion = useVersion('repositories');
  // The banner is read again on a timer and when the tab is shown, so it clears itself after the last step.
  const refresh = useRefreshTick();
  // Now says in one line while a repository runs on GitHub-hosted runners (github-integration R5.44, Q-X3).
  const [hosted, setHosted] = useState(0);
  const onNow = ['/', '/overview'].includes(location.pathname);
  useEffect(() => {
    if (!onNow) return;
    let on = true;
    const read = () =>
      allRepositories(client, { pool: 'on' })
        .then(
          (r) =>
            on && setHosted(r.items.filter((x) => x.routing?.where === 'hosted').length),
        )
        .catch(() => undefined);
    void read();
    const t = setInterval(() => void read(), 30_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [client, onNow]);
  useEffect(() => {
    let on = true;
    unwrap(client.GET('/api/v1/setup'))
      .then(async (s) => {
        if (setupSteps(s).first_repository !== 'todo') return s;
        // Ask the repository list too: a repository with the pool on is the first repository.
        const on = await unwrap(
          client.GET('/api/v1/github/repositories', {
            params: { query: { pool: 'on', limit: 1 } },
          }),
        )
          .then((r) => r.items.length > 0)
          .catch(() => false);
        return withFirstRepository(s, on);
      })
      .then((s) => on && setSetup(s))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [client, machinesVersion, repositoriesVersion, location.pathname, refresh]);

  // Layout effect: the listener is on before the first paint, so a key pressed
  // the moment the page shows is never lost to a deferred passive effect.
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      handleKey(e, {
        openPalette: () => setPalette(true),
        openHelp: () => setHelp(true),
      });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // A layout with a command line asks for its entries when the field is focused (not for every layout, not on every render).
  const store = useLiveStore();
  const findCommands = useCallback(
    async () =>
      paletteItems(
        store.getState().overview?.machines ?? [],
        await findNamed(client),
        session,
      ),
    [store, client, session],
  );

  if (session.state.status !== 'ready') return null;
  const user = session.state.session.user;

  const jobs: ActivityJob[] = Object.values(live.progress)
    .map((ev): ActivityJob | undefined => {
      if (ev.change && ev.change.state !== 'done' && ev.change.state !== 'cancelled') {
        const waiting = ev.change.waiting_for.length;
        return {
          id: `change:${ev.change.id}`,
          label: `${ev.change.kind === 'drain' ? 'Stopping new jobs on' : 'Working on'} a machine, waiting for ${waiting} ${waiting === 1 ? 'job' : 'jobs'}`,
        };
      }
      if (ev.cache && ev.cache.state === 'wiping') {
        return { id: `cache:${ev.cache.id}`, label: wipingLabel(ev.cache) };
      }
      if (ev.plan && (ev.plan.state === 'applying' || ev.plan.state === 'planned')) {
        const done = ev.plan.steps.filter((s) => s.state === 'done').length;
        return {
          id: `plan:${ev.plan.id}`,
          label: `Applying a plan, ${done} of ${ev.plan.steps.length}`,
          value: done,
          max: ev.plan.steps.length,
        };
      }
      return undefined;
    })
    .filter((j): j is ActivityJob => j !== undefined);

  const banners: ReactNode[] = [];
  const update = useUpdate();
  const newBuild = useNewBuild(update.status?.current);
  if (newBuild) banners.push(newBuild);
  if (update.banner) banners.push(update.banner);
  banners.push(<AppGoneBanner key="app-gone" />);
  const open = setup ? firstOpenStep(setup) : undefined;
  // No first-run banner while the service restarts: its machines are not back yet, they are not missing.
  if (open && !machineList.reconnecting)
    banners.push(
      <Message
        key="first-run"
        tone="needs-you"
        action={<LinkButton to="/setup?wizard=1">Open the setup page</LinkButton>}
      >
        {`First run is not finished. Next: ${open}.`}
      </Message>,
    );
  if (onNow && hosted > 0)
    banners.push(
      <Message
        key="hosted-fallback"
        tone="needs-you"
        action={<TextLink to="/setup/repositories">Open Repositories</TextLink>}
      >
        {hosted === 1
          ? '1 repository runs on GitHub-hosted runners because no crsp machine is up.'
          : `${hosted} repositories run on GitHub-hosted runners because no crsp machine is up.`}
      </Message>,
    );
  const machineItems =
    machineList.result.state === 'loading' ? [] : (machineList.result.data?.items ?? []);
  for (const { machine, problem } of runnerProblems(machineItems))
    banners.push(
      <RunnerProblemBanner
        key={`runner-${machine.id}-${problem.service}`}
        machine={machine}
        problem={problem}
        onStarted={machineList.reload}
      />,
    );
  if (live.status === 'paused')
    banners.push(
      <Message key="live" tone="note" dismissible={false}>
        Live updates paused. The data on screen is the last that arrived. The lists ask
        again every 5 seconds, and the console reconnects by itself.
      </Message>,
    );

  return (
    <>
      <ArrowNavigation>
        <Frame
          header={
            <Header
              product="CI Runners Shared Pool"
              status={<PoolStatus />}
              live={
                <>
                  <LiveState /> <UpdateLine status={update.status} />
                </>
              }
              {...(needs ? { needs: <NeedsYou count={needs} /> } : {})}
              asOf={<DataAsOfDate />}
              role={user.role}
              paletteHint={isMac() ? 'Cmd+K' : 'Ctrl+K'}
              onPalette={() => setPalette(true)}
              menu={
                <UserMenu
                  login={user.login}
                  role={user.role}
                  busy={signingOut}
                  githubSignIn={
                    session.state.session.github_signin.state === 'active'
                      ? {
                          state: 'active',
                          expiresAt: session.state.session.github_signin.expires_at,
                        }
                      : { state: 'ended' }
                  }
                  signInAgainBusy={signingInAgain}
                  onSignInAgain={() => {
                    // Sign out first so GitHub is really asked, then come back to this page.
                    setSigningInAgain(true);
                    const back = location.pathname + location.search;
                    void session.signOut().finally(() => {
                      window.location.assign(signInUrl(back));
                    });
                  }}
                  onSignOut={() => {
                    setSigningOut(true);
                    void session.signOut().finally(() => {
                      setSigningOut(false);
                      void navigate('/sign-in');
                    });
                  }}
                />
              }
            />
          }
          menu={<AreaMenu areas={areas} numberKeys={numberKeys === true} />}
          banner={<BannerSlot>{banners.length ? banners : undefined}</BannerSlot>}
          attention={attentionOf(machineItems, queued ?? [])}
          strip={<ActivityStrip jobs={jobs} />}
          hints={<KeyHints items={KEY_HINTS} />}
          areas={areas}
          asOf={<DataAsOf />}
          commands={findCommands}
          place={
            crumbs
              ? {
                  trail: crumbs.map((c, i) =>
                    i === crumbs.length - 1
                      ? { label: c.label }
                      : c.to
                        ? { label: c.label, to: c.to }
                        : { label: c.label },
                  ),
                  path: location.pathname,
                }
              : placeOf(location.pathname, machineName)
          }
        >
          <AreaTabs areas={areas} />
          <CrumbContext.Provider value={setCrumbs}>
            {children ?? <Outlet />}
          </CrumbContext.Provider>
        </Frame>
      </ArrowNavigation>
      {palette ? <Palette onClose={() => setPalette(false)} /> : null}
      {help ? (
        <Dialog title="Shortcuts" onClose={() => setHelp(false)}>
          <ShortcutTable items={SHORTCUTS} />
        </Dialog>
      ) : null}
      {session.ended ? (
        <Dialog
          title="Session ended"
          onClose={() => undefined}
          cancelLabel="Stay on this page"
          primary={{
            label: 'Sign in with GitHub',
            onPress: () => {
              window.location.assign(signInUrl(location.pathname + location.search));
            },
          }}
        >
          <p className="ds-text">
            Your session ended. Sign in again to go on. This page and what you typed stay
            as they are.
          </p>
          <TextLink to="/sign-in">Open the sign-in page</TextLink>
        </Dialog>
      ) : null}
    </>
  );
}
