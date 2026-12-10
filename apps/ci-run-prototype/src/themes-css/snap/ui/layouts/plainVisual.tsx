// LOOK154: the plainest fitting visual, shared by current, neon and phosphor (no picture of their own):
// the slots of each machine (shared `SlotRow`) and the jobs by step (shared `StepBoard`: waiting, starting, running,
// finished), each job opening its Job screen from the detail pane. Every part is shared; the layout's CSS paints it.
import { useState } from 'react';
import { LinkButton } from '../components/Button';
import { Pane } from '../components/Pane';
import { SlotRow } from '../components/SlotRow';
import { StepBoard } from '../components/StepBoard';
import type { StepJob } from '../components/StepBoard.model';
import type { VisualJob, VisualProps } from './visuals';

const STEP: Record<VisualJob['state'], StepJob['step']> = {
  waiting: 'room',
  running: 'running',
  passed: 'finished',
  failed: 'finished',
};
const TONE: Record<VisualJob['state'], StepJob['tone']> = {
  waiting: 'warn',
  running: 'info',
  passed: 'ok',
  failed: 'problem',
};

export function PlainVisual({ pool, jobPath, machinePath, view }: VisualProps) {
  const [sel, setSel] = useState<string | null>(null);
  const machineName = (id?: string) => pool.machines.find((m) => m.id === id)?.name ?? '';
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
        j.slot ? `slot ${j.slot} on ${machineName(j.machineId)}` : 'not on a slot yet',
      ],
    ],
  }));
  return (
    <>
      {/* Runs > Steps (the page picked the Board) shows the step board only, not the machines. */}
      {view === 'board'
        ? null
        : pool.machines.map((m) => (
            <Pane key={m.id} title={m.name} to={machinePath(m.id)} machine>
              <SlotRow used={m.used} total={m.slots.length} />
            </Pane>
          ))}
      <StepBoard
        jobs={jobs}
        id="p-steps"
        // A page that picks the Board (Runs > Steps) gets the board without its Board / Tree / Table switch.
        {...(view === 'board' ? { view: 'board' as const, noSwitch: true } : {})}
        selected={sel}
        onSelect={setSel}
        action={(j) => <LinkButton to={jobPath(Number(j.id))}>Open {j.name}</LinkButton>}
      />
    </>
  );
}
