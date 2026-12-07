// LOOK201/LOOK211: the job log of the Run page, the Job page and the runner's Now. The view is the shared `JobLog` part
// (packages/ui); this file only turns a job of the prototype into its data (steps, words, search). Mock data, no network.
import { useMemo } from 'react';
import {
  JobLog,
  LogMarked,
  type JobLogFocus,
  type JobLogStepData,
  type StatusKind,
} from '@crsp/ui';
import { noLogWord } from './timeline207';
import { dur, type JobState, type JobView, type StepState } from './data';
import { buildJobLog, searchJobLog, stepWord, type LogStep } from './joblog12data';

export type LogFocus = JobLogFocus;
export const Marked = LogMarked;

const STEP_KIND: Record<StepState, StatusKind> = {
  pending: 'off',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  skipped: 'off',
  cancelled: 'off',
};
const JOB_KIND: Record<JobState, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  'timed out': 'failed',
  skipped: 'off',
  cancelled: 'off',
  upcoming: 'off',
};

function jobWord(job: JobView): string {
  if (job.state === 'waiting') return `waiting ${dur(job.waited)}`;
  if (job.state === 'upcoming') return 'not queued yet';
  if (job.state === 'skipped') return 'skipped';
  if (job.state === 'cancelled') return job.elapsed ? `cancelled after ${dur(job.elapsed)}` : 'cancelled';
  if (job.state === 'running') return `running, ${dur(job.elapsed)}`;
  return `${job.state} in ${dur(job.elapsed)}`;
}

const stepData = (s: LogStep): JobLogStepData => ({
  n: s.n,
  name: s.name,
  kind: STEP_KIND[s.state],
  stateWord: s.state,
  time: stepWord(s),
  items: s.items,
  lineCount: s.lineCount,
  errorNo: s.errorNo,
});

export function JobLogViewer({
  job,
  search = 'own',
  highlight = '',
  focus,
  pageLink,
}: {
  job: JobView;
  /** `own`: a search box for this job's log. `none`: the page searches, `highlight` marks its text. */
  search?: 'own' | 'none' | undefined;
  highlight?: string | undefined;
  focus?: LogFocus | undefined;
  /** The job's own page, linked once in the header (the run page shows one job's log at a time). */
  pageLink?: string | undefined;
}) {
  const log = useMemo(() => buildJobLog(job), [job]);
  const steps = useMemo(() => log.steps.map(stepData), [log]);
  const searchHits = useMemo(
    () => (q: string) => searchJobLog(log, q).map((h) => ({ step: h.step, no: h.no })),
    [log],
  );
  return (
    <JobLog
      jobId={log.jobId}
      name={log.name}
      kind={JOB_KIND[job.state]}
      stateWord={job.state}
      sub={jobWord(job)}
      steps={steps}
      emptyText={noLogWord(job) ?? `No log yet: ${jobWord(job)}.`}
      search={search}
      searchHits={searchHits}
      highlight={highlight}
      focus={focus}
      pageLink={pageLink}
    />
  );
}
