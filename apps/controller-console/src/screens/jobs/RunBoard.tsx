// The run as a board of its jobs (Mission Control): every job of one run in its step, full width, as the layout's
// prototype draws it. The page passes data to the shared Step board and keeps no board of its own.
import {
  STEP_BOARD_WORDS,
  StepBoard,
  formatDuration,
  type StepBoardWords,
  type StepJob,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import type { Job } from './words';

type RunItem = Schemas['RunItem'];

const WORDS: StepBoardWords = {
  ...STEP_BOARD_WORDS,
  title: 'Where the jobs are',
  steps: {
    ...STEP_BOARD_WORDS.steps,
    finding: 'Finding a runner',
    room: 'Waiting for room',
  },
};

const hostOf = (j: Job): string =>
  j.runner?.machine_name ?? (j.machine_id ? j.machine_id : '');

/** One job of the run as a card of the Step board: its step and its latest update, in one line. */
export function stepJobOf(j: Job, now: number): StepJob {
  const base = { id: String(j.id), name: j.job_name };
  const host = hostOf(j);
  if (j.state === 'done') {
    const secs = j.run_seconds ?? 0;
    const word = j.result === 'cancelled' ? 'cancelled' : (j.result ?? 'done');
    return {
      ...base,
      step: 'finished',
      tone: j.result === 'failure' ? 'problem' : j.result === 'success' ? 'ok' : 'off',
      update: `${word} after ${formatDuration(secs)}`,
    };
  }
  if (j.state === 'running') {
    const since = j.started_at ? Math.max(0, (now - Date.parse(j.started_at)) / 1000) : 0;
    return j.started_at
      ? {
          ...base,
          step: 'running',
          tone: 'info',
          update: `running ${formatDuration(since)} on ${host}`,
        }
      : {
          ...base,
          step: 'starting',
          tone: 'info',
          update: `starting on ${host}`,
        };
  }
  const reason: string = j.wait_reason ?? '';
  const finding = reason === 'no_runner_with_labels';
  const waits = ['paused', 'machine_drained', 'unknown', ''].includes(reason);
  return {
    ...base,
    step: finding ? 'finding' : waits ? 'queued' : 'room',
    tone: 'warn',
    update: `waits for a slot on ${host || 'a runner'}`,
  };
}

const counts = (jobs: readonly StepJob[]) => {
  const n = (s: StepJob['step'][]) => jobs.filter((j) => s.includes(j.step)).length;
  return {
    done: n(['finished']),
    running: n(['starting', 'running']),
    waiting: n(['queued', 'finding', 'room']),
  };
};

export function RunBoard({ run, now }: { run: RunItem; now: number }) {
  const jobs = (run.jobs ?? []).map((j) => stepJobOf(j, now));
  const c = counts(jobs);
  return (
    <>
      <p className="mission-runline">
        {`Run ${run.id} on ${run.repository}: ${c.done} of ${jobs.length} jobs finished, ${c.running} running, ${c.waiting} waiting`}
      </p>
      <div className="ds-pane mission-runpanel">
        <StepBoard jobs={jobs} words={WORDS} id="run-board" />
      </div>
    </>
  );
}
