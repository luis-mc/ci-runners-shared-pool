// Pool (LOOK56): what runs, what waits and why. One row of tabs (Overview, Live, Queue Analysis, Jobs, Machines) and
// the four counts above Overview and Live (LOOK70). Nothing is configured here (Setup does that). Timers of
// the section count every second in the browser (R5.150); when the stream drops the screens poll and the shell banner
// says "Live updates paused" until it is back.
import {
  ClockProvider,
  LiveText,
  Page,
  PageHeader,
  StatGrid,
  StatTile,
  Tabs,
  useLayout,
  type PoolTab,
  type PoolTemplateProps,
} from '@crsp/ui';
import type { ComponentType, ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMachines } from '../../api/machines';
import { useLiveState } from '../../live/LiveProvider';
import { overviewData, useOverviewExtras, withLiveLoad } from '../overview/Overview';
import { boardCounts, boardLanes, machineCard } from '../overview/overviewView';
import { poolCounts, poolCountsSentence } from './poolWords';

export const POOL_TABS = [
  { id: 'overview', label: 'Overview', to: '/pool' },
  { id: 'live', label: 'Live', to: '/pool/live' },
  { id: 'queue', label: 'Queue Analysis', to: '/pool/queue' },
  { id: 'jobs', label: 'Jobs', to: '/pool/jobs' },
  { id: 'machines', label: 'Machines', to: '/pool/machines' },
] as const;

/** The `crsp` command of a section, under the title where the layout shows command lines (CRSP511). */
const POOL_CLI: Partial<Record<(typeof POOL_TABS)[number]['id'], string>> = {
  jobs: 'crsp job list',
  machines: 'crsp machine list',
};

const WITH_COUNTS = new Set(['overview', 'live']);

/** The four counts of the pool: Running, Starting, Queued, No runner fits. */
export function PoolCountTiles({
  counts,
}: {
  counts: ReturnType<typeof poolCounts> | undefined;
}) {
  return (
    <>
      {counts ? <LiveText text={poolCountsSentence(counts)} /> : null}
      <StatGrid>
        <StatTile
          label="Running"
          tone="ok"
          {...(counts ? { value: String(counts.running) } : {})}
          to="/pool/jobs?state=running"
          linkName="Open the running jobs"
        />
        <StatTile
          label="Starting"
          tone="info"
          {...(counts ? { value: String(counts.starting) } : {})}
          to="/pool/jobs?state=running"
          linkName="Open the jobs that are starting"
        />
        <StatTile
          label="Queued"
          tone="warn"
          {...(counts ? { value: String(counts.queued) } : {})}
          to="/pool/queue"
          linkName="Open the queue plan"
        />
        <StatTile
          label="No runner fits"
          tone="problem"
          {...(counts ? { value: String(counts.noRunner) } : {})}
          to="/pool/queue"
          linkName="Open the jobs that no runner fits"
        />
      </StatGrid>
    </>
  );
}

/** The pool as a layout's own arrangement draws it: the same tabs, counts and tab, over the live pool for the map. */
function PoolTemplated({
  Template,
  tab,
  cli,
  tabs,
  tiles,
  outlet,
  page,
}: {
  Template: ComponentType<PoolTemplateProps>;
  tab: PoolTab;
  cli: string | undefined;
  tabs: ReactNode;
  tiles: ReactNode;
  outlet: ReactNode;
  page: ReactNode;
}) {
  const live = useLiveState();
  const machines = useMachines();
  // Gate Board draws the board and the rack of the Overview tab, so it reads the repositories and the finished jobs.
  const gates = useLayout().slug === 'gates';
  const extras = useOverviewExtras(gates && tab === 'overview');
  const base = overviewData(live.overview, machines.result, live.lastEventAt);
  const o = live.overview;
  let overview = base;
  if (gates && base && o) {
    const all = [...o.running, ...(o.queued ?? [])];
    const finishedBy = new Map<string, number>();
    for (const j of extras.finished ?? [])
      finishedBy.set(j.repository, (finishedBy.get(j.repository) ?? 0) + 1);
    const lanes = boardLanes(extras.repositories ?? [], all, finishedBy);
    const list =
      machines.result.state === 'ready' ? machines.result.data.items : o.machines;
    overview = {
      ...base,
      view: {
        counts: poolCounts(o),
        board: { lanes, ...boardCounts(lanes) },
        machineCards: list.map((m) => machineCard(withLiveLoad(m, o), o.running)),
      },
    };
  }
  return (
    <Template
      title="Pool"
      lead="What runs, what waits and why. Nothing to configure here."
      data={{
        tab,
        ...(cli ? { cli } : {}),
        overview,
        ...(live.overview ? { counts: poolCounts(live.overview) } : {}),
      }}
      slots={{ tabs, tiles, outlet }}
    >
      {page}
    </Template>
  );
}

export function PoolSection() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const live = useLiveState();
  // CRSP508: a layout may arrange the section its own way, over the same tabs, counts and tab.
  const Template = useLayout().screens?.pool;
  const segment = pathname.split('/')[2] ?? '';
  const current =
    POOL_TABS.find((t) => t.id === (segment || 'overview'))?.id ?? 'overview';
  const counts = live.overview ? poolCounts(live.overview) : undefined;
  const tabs = (
    <Tabs
      label="Pool sections"
      section
      tabs={POOL_TABS}
      current={current}
      onChange={(id) => void navigate(POOL_TABS.find((t) => t.id === id)?.to ?? '/pool')}
    />
  );
  const tiles = WITH_COUNTS.has(current) ? <PoolCountTiles counts={counts} /> : null;
  const page = (
    <Page>
      <PageHeader
        title="Pool"
        lead="What runs, what waits and why. Nothing to configure here."
        cli={POOL_CLI[current]}
      />
      {tabs}
      {tiles}
      <Outlet />
    </Page>
  );
  return (
    <ClockProvider tickMs={1000}>
      {Template ? (
        <PoolTemplated
          Template={Template}
          tab={current}
          cli={POOL_CLI[current]}
          tabs={tabs}
          tiles={tiles}
          outlet={<Outlet />}
          page={page}
        />
      ) : (
        page
      )}
    </ClockProvider>
  );
}
