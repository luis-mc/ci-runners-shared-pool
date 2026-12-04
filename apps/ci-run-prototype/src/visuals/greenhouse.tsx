// LOOK120: the visual page of the greenhouse layout: machines as planters, one plant per slot (the layout's own Plant,
// 5 characters wide, stem height = job progress), the plants of waiting jobs as seeds beside the bench. Drawn inside
// shared Pane and Table parts; the Plant is decoration, the shared Status word beside it says the real state.
// The Plant part would need an export from @crsp/ui if adopted (it is exported from the layout index today).
import { Link } from 'react-router-dom';
import { Pane, Status, Table, type Column, type StatusKind } from '@crsp/ui';
import { Plant, plantOfJob } from '../../../../packages/ui/src/layouts/greenhouse/Plant';
import type { SimJob } from '../pool';
import type { LayoutVisual, VisualProps } from './types';

const KIND: Record<SimJob['state'], StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
};
const PLANT = {
  waiting: 'queued',
  running: 'running',
  passed: 'succeeded',
  failed: 'failed',
} as const;

interface Row {
  key: string;
  job?: SimJob | undefined;
  slot: number;
}

function GreenhouseVisual({ pool, jobPath, machinePath }: VisualProps) {
  const jobOf = (id?: number) => pool.jobs.find((j) => j.id === id);
  const waiting = pool.jobs.filter((j) => j.state === 'waiting');
  const columns = (): Column<Row>[] => [
    {
      id: 'plant',
      header: 'Plant',
      cell: (r) => (
        <Plant
          kind={r.job ? plantOfJob(PLANT[r.job.state]) : 'free'}
          progress={r.job?.progress ?? null}
        />
      ),
    },
    { id: 'slot', header: 'Slot', cell: (r) => String(r.slot) },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (r) =>
        r.job ? (
          <Link className="ds-link" to={jobPath(r.job.id)}>
            {r.job.name}
          </Link>
        ) : (
          'Free'
        ),
    },
    {
      id: 'state',
      header: 'State',
      cell: (r) => (r.job ? <Status kind={KIND[r.job.state]} word={r.job.state} /> : ''),
    },
    {
      id: 'line',
      header: 'Now',
      secondary: true,
      grow: 3,
      cell: (r) => r.job?.line ?? '',
    },
  ];
  return (
    <>
      {pool.machines.map((m) => (
        <Pane key={m.id} title={m.name} to={machinePath(m.id)} machine>
          <Table<Row>
            caption={`Slots of ${m.name}`}
            columns={columns()}
            rows={m.slots.map((s) => ({
              key: `${m.id}-${s.n}`,
              slot: s.n,
              job: jobOf(s.jobId),
            }))}
            rowKey={(r) => r.key}
          />
        </Pane>
      ))}
      <Pane title="Seeds" count={waiting.length}>
        <Table<Row>
          caption="Jobs waiting for a slot"
          columns={columns().filter((c) => c.id !== 'slot')}
          rows={waiting.map((j) => ({ key: String(j.id), slot: 0, job: j }))}
          rowKey={(r) => r.key}
        />
      </Pane>
    </>
  );
}

export const visual: LayoutVisual = {
  name: 'Planters',
  path: 'planters',
  lead: 'Each machine is a planter and each slot a plant: it grows with the job, blooms when it passes and wilts when it fails. Waiting jobs are seeds.',
  plain: undefined,
  Component: GreenhouseVisual,
};
