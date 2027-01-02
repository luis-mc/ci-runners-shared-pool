// LOOK154: the plainest fitting visual, shared by current, neon and phosphor (no picture of their own):
// the slots of each machine (shared `SlotRow`) and the jobs by step (shared `StepBoard`: waiting, starting, running,
// finished), each job opening its Job screen from the detail pane. Every part is shared; the layout's CSS paints it.
import { useState } from 'react';
import { LinkButton, TextLink } from '../components/Button';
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

const shortTitle = (t: string): string => (t.length > 34 ? `${t.slice(0, 33)}…` : t);

const secs = (n: number): string =>
  n < 60
    ? `${n} s`
    : n < 3600
      ? `${Math.floor(n / 60)} min ${n % 60} s`
      : `${Math.floor(n / 3600)} h ${Math.floor((n % 3600) / 60)} min`;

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
    // LOOK276 (D512): the Runs Board's lane is the repository; the card names its run, where it runs and for how long.
    ...(view === 'board'
      ? {
          group: j.repo,
          lines: (
            [
              `${j.runTitle ? shortTitle(j.runTitle) : `Run #${j.runNumber}`} · ${j.repo.replace(/^[^/]+\//, '')}`,
              j.slot
                ? `Slot ${j.slot} on ${machineName(j.machineId)}`
                : j.state === 'waiting'
                  ? 'Not on a slot yet'
                  : j.machineId
                    ? `On ${machineName(j.machineId)}`
                    : '',
              j.state === 'waiting'
                ? `Waiting ${secs(Math.max(0, Math.round((pool.nowMs - j.queuedAt) / 1000)))}`
                : j.state === 'running'
                  ? `Running ${secs(Math.max(0, Math.round((pool.nowMs - (j.startedAt ?? j.queuedAt)) / 1000)))}`
                  : `Ran ${secs(Math.max(0, Math.round(((j.endedAt ?? pool.nowMs) - (j.startedAt ?? j.queuedAt)) / 1000)))}`,
            ] as string[]
          ).filter(Boolean),
        }
      : {}),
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
      {/* Runs > Board (the page picked the Board) shows the step board only, not the machines. */}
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
        selected={sel}
        onSelect={setSel}
        // The Runs Board: lanes by repository, rich cards, no title, no switch, no detail box (D512).
        {...(view === 'board'
          ? { view: 'board' as const, noSwitch: true, bare: true, rich: true }
          : {})}
        action={(j) =>
          view === 'board' ? (
            <TextLink to={jobPath(Number(j.id))}>Open job page</TextLink>
          ) : (
            <LinkButton to={jobPath(Number(j.id))}>Open {j.name}</LinkButton>
          )
        }
      />
    </>
  );
}
