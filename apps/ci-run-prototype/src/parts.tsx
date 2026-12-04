// The few parts every screen of the CI-run path shares: the state word, one job row and one run block. A job row is
// the same on Now, Run and Machine, so a job reads the same everywhere (CORE-1).
import { Link } from 'react-router-dom';
import { Status, type StatusKind } from '@crsp/ui';
import {
  machineById,
  dur,
  runnerShort,
  type JobState,
  type JobView,
  type RunState,
  type RunView,
  type StepView,
} from './data';
import { jobPath, runPath } from './pool';

const KIND: Record<JobState | RunState, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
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
  if (j.state === 'failed' && j.failedStep)
    return `Failed at step ${j.failedStep.n} of ${n}: ${j.failedStep.name}`;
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

export function JobRow({
  job,
  showRun = false,
  onMachine = false,
}: {
  job: JobView;
  showRun?: boolean;
  onMachine?: boolean;
}) {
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
        {showRun ? <span className="p-job__run"> in #{job.run.number}</span> : null}
        <span
          className="p-job__line"
          data-tone={job.state === 'failed' ? 'problem' : undefined}
        >
          {jobLine(job)}
        </span>
      </span>
      <span className="p-job__where">
        {job.state === 'waiting' && !onMachine
          ? `for ${machine}`
          : job.def.runner &&
              (job.state === 'running' ||
                job.state === 'passed' ||
                job.state === 'failed' ||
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
