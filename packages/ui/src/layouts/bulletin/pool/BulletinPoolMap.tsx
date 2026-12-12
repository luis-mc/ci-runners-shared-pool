// CRSP536: the Bulletin pool map, drawn by the shared PoolTree part (component 98): the gates with the number of jobs
// stopped at each, the two trees with a wire from each running job to its slot and the gate chip of each waiting job,
// the Map / Tree / Table switch, Pause (the shared live mark) and the Details pane for a picked node. The model and the
// words are this layout's; the arrangement of rows, wires, switch and pane is the shared part's.
import { useState, type ReactNode } from 'react';
import { LinkButton } from '../../../components/Button';
import { LiveProvider } from '../../../components/Live';
import {
  POOL_TREE_WORDS,
  PoolTree,
  type PoolNode,
  type PoolTreeWords,
  type PoolView,
} from '../../../components/PoolTree';
import type { OverviewScreenData, ScreenJob } from '../../registry';
import { poolMap, poolTreeData } from './mapModel';
import { MAP_WORDS as W } from './mapWords';

const TREE_WORDS: PoolTreeWords = {
  ...POOL_TREE_WORDS,
  title: W.title,
  work: W.demand,
  pool: W.supply,
};

/** LOOK276 (D512): the words of the fold under the gates and of a row that opens in place (mapWords.ts is another task's file; the orchestrator moves them there). */
const X = {
  howTitle: 'How a job finds a runner',
  openJob: 'Open job page',
  openMachine: 'Open machine page',
  run: 'Run',
  state: 'State',
  where: 'Runner',
  time: 'Time',
  waiting: 'waiting',
  runningFor: 'running',
} as const;

const secs = (n: number): string =>
  n < 60
    ? `${n} s`
    : n < 3600
      ? `${Math.floor(n / 60)} min ${n % 60} s`
      : `${Math.floor(n / 3600)} h ${Math.floor((n % 3600) / 60)} min`;

export function BulletinPoolMap({
  data,
  fixedMap = false,
  jobPath,
  machinePath,
}: {
  data: OverviewScreenData;
  /** Where a job and a machine lead: a row that opens in place carries the link. */
  jobPath?: ((id: number) => string) | undefined;
  machinePath?: ((id: string) => string) | undefined;
  /** The page picked the Map (Runs > Pool map, owner D507): the Map / Tree / Table switch is not drawn. */
  fixedMap?: boolean | undefined;
}) {
  const [view, setView] = useState<PoolView>('map');
  const map = poolMap(data);
  const { data: tree, gates } = poolTreeData(map, {
    reason: (w) => W.reasons[w] ?? w,
    slot: W.slot,
    free: W.free,
    kind: (k) => W.kind[k] ?? k,
    machines: W.machines,
    os: (o) => W.os[o] ?? o,
  });
  const jobs = new Map<number, ScreenJob>(
    [...data.queued, ...data.running, ...(data.finished ?? [])].map((j) => [j.id, j]),
  );
  const machineName = (id?: string) =>
    data.machines.find((m) => m.id === id)?.name ?? id ?? '';
  const slotJob = new Map<string, number>();
  for (const sys of map.supply)
    for (const m of sys.machines)
      for (const sl of m.slots)
        if (sl.jobId !== undefined) slotJob.set(`m:${m.id}:${sl.n}`, sl.jobId);
  const fact = (k: string, v: string) => (
    <li key={k}>
      <span className="bulletin-map__k">{k}</span> {v}
    </li>
  );
  const jobInfo = (j: ScreenJob): ReactNode => {
    const at = (t?: string) => {
      const s = t ? Math.round((data.asOf - Date.parse(t)) / 1000) : 0;
      return Number.isFinite(s) ? Math.max(0, s) : 0;
    };
    const running = j.state === 'running';
    return (
      <>
        <ul className="bulletin-map__facts">
          {fact(X.run, j.repository)}
          {fact(
            X.state,
            running
              ? (W.reasons[j.started_at ? 'running' : 'starting'] ?? '')
              : (W.reasons[j.wait_reason ?? 'unknown'] ?? j.wait_text ?? ''),
          )}
          {j.runner_name || j.machine_id
            ? fact(
                X.where,
                [j.runner_name, machineName(j.machine_id)].filter(Boolean).join(' on '),
              )
            : null}
          {fact(
            X.time,
            running
              ? `${X.runningFor} ${secs(at(j.started_at))}`
              : `${X.waiting} ${secs(at(j.queued_at))}`,
          )}
        </ul>
        {jobPath ? <LinkButton to={jobPath(j.id)}>{X.openJob}</LinkButton> : null}
      </>
    );
  };
  const info = (n: PoolNode): ReactNode => {
    const jid = n.id.startsWith('j:') ? Number(n.id.slice(2)) : slotJob.get(n.id);
    const j = jid === undefined ? undefined : jobs.get(jid);
    if (j) return jobInfo(j);
    if (n.kind === 'machine' && machinePath)
      return <LinkButton to={machinePath(n.id.slice(2))}>{X.openMachine}</LinkButton>;
    return null;
  };
  return (
    <div className="bulletin-map">
      <ol className="bulletin-map__gates" aria-label={W.gatesLabel}>
        {map.gates.map((g) => (
          <li
            key={g.key}
            data-zero={g.count === 0}
            tabIndex={0}
            title={`${W.gates[g.key].name}: ${W.gates[g.key].passes}`}
            aria-label={`${g.n} ${W.gates[g.key].name}, ${g.count}: ${W.gates[g.key].passes}`}
          >
            <span className="bulletin-map__no" aria-hidden="true">
              {g.n}
            </span>{' '}
            {W.gates[g.key].name} <strong>{g.count}</strong>
          </li>
        ))}
      </ol>
      <details className="bulletin-map__how">
        <summary>{X.howTitle}</summary>
        <ol className="bulletin-map__legend" aria-label={W.details}>
          {map.gates.map((g) => (
            <li key={g.key}>
              <span className="bulletin-map__no" aria-hidden="true">
                {g.n}
              </span>{' '}
              <strong>{W.gates[g.key].name}</strong> {W.gates[g.key].passes}
            </li>
          ))}
        </ol>
      </details>
      <div className="bulletin-map__body">
        <LiveProvider>
          <PoolTree
            data={tree}
            words={TREE_WORDS}
            wires="all"
            gates={gates}
            view={fixedMap ? 'map' : view}
            {...(jobPath || machinePath ? { info } : {})}
            bare={fixedMap}
            {...(fixedMap ? {} : { onViewChange: setView })}
          />
        </LiveProvider>
      </div>
    </div>
  );
}
