// LOOK120: the plainest fitting form, for a layout with no visual of its own: the slots of each machine (shared
// `SlotRow`) and the jobs by step (shared `StepBoard`: waiting, starting, running, finished), each job opening its Job
// screen from the detail pane. Every part is shared; the layout's CSS paints it.
import { useState } from 'react';
import { LinkButton, Pane, SlotRow, StepBoard, type StepJob } from '@crsp/ui';
import type { SimJob } from '../pool';
import type { LayoutVisual, VisualProps } from './types';

const STEP: Record<SimJob['state'], StepJob['step']> = {
  waiting: 'room',
  running: 'running',
  passed: 'finished',
  failed: 'finished',
};
const TONE: Record<SimJob['state'], StepJob['tone']> = {
  waiting: 'warn',
  running: 'info',
  passed: 'ok',
  failed: 'problem',
};

export function PlainVisual({ pool, jobPath, machinePath }: VisualProps) {
  const [sel, setSel] = useState<string | null>(null);
  const jobs: StepJob[] = pool.jobs.map((j) => ({
    id: String(j.id),
    name: j.name,
    step: STEP[j.state],
    tone: TONE[j.state],
    update: j.line,
    tag: `#${j.runNumber}`,
    facts: [
      ['Run', `${j.repo} #${j.runNumber}`],
      [
        'Where',
        j.slot
          ? `slot ${j.slot} on ${pool.machines[0]?.name ?? ''}`
          : 'not on a slot yet',
      ],
    ],
  }));
  return (
    <>
      {pool.machines.map((m) => (
        <Pane key={m.id} title={m.name} to={machinePath(m.id)} machine>
          <SlotRow used={m.used} total={m.slots.length} />
        </Pane>
      ))}
      <StepBoard
        jobs={jobs}
        id="p-steps"
        selected={sel}
        onSelect={setSel}
        action={(j) => <LinkButton to={jobPath(Number(j.id))}>Open {j.name}</LinkButton>}
      />
    </>
  );
}

/** A stub entry: the plain form under the layout's name until its own visual is built. */
export function plainVisual(why: string): LayoutVisual {
  return {
    name: 'Steps',
    path: 'steps',
    lead: 'Each machine’s slots, then every job by the step it is in. Open a job for its screen.',
    plain: why,
    Component: PlainVisual,
  };
}
