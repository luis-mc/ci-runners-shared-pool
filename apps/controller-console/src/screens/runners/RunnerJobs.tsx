// The jobs of one runner, each in its step (the shared Step board, component 97). It reads the jobs the console already
// lists for a runner and passes data only (UX-110): the part holds the words and the look.
import {
  LiveProvider,
  StepBoard,
  type StepId,
  type StepJob,
  type StepTone,
} from '@crsp/ui';
import { useJobList } from '../jobs/api';
import { jobStatus, waitShort, type Job } from '../jobs/words';

/** The step a job is in: finished, running, or one of the waiting steps by what it waits for. */
export function stepOf(j: Pick<Job, 'state' | 'wait_reason'>): StepId {
  if (j.state === 'done') return 'finished';
  if (j.state === 'running') return 'running';
  switch (j.wait_reason) {
    case 'no_runner_with_labels':
      return 'finding';
    case 'free_slot':
    case 'reserved':
    case 'load_over_budget':
    case 'repository_parallel_limit':
    case 'over_memory':
      return 'room';
    default:
      return 'queued';
  }
}

const TONE: Record<string, StepTone> = {
  ok: 'ok',
  failed: 'problem',
  running: 'info',
  waiting: 'warn',
  off: 'off',
};

export function stepJobOf(j: Job): StepJob {
  const s = jobStatus(j);
  const update =
    j.state === 'queued'
      ? (waitShort(j) ?? 'waits')
      : j.state === 'running'
        ? `running on ${j.runner_name ?? 'its runner'}`
        : s.word;
  return {
    id: String(j.id),
    name: j.job_name,
    step: stepOf(j),
    tone: TONE[s.kind] ?? 'info',
    update,
    tag: `#${j.run_id}`,
  };
}

export function RunnerJobs({ runner }: { runner: string }) {
  const { result } = useJobList({ runner, limit: 50 }, true);
  const jobs = result.state === 'ready' ? result.data.items.map(stepJobOf) : [];
  return (
    <LiveProvider>
      <div className="ds-pane">
        <StepBoard jobs={jobs} id="runner-jobs" storeKey="runner-jobs-view" />
      </div>
    </LiveProvider>
  );
}
