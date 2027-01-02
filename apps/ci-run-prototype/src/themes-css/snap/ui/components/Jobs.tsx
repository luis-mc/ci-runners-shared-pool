// Component 119: state word, job row and run block (LOOK149, prototype `parts.tsx`). A job reads the same on
// Now, Run and Machine (CORE-1): the state word, the job's name as a link, the one line that says where it is, the line
// of its place in the queue while it waits, where it runs and the time. A run block heads its jobs the way the author
// knows the run: the title and the pull request, then the jobs. Data in, no fetch: the page writes the words from its
// data and passes them as text.
import { Link } from 'react-router-dom';
import { Status, type StatusKind } from './Status';

export type JobState =
  'waiting' | 'running' | 'passed' | 'failed' | 'skipped' | 'cancelled' | 'upcoming';

/** The status kind of each state word, so a state looks the same on every screen. */
export const STATE_KIND: Record<JobState, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  skipped: 'off',
  cancelled: 'off',
  upcoming: 'off',
};

export function StateWord({ state }: { state: JobState }) {
  return <Status kind={STATE_KIND[state]} word={state} />;
}

export interface JobRowData {
  state: JobState;
  name: string;
  /** The job page. */
  to: string;
  /** `#42`: the run the job belongs to, shown after the name when the list mixes runs (Machine). */
  inRun?: string | undefined;
  /** Where the job is, in one line: the step it is on, the step that failed, or why it waits. */
  line: string;
  /** Where a waiting job stands: its place in the line and when crsp expects it to start. */
  queue?: string | undefined;
  /** Where it runs (`pool on machine`), or `for machine` while it waits; empty when nowhere. */
  where?: string | undefined;
  /** The time word: `waiting 2 min`, `took 3 min`. */
  time?: string | undefined;
}

export function JobRow({ job }: { job: JobRowData }) {
  return (
    <li className="ds-job" data-state={job.state}>
      <span className="ds-job__state">
        <StateWord state={job.state} />
      </span>
      <span className="ds-job__main">
        <Link className="ds-link ds-job__name" to={job.to}>
          {job.name}
        </Link>
        {job.inRun ? <span className="ds-job__run"> in {job.inRun}</span> : null}
        <span
          className="ds-job__line"
          data-tone={job.state === 'failed' ? 'problem' : undefined}
        >
          {job.line}
        </span>
        {job.queue ? <span className="ds-job__line">{job.queue}</span> : null}
      </span>
      <span className="ds-job__where">{job.where ?? ''}</span>
      <span className="ds-job__time">{job.time ?? ''}</span>
    </li>
  );
}

/** A list of job rows (the list a run block and a machine's "Running here" pane draw). */
export function JobList({ jobs }: { jobs: readonly JobRowData[] }) {
  return (
    <ul className="ds-jobs">
      {jobs.map((j) => (
        <JobRow key={j.to} job={j} />
      ))}
    </ul>
  );
}

export interface RunBlockData {
  state: JobState;
  title: string;
  /** The run page. */
  to: string;
  /** The line under the title: `repo · #42 · PR #7 · attempt 2`. */
  meta: string;
  jobs: readonly JobRowData[];
}

export function RunBlock({ run }: { run: RunBlockData }) {
  return (
    <section className="ds-run" aria-label={run.title}>
      <div className="ds-run__head">
        <StateWord state={run.state} />
        <Link className="ds-link ds-run__title" to={run.to}>
          {run.title}
        </Link>
      </div>
      <p className="ds-run__meta">{run.meta}</p>
      <JobList jobs={run.jobs} />
    </section>
  );
}
