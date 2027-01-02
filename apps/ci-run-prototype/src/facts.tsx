// LOOK212 (WP-B): one fact list per entity and context (LOOK208 1.4). `runFacts(run, t, 'page' | 'row')` and
// `jobFacts(job, t, 'page' | 'row' | 'line')` give `{ name, value }` items for the shared FactGrid; names come from
// words.ts. The row variant leaves out what the row's columns already show. A run has no CPU or memory of its own
// (owner, 07 Dec: its jobs run on different machines); it says per machine how many jobs ran there and on which
// runners. What a job used stays on the job page (timeline207 `JobUsage`).
// (A .tsx file, not .ts as the brief named it: the values are parts, links and states.)
import { useState, type ReactNode } from 'react';
import { Button, Status } from '@crsp/ui';
import {
  GITHUB_HOSTED,
  backendWord,
  clock,
  dur,
  machineById,
  machineLoadAt,
  runnerByName,
  type MachineDef,
} from './data';
import { machinesOfRun, type JobView, type RunView } from './model';
import { jobStatus, runStatus } from './states';
import { MachineLink, RanOn, RunLink } from './links';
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
          <MachineLink id={m.machine} /> {m.jobs} {m.jobs === 1 ? 'job' : 'jobs'} (
          {m.runners.join(', ')})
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

function Artifacts({ list }: { list: RunView['def']['artifacts'] }) {
  const [asked, setAsked] = useState('');
  if (!list.length) return <>none</>;
  return (
    <>
      {list.map((a) => `${a.name} (${a.size})`).join(', ')}{' '}
      <Button onPress={() => setAsked('Download started from crsp.')}>Download</Button>
      {asked ? <span role="status"> {asked}</span> : null}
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
    { name: WORDS.jobs, value: jobCounts(run.jobs) || 'none yet' },
    { name: WORDS.queueWaitAll, value: dur(waited) },
    { name: WORDS.machines, value: <MachinesLine run={run} /> },
    { name: 'Workflow', value: `${d.workflow} (${d.workflowFile})` },
    { name: 'Commit', value: `${d.sha} on ${d.branch}` },
  ];
  if (ctx === 'row') return facts;
  return [
    ...facts,
    { name: 'Event', value: `${d.event}, by ${d.actor}` },
    { name: `Artifacts ${d.artifacts.length}`, value: <Artifacts list={d.artifacts} /> },
    ...(d.previousRunId
      ? [
          {
            name: 'Earlier attempt',
            value: (
              <RunLink run={{ id: d.previousRunId, number: d.number, title: d.title }}>
                attempt {d.attempt - 1} of #{d.number}
              </RunLink>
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

function loadAtStart(job: JobView, m: MachineDef): string {
  const load = machineLoadAt(m, Math.max(job.def.startAt - 1, job.def.queuedAt));
  return (
    [
      ['memory', load.memory, m.memoryBudget],
      ['CPU', load.cpu, m.cpuBudget],
    ] as const
  )
    .map(([w, v, cap]) =>
      v > cap ? `${w} ${v}%, over the ${cap}% limit` : `${w} ${v}% of the ${cap}% limit`,
    )
    .join('; ');
}

/** The facts of a job. `row`: under a Jobs list row (state, time, machine, runner, run are columns there). `line`: under
 * a job's line in a timeline. */
export function jobFacts(job: JobView, ctx: 'page' | 'row' | 'line'): Fact[] {
  const d = job.def;
  const st = jobStatus(job.state);
  const open =
    job.state === 'running' || job.state === 'waiting' || job.state === 'upcoming';
  const ran = ranOnRunner(job);
  const m = machineById(d.machine);
  const result: Fact = {
    name: WORDS.result,
    value: (
      <>
        <Status kind={st.kind} word={st.word} />{' '}
        {job.state === 'running' || isDone(job)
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
      <>
        <RanOn machine={d.machine} runner={d.runner} />
        {m && m.runners.length && d.machine !== GITHUB_HOSTED
          ? ` (${backendWord(d.runner)}, runner ${d.slot} of ${m.runners.length})`
          : ''}
      </>
    ) : (
      <>
        {['self-hosted', ...d.labels].join(', ')} on <MachineLink id={d.machine} />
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
  return [
    result,
    { name: WORDS.run, value: <RunLink run={job.run} job={d.id} /> },
    { name: 'Runner labels', value: ['self-hosted', ...d.labels].join(', ') },
    where,
    ...queue,
    ...step,
    ...(ran && m && m.runners.length
      ? [
          { name: 'Machine load at start', value: loadAtStart(job, m) },
          { name: 'Runner prepared', value: runnerByName(d.runner)?.note ?? 'clean' },
        ]
      : []),
  ];
}

const isDone = (j: JobView) =>
  j.state === 'passed' ||
  j.state === 'failed' ||
  j.state === 'timed out' ||
  (j.state === 'cancelled' && j.elapsed > 0);
