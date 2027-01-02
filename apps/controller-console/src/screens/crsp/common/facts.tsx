// CRSP724 WP0 (prototype LOOK212 `facts.tsx`): one fact list per entity and context. `runFacts(run, 'page' | 'row')` and
// `jobFacts(job, 'page' | 'row' | 'line')` give `{ name, value }` items for the shared FactGrid; names come from
// words.ts. The row variant leaves out what the row's columns already show. A run has no CPU or memory of its own (its
// jobs run on different machines); it says per machine how many jobs ran there and on which runners. What a job used
// stays on the job page (`jobTimeline.tsx` `JobUsage`). A fact whose data the controller does not report yet (the seams
// in `model/seams.ts`) is left out, not drawn as "not yet".
import { Button, Status, TextLink } from '@crsp/ui';
import { useState, type ReactNode } from 'react';
import { clock, dur } from './format';
import { MachineLink, RanOn, RunLink, runPath } from './links';
import { machinesOfRun } from './model/map';
import { GITHUB_HOSTED, type JobView, type RunView } from './model/types';
import { jobStatus, runStatus } from './states';
import { WORDS, jobCounts, jobTimeWord } from './words';

export interface Fact {
  name: string;
  value: ReactNode;
}

const MACHINES_SHOWN = 3;

/** "GameRoomPC 9 jobs (pool-2, pool-5) · Linux server 2 jobs (docker-4)", folding after three with "+N more". */
export function MachinesLine({ run }: { run: RunView }) {
  const [all, setAll] = useState(false);
  const ms = machinesOfRun(run);
  if (ms.length === 0) return <>none yet</>;
  const shown = all ? ms : ms.slice(0, MACHINES_SHOWN);
  const more = ms.length - shown.length;
  return (
    <>
      {shown.map((m, i) => (
        <span key={m.machine}>
          {i ? ' · ' : ''}
          <MachineLink id={m.machine} name={m.name} /> {m.jobs}{' '}
          {m.jobs === 1 ? 'job' : 'jobs'} ({m.runners.join(', ')})
        </span>
      ))}
      {more > 0 || all ? (
        <>
          {' '}
          <Button onPress={() => setAll(!all)} expanded={all}>
            {all ? 'Fewer' : `+${more} more`}
          </Button>
        </>
      ) : null}
    </>
  );
}

const isOpen = (r: RunView) =>
  r.state === 'running' || r.state === 'failing' || r.state === 'waiting';

/** The facts of a run. `row`: the detail under a list row (state, time, repository, ref, start are columns there). */
export function runFacts(run: RunView, ctx: 'page' | 'row'): Fact[] {
  const d = run.def;
  const open = isOpen(run);
  const waited = run.jobs.reduce(
    (a, j) => a + (j.state === 'skipped' || j.state === 'upcoming' ? 0 : j.waited),
    0,
  );
  const st = runStatus(run.state);
  const known = run.jobs.length > 0;
  const facts: Fact[] = [
    ...(ctx === 'page'
      ? [
          {
            name: open ? WORDS.runningFor : WORDS.result,
            value: (
              <>
                <Status kind={st.kind} word={st.word} />{' '}
                {open ? dur(run.elapsed) : `after ${dur(run.elapsed)}`}
              </>
            ),
          },
        ]
      : []),
    // A list row carries counts, not jobs: the jobs and machines facts come once the run is opened.
    ...(known
      ? [
          { name: WORDS.jobs, value: jobCounts(run.jobs) || 'none yet' },
          { name: WORDS.queueWaitAll, value: dur(waited) },
          { name: WORDS.machines, value: <MachinesLine run={run} /> },
        ]
      : []),
    { name: 'Workflow', value: `${d.workflow} (${d.workflowFile})` },
    { name: 'Commit', value: `${d.sha} on ${d.branch}` },
  ];
  if (ctx === 'row') return facts;
  return [
    ...facts,
    { name: 'Event', value: d.actor ? `${d.event}, by ${d.actor}` : d.event },
    ...(d.artifacts.length > 0
      ? [
          {
            name: `Artifacts ${d.artifacts.length}`,
            value: d.artifacts.map((a) => `${a.name} (${a.size})`).join(', '),
          },
        ]
      : []),
    ...(d.previousAttempt !== undefined
      ? [
          {
            name: 'Earlier attempt',
            value: (
              <TextLink to={runPath(d.id, undefined, d.previousAttempt)}>
                attempt {d.previousAttempt}
                {d.number ? ` of #${d.number}` : ''}
              </TextLink>
            ),
          },
        ]
      : []),
  ];
}

const ranOnRunner = (job: JobView) =>
  Boolean(job.def.runner) &&
  job.state !== 'waiting' &&
  job.state !== 'upcoming' &&
  job.state !== 'skipped';

const isDone = (j: JobView) =>
  j.state === 'passed' ||
  j.state === 'failed' ||
  j.state === 'timed out' ||
  (j.state === 'cancelled' && j.elapsed > 0);

