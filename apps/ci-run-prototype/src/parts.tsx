// The few parts every screen of the CI-run path shares: the state word, one job row and one run block. A job row is
// the same on Now, Run and Machine, so a job reads the same everywhere (CORE-1).
import { Link } from 'react-router-dom';
import { Status, type PageLive, type StatusKind, type SummaryItem } from '@crsp/ui';
import {
  isFailedState,
  JOBS,
  clock,
  jobAt,
  machineById,
  dur,
  repoShort,
  runnerShort,
  type JobState,
  type JobView,
  type RunState,
  type RunView,
  type StepView,
} from './data';
import { jobPath, runPath } from './pool';
import { useSim } from './sim';

const KIND: Record<JobState | RunState, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  'timed out': 'failed',
  failing: 'failed',
  skipped: 'off',
  cancelled: 'off',
  upcoming: 'off',
};

export function StateWord({ state }: { state: JobState | RunState }) {
  return <Status kind={KIND[state]} word={state} />;
}

export { runPath, jobPath } from './pool';

/** Where the job is, in one line: the step it is on, the step that failed, or why it waits. */
export function jobLine(j: JobView): string {
  const n = j.steps.length;
  if (j.state === 'waiting') return j.waitText ?? 'Waits for a runner';
  if (j.state === 'upcoming')
    return j.def.needsText
      ? `Not queued yet: starts after ${j.def.needsText}`
      : 'Not queued yet';
  if (j.state === 'skipped')
    return j.def.skipWhenFailed
      ? 'Skipped: a job it needs failed'
      : 'Skipped by its if: condition';
  if (j.state === 'cancelled')
    return j.steps.some((s) => s.state === 'cancelled')
      ? `Cancelled at step ${(j.steps.find((s) => s.state === 'cancelled') as StepView).n} of ${n}`
      : 'Cancelled before a runner took it';
  if (isFailedState(j.state) && j.failedStep)
    return `${j.state === 'timed out' ? 'Timed out' : 'Failed'} at step ${j.failedStep.n} of ${n}: ${j.failedStep.name}`;
  if (j.state === 'passed') return `All ${n} steps passed`;
  if (j.current) return `Step ${j.current.n} of ${n}: ${j.current.name}`;
  return 'Starting';
}

export function timeWord(j: JobView): string {
  if (j.state === 'waiting') return `waiting ${dur(j.waited)}`;
  if (j.state === 'skipped' || j.state === 'upcoming') return '';
  if (j.state === 'cancelled')
    return j.elapsed ? `after ${dur(j.elapsed)}` : `after ${dur(j.waited)} in line`;
  if (j.state === 'running') return dur(j.elapsed);
  return `took ${dur(j.elapsed)}`;
}

const ORDINAL = ['1st', '2nd', '3rd'];

/** Where a waiting job stands: its place in the line for its machine and when crsp expects it to start. */
export function queueLine(j: JobView, t: number): string {
  const line = JOBS.filter(
    (d) => d.machine === j.def.machine && !d.skipped && jobAt(d, t).state === 'waiting',
  ).sort((a, b) => a.queuedAt - b.queuedAt || a.id - b.id);
  const place = Math.max(1, line.findIndex((d) => d.id === j.def.id) + 1);
  const name = machineById(j.def.machine)?.name ?? j.def.machine;
  const start =
    j.def.startAt > t
      ? `expected to start about ${clock(j.def.startAt)}, in ${dur(j.def.startAt - t)}`
      : 'starts as soon as a runner is free';
  if (j.waitText?.includes('Place'))
    return `Expected to ${start.replace(/^expected to /, '')}`;
  return `${ORDINAL[place - 1] ?? `${place}th`} of ${line.length} in line for ${name}; ${start}`;
}

