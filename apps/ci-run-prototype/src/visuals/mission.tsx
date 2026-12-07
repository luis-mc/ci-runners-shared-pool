// LOOK120: Mission Control's visual: the telemetry wall: the counts as segmented numerals (the layout's own `Seg`) in
// shared panes, then the jobs over time as the shared `Timeline` in the lanes form Mission asks for (one block of thin
// slot lines per machine, the whole window fits the width). A bar opens its Job screen.
import { useNavigate } from 'react-router-dom';
import { Pane, type TimelineBarData, type TimelineRowData } from '@crsp/ui';
import { RowTimeline, lanesToGroups } from '../rowtimeline';
import { Seg } from '../../../../packages/ui/src/layouts/mission/parts';
import { msAt } from '../pool';
import type { LayoutVisual, VisualProps } from './types';

function MissionVisual({ pool, jobPath, machinePath }: VisualProps) {
  const navigate = useNavigate();
  const m = pool.machines[0];
  const running = pool.jobs.filter((j) => j.state === 'running').length;
  const waiting = pool.jobs.filter((j) => j.state === 'waiting').length;
  const failed = pool.jobs.filter((j) => j.state === 'failed').length;
  const rows: TimelineRowData[] = [
    ...(m?.slots ?? [])
      .filter((s) => pool.jobs.some((j) => j.slot === s.n))
      .map((s) => ({ key: `${m?.id}:${s.n}`, label: `slot ${s.n}`, group: m?.name })),
    { key: `${m?.id}:waiting`, label: 'waiting', group: m?.name },
  ];
  const bars: TimelineBarData[] = pool.jobs.map((j) => ({
    id: String(j.id),
    rowKey: j.slot === undefined ? `${m?.id}:waiting` : `${m?.id}:${j.slot}`,
    state:
      j.state === 'waiting'
        ? 'waiting_room'
        : j.state === 'running'
          ? 'running'
          : j.state === 'passed'
            ? 'done'
            : 'failed',
    label: j.name,
    sublabel: `#${j.runNumber}`,
    startMs: msAt(j.startedAt ?? j.queuedAt),
    endMs: j.endedAt === undefined ? undefined : msAt(j.endedAt),
    waitFromMs: msAt(j.queuedAt),
    detail: `${j.name} in ${j.repo} #${j.runNumber}: ${j.line}`,
    onOpen: () => void navigate(jobPath(j.id)),
  }));
  return (
    <>
      <div className="p-meters">
        <Pane title="Running" to={m ? machinePath(m.id) : undefined}>
          <Seg value={String(running).padStart(2, '0')} size="l" />
        </Pane>
        <Pane title="Waiting">
          <Seg value={String(waiting).padStart(2, '0')} size="l" />
        </Pane>
        <Pane title="Failed, 15 min">
          <Seg value={String(failed).padStart(2, '0')} size="l" />
        </Pane>
        <Pane
          title={`Slots busy, ${m?.name ?? ''}`}
          to={m ? machinePath(m.id) : undefined}
        >
          <Seg value={`${m?.used ?? 0}/${m?.slots.length ?? 0}`} size="l" />
        </Pane>
      </div>
      <Pane title="Jobs over time">
        <RowTimeline
          label="Jobs of the pool"
          groups={lanesToGroups(rows, bars, pool.nowMs)}
          from={pool.nowMs - 8 * 60_000}
          to={pool.nowMs + 4 * 60_000}
          now={pool.nowMs}
          tick={(x) => new Date(x).toTimeString().slice(0, 5)}
          emptyText="No job runs or waits."
          legend="Press a job to see it and open its page."
        />
      </Pane>
    </>
  );
}

export const visual: LayoutVisual = {
  name: 'Telemetry',
  path: 'telemetry',
  lead: 'The counts as big numerals, then every slot’s jobs over time in one view. Open a bar for its job.',
  Component: MissionVisual,
};