/** The facts of a job. `row`: under a Jobs list row (state, time, machine, runner, run are columns there). `line`: under
 * a job's line in a timeline. */
export function jobFacts(job: JobView, ctx: 'page' | 'row' | 'line'): Fact[] {
  const d = job.def;
  const st = jobStatus(job.state);
  const open =
    job.state === 'running' || job.state === 'waiting' || job.state === 'upcoming';
  const ran = ranOnRunner(job);
  const result: Fact = {
    name: WORDS.result,
    value: (
      <>
        <Status kind={st.kind} word={st.word} />{' '}
        {job.state === 'unknown'
          ? null
          : job.state === 'running' || isDone(job)
            ? open
              ? dur(job.elapsed)
              : `took ${dur(job.elapsed)}`
            : jobTimeWord(job)}
      </>
    ),
  };
  const where: Fact = {
    name: ran ? WORDS.ranOn : WORDS.needs,
    value: ran ? (
      <RanOn
        machine={d.machine}
        machineName={d.machineName}
        runnerId={d.runnerId}
        runner={d.runner}
      />
    ) : (
      <>
        {['self-hosted', ...d.labels].join(', ')}
        {d.machine && d.machine !== GITHUB_HOSTED ? (
          <>
            {' '}
            on <MachineLink id={d.machine} name={d.machineName} />
          </>
        ) : null}
      </>
    ),
  };
  const queue: Fact[] = ran
    ? [
        {
          name: WORDS.queueWait,
          value: `${dur(job.waited)} (queued ${clock(d.queuedAt)}, taken ${clock(d.startAt)})${d.waitWhy ? `. ${d.waitWhy}` : ''}`,
        },
      ]
    : job.state === 'waiting'
      ? [
          {
            name: WORDS.queueWait,
            value:
              `${dur(job.waited)}, queued ${clock(d.queuedAt)}. ${job.waitText ?? ''}`.trim(),
          },
        ]
      : job.state === 'upcoming'
        ? [{ name: 'Queues', value: d.needsText ? `after ${d.needsText}` : 'later' }]
        : [
            {
              name: WORDS.ended,
              value:
                job.state === 'cancelled'
                  ? `cancelled ${clock(job.endedAt ?? 0)} before a runner took it`
                  : 'it never ran',
            },
          ];
  const step: Fact[] = job.current
    ? [
        {
          name: 'Step now',
          value: `${job.current.n} of ${job.steps.length}, ${job.current.name}`,
        },
      ]
    : job.failedStep
      ? [
          {
            name: 'Failed step',
            value: `${job.failedStep.n} of ${job.steps.length}, ${job.failedStep.name}`,
          },
        ]
      : [];
  if (ctx === 'row') return [...queue, ...step];
  if (ctx === 'line')
    return [
      result,
      where,
      ...queue,
      ...(ran ? [{ name: WORDS.started, value: clock(d.startAt) }] : []),
      ...(job.endedAt !== undefined
        ? [{ name: WORDS.finished, value: clock(job.endedAt) }]
        : []),
    ];
  const load = job.loadAtStart;
  return [
    result,
    { name: WORDS.run, value: <RunLink run={job.run} job={d.id} /> },
    { name: 'Runner labels', value: ['self-hosted', ...d.labels].join(', ') },
    where,
    ...queue,
    ...step,
    // SEAMS (CRSP728): left out until the controller reports them.
    ...(ran && load
      ? [
          {
            name: 'Machine load at start',
            value: `memory ${load.memory}%; CPU ${load.cpu}%`,
          },
        ]
      : []),
    ...(ran && job.runnerPrepared
      ? [{ name: 'Runner prepared', value: job.runnerPrepared }]
      : []),
  ];
}

/** LOOK297: the facts of the one job line above the Steps frame: the result with its time, where it ran (or what it
 * needs) and its labels. The run, the queue wait and the step it failed at are left out: the title, the "Waiting for a
 * runner" row and the Steps frame say them. */
export function jobLineFacts(job: JobView): Fact[] {
  const all = jobFacts(job, 'page');
  const result = all[0] as Fact;
  const where = all.find((f) => f.name === WORDS.ranOn || f.name === WORDS.needs);
  const labels = all.find((f) => f.name === 'Runner labels');
  const st = jobStatus(job.state);
  const done =
    job.state === 'passed' || job.state === 'failed' || job.state === 'timed out';
  const ran = ranOnRunner(job);
  return [
    done
      ? {
          name: WORDS.result,
          value: (
            <>
              <Status kind={st.kind} word={st.word} /> in {dur(job.elapsed)}
            </>
          ),
        }
      : result,
    // A waiting job's labels are in the Waiting banner (LOOK307), said once.
    ...(where && job.state !== 'waiting' ? [where] : []),
    // A job that has not run shows its labels in "Needs"; one that ran shows them on their own.
    ...(ran && labels ? [labels] : []),
  ];
}