export function JobRow({
  job,
  showRun = false,
  onMachine = false,
}: {
  job: JobView;
  showRun?: boolean;
  onMachine?: boolean;
}) {
  const { t } = useSim();
  const pool = runnerShort(job.def.runner, job.def.machine);
  const machine = machineById(job.def.machine)?.name ?? job.def.machine;
  return (
    <li className="p-job" data-state={job.state}>
      <span className="p-job__state">
        <StateWord state={job.state} />
      </span>
      <span className="p-job__main">
        <Link className="ds-link p-job__name" to={jobPath(job.def.id)}>
          {job.def.name}
        </Link>
        {showRun ? (
          <span className="p-job__run">
            {' '}
            in{' '}
            <Link className="ds-link" to={`/runs/${job.run.id}`}>
              {repoShort(job.run.repo)} #{job.run.number}
            </Link>
          </span>
        ) : null}
        <span
          className="p-job__line"
          data-tone={isFailedState(job.state) ? 'problem' : undefined}
        >
          {jobLine(job)}
        </span>
        {job.state === 'waiting' ? (
          <span className="p-job__line">{queueLine(job, t)}</span>
        ) : null}
      </span>
      <span className="p-job__where">
        {job.state === 'waiting' && !onMachine
          ? `for ${machine}`
          : job.def.runner &&
              (job.state === 'running' ||
                job.state === 'passed' ||
                isFailedState(job.state) ||
                job.state === 'cancelled')
            ? onMachine
              ? pool
              : `${pool} on ${machine}`
            : ''}
      </span>
      <span className="p-job__time">{timeWord(job)}</span>
    </li>
  );
}

/** A run headed the way its author knows it: the title and the pull request, then the jobs. */
export function RunBlock({ run, only }: { run: RunView; only?: readonly JobView[] }) {
  const d = run.def;
  const jobs = (only ?? run.jobs).filter((j) => j.state !== 'skipped');
  return (
    <section className="p-run" aria-label={d.title}>
      <div className="p-run__head">
        <StateWord state={run.state} />
        <Link className="ds-link p-run__title" to={runPath(d.id)}>
          {d.title}
        </Link>
      </div>
      <p className="p-run__meta">
        {d.repo} · #{d.number}
        {d.pr ? ` · PR #${d.pr.number}` : ` · ${d.event} to ${d.branch}`}
        {d.attempts > 1 ? ` · attempt ${d.attempt}` : ''}
      </p>
      <ul className="p-jobs">
        {jobs.map((j) => (
          <JobRow key={j.def.id} job={j} />
        ))}
      </ul>
    </section>
  );
}

/** LOOK222 (D363): one count fact of a page's title line; `tone` only on a count that means a state. */
export function fact(
  count: number,
  word: string | readonly [string, string],
  tone?: SummaryItem['tone'],
): SummaryItem {
  const [one, many] = typeof word === 'string' ? [word, word] : word;
  return { count, word: one, plural: many, tone };
}

/** LOOK222 (D364): the live dot of a page top, from the sentence the live line said. */
export function freshLive(at: string, by: 'runner' | 'github'): PageLive {
  return { at, text: freshText(at, by) };
}

const freshText = (at: string, by: 'runner' | 'github'): string =>
  `Live. Last change ${at}, ${by === 'runner' ? 'from the runner (GitHub confirms in a few seconds)' : 'confirmed by GitHub'}.`;

/** How fresh the screen is and who told crsp: the runner at once, GitHub a few seconds later. */
export function Freshness({ at, by }: { at: string; by: 'runner' | 'github' }) {
  return (
    <p className="p-fresh" aria-live="polite">
      <span className="p-fresh__dot" aria-hidden="true">
        ●
      </span>{' '}
      Live. Last change {at},{' '}
      {by === 'runner'
        ? 'from the runner (GitHub confirms in a few seconds)'
        : 'confirmed by GitHub'}
      .
    </p>
  );
}

// LOOK211: ExpandAll and useFold moved into the shared UI (packages/ui). Re-export for one wave; deleted in wave 2.
export { ExpandAll, useFold } from '@crsp/ui';
