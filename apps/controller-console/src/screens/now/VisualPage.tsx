// LOOK167 (port round 1, P14): Pool > <visual name> at `/pool/<visual path>`. The page title is the layout's visual name,
// the lead says what the picture shows, the Freshness line says when the pool last changed, and the layout's own visual
// draws the live pool. Nothing is drawn from demo data: with no machine the page says so and points to Add a machine.
import {
  Empty,
  Freshness,
  Loading,
  Message,
  Page,
  PageHeader,
  TextLink,
  useLayout,
  useNow,
  type OverviewScreenData,
} from '@crsp/ui';
import { VISUALS, type LayoutVisual, type VisualPool } from '@crsp/ui/visuals';
import { Suspense, useMemo, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useMachines, useRefreshTick } from '../../api/machines';
import { useLiveState, useVersion } from '../../live/LiveProvider';
import { labelsInUse } from '../overview/OverviewPanes';
import { withLiveLoad } from '../overview/Overview';
import {
  boardCounts,
  boardLanes,
  machineCard,
  nextRows,
  timelineView,
} from '../overview/overviewView';
import { poolCounts } from '../pool/poolWords';
import { useOverview } from '../pool/useOverview';
import { NotFound } from '../Later';
import {
  FINISHED_WINDOW_MS,
  jobPath,
  machinePath,
  runPath,
  visualPool,
} from './visualData';

type Job = Schemas['Job'];

/** The console-shaped data a layout's own parts read (board lanes, machine cards, timeline), from the same live facts. */
function overviewViewOf(
  o: Schemas['Overview'],
  machines: readonly Schemas['Machine'][],
  finished: readonly Job[],
  repositories: readonly string[],
  timeline: Schemas['Timeline'] | undefined,
  nowMs: number,
  readAt: number,
): OverviewScreenData {
  const live = [...o.running, ...(o.queued ?? [])];
  const finishedBy = new Map<string, number>();
  for (const j of finished)
    finishedBy.set(j.repository, (finishedBy.get(j.repository) ?? 0) + 1);
  const lanes = boardLanes(repositories, live, finishedBy);
  const items = machines.map((m) => withLiveLoad(m, o));
  return {
    machines: items,
    running: o.running,
    queued: o.queued ?? [],
    queuedCount: o.queued_count,
    asOf: readAt,
    finished,
    repositories,
    timeline,
    view: {
      counts: poolCounts(o),
      board: { lanes, ...boardCounts(lanes) },
      nextRows: nextRows(o.queued ?? [], readAt),
      labels: labelsInUse(live),
      machineCards: items.map((m) => machineCard(m, o.running)),
      timeline: timeline ? timelineView(timeline, nowMs) : undefined,
    },
  };
}

function Body({ visual }: { visual: LayoutVisual }) {
  const client = useClient();
  const nowMs = useNow();
  const tick = useRefreshTick();
  const jobsAt = useVersion('jobs');
  const live = useLiveState();
  const { overview, failed, readAt } = useOverview();
  const machines = useMachines();
  const finished = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs', {
          params: {
            query: {
              state: 'done',
              from: new Date(Date.now() - FINISHED_WINDOW_MS).toISOString(),
              limit: 100,
            },
          },
        }),
      ).then((p) => p.items),
    [client],
    [jobsAt, tick],
  );
  const repos = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/github/repositories', { params: { query: { limit: 100 } } }),
      ).then((p) => p.items.map((r) => r.full_name)),
    [client],
  );
  const timeline = useLoad(
    () => unwrap(client.GET('/api/v1/timeline', { params: { query: {} } })),
    [client],
    [tick],
  );

  const list =
    machines.result.state === 'ready' ? machines.result.data.items : overview?.machines;
  const done = finished.result.state === 'ready' ? finished.result.data : undefined;
  const names = repos.result.state === 'ready' ? repos.result.data : undefined;
  const tl = timeline.result.state === 'ready' ? timeline.result.data : undefined;
  const changedAt = live.lastEventAt ?? readAt;
  // The pool at each second of the last minute (Pulses draws it); the console keeps no history of its own.
  const seen = useRef<VisualPool[]>([]);
  const props = useMemo(() => {
    if (!overview || !list) return undefined;
    const finishedJobs = done ?? [];
    const now = visualPool(
      overview,
      list.map((m) => withLiveLoad(m, overview)),
      finishedJobs,
      nowMs,
      changedAt,
    );
    const past = seen.current.filter((p) => p.nowMs < nowMs && nowMs - p.nowMs < 60_000);
    const history = [...past, now];
    seen.current = history;
    return {
      pool: { ...now, history },
      data: overviewViewOf(
        overview,
        list,
        finishedJobs,
        names ?? [],
        tl,
        nowMs,
        changedAt,
      ),
      jobPath,
      runPath,
      machinePath,
    };
  }, [overview, list, done, names, tl, nowMs, changedAt]);

  if (failed && !overview)
    return (
      <Message tone="problem">
        Could not load the pool. {failed} The console keeps trying.
      </Message>
    );
  if (!props) return <Loading what="Loading the pool" />;
  if (props.pool.machines.length === 0)
    return (
      <Empty
        title="No machine is in the pool yet. Add a machine so jobs have somewhere to run."
        action={<TextLink to="/setup/machines/add">Add a machine</TextLink>}
      />
    );
  const V = visual.Visual;
  return (
    <>
      <Freshness at={props.pool.clock} by="runner" />
      <Suspense fallback={<Loading what={`Loading ${visual.name}`} />}>
        <V {...props} />
      </Suspense>
    </>
  );
}

/** The page of the active layout's visual, at `/pool/:visual`. An address that is not this layout's visual is not found. */
export function VisualPage() {
  const layout = useLayout();
  const { visual: segment } = useParams();
  const visual = VISUALS[layout.slug];
  if (segment !== visual.path) return <NotFound />;
  return (
    <Page>
      <PageHeader title={visual.name} lead={visual.lead} />
      <Body visual={visual} />
    </Page>
  );
}
