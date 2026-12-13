// CRSP732 (WP-A; prototype `VisualBody`): the layout's own picture of the pool, drawn under the Runs and Jobs lists when
// the View switch says so. It is the body of the old Pool > visual page (CRSP724 retires that page and its address): the
// same live data (`overview`, `machines`, finished jobs, `timeline`) feed the shared `@crsp/ui/visuals`; only the
// addresses it links to are the new ones (`paths.ts`). Nothing is drawn from demo data. CRSP770: no freshness line of
// its own (the page's title line carries the live mark); the view row picks the visual's view.
import {
  Empty,
  Loading,
  Message,
  TextLink,
  useNow,
  type OverviewScreenData,
} from '@crsp/ui';
import { type LayoutVisual, type VisualPool, type VisualProps } from '@crsp/ui/visuals';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useMachines, useRefreshTick } from '../../../api/machines';
import { useLiveState, useVersion } from '../../../live/LiveProvider';
import { FINISHED_WINDOW_MS, visualPool } from '../../now/visualData';
import { useOverview } from '../../pool/livePool';
import { labelsInUse } from '../../pool/poolPanes';
import { withLiveLoad } from '../../pool/poolShared';
import {
  boardCounts,
  boardLanes,
  machineCard,
  nextRows,
  timelineView,
} from '../../pool/poolView';
import { poolCounts } from '../../pool/poolWords';
import { JOBS_TIMELINE, MACHINE_ADD_PATH, machinePath, runPath } from './paths';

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

/** LOOK276 (D512): the filter line of Runs (repository, machine, runner) narrows what a picture draws. */
export interface WhereFilter {
  repo?: string | undefined;
  machine?: string | undefined;
  runner?: string | undefined;
}

const keeps = (w: WhereFilter | undefined) => (j: Job) =>
  (!w?.repo || j.repository === w.repo) &&
  (!w?.machine || j.machine_id === w.machine) &&
  (!w?.runner || j.runner_name === w.runner);

export function VisualBody({
  visual,
  view,
  where,
  onCount,
  motion,
}: {
  /** LOOK315: the Radar's motion switches, passed to the picture. */
  motion?: VisualProps['motion'];
  where?: WhereFilter | undefined;
  /** The number of jobs the picture shows (the board: every card; the others: the jobs that wait or run). */
  onCount?: ((n: number) => void) | undefined;
  visual: LayoutVisual;
  /** CRSP770: which of the visual's own views the view row picked. */
  view?: string | undefined;
}) {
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
    const keep = keeps(where);
    const finishedJobs = (done ?? []).filter(keep);
    const shownMachines = where?.machine
      ? list.filter((m) => m.id === where.machine)
      : list;
    const o = {
      ...overview,
      running: overview.running.filter(keep),
      queued: (overview.queued ?? []).filter(keep),
    };
    o.queued_count =
      where?.repo || where?.machine || where?.runner
        ? o.queued.length
        : overview.queued_count;
    const now = visualPool(
      o,
      shownMachines.map((m) => withLiveLoad(m, o)),
      finishedJobs,
      nowMs,
      changedAt,
    );
    // The layouts name a job by its id; its page is the run's panel, so the run comes from the jobs the view holds (LOOK350).
    const runOf = new Map<number, number>(
      [...o.running, ...o.queued, ...finishedJobs].map((j) => [j.id, j.run_id]),
    );
    const jobPath = (id: number): string => {
      const run = runOf.get(id);
      return run === undefined ? JOBS_TIMELINE : runPath(run, id);
    };
    const past = seen.current.filter((p) => p.nowMs < nowMs && nowMs - p.nowMs < 60_000);
    const history = [...past, now];
    seen.current = history;
    return {
      pool: { ...now, history },
      data: overviewViewOf(
        o,
        shownMachines,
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
  }, [
    overview,
    list,
    done,
    names,
    tl,
    nowMs,
    changedAt,
    where?.repo,
    where?.machine,
    where?.runner,
  ]);

  const shownCount = props
    ? view === 'board'
      ? props.pool.jobs.length
      : props.data.running.length + props.data.queued.length
    : undefined;
  useEffect(() => {
    if (shownCount !== undefined) onCount?.(shownCount);
  }, [shownCount, onCount]);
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
        action={<TextLink to={MACHINE_ADD_PATH}>Add a machine</TextLink>}
      />
    );
  const V = visual.Visual;
  return (
    <Suspense fallback={<Loading what={`Loading ${visual.name}`} />}>
      <V {...props} view={view ?? visual.inner} motion={motion} />
    </Suspense>
  );
}
