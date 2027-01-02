// CRSP733 WP-B: the failure line of the run page and the job page: "build failed at step 4, Run tests. Error: ...". The
// error line is the first `##[error]` line of the failed step (else its last line), read from the log API one step at a
// time; when the log cannot be read the line says only where it failed.
import { Code, Message } from '@snap/ui';
import { useState } from 'react';
import { unwrap, useClient } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { JobLink } from './links';
import type { JobView, StepView } from './model/types';
import { RUN_WORDS } from './runPageWords';

/** The text of an error line without GitHub's mark. */
const plain = (t: string): string =>
  t
    .replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z\s+/, '')
    .replace(/^##\[[a-z]+\]/, '')
    .trim();

/** The first error line of a step, or its last line; undefined while loading or when the log is not there. */
export function useErrorLine(
  jobId: number,
  step: number | undefined,
): string | undefined {
  const client = useClient();
  const { result } = useLoad(
    async (signal) => {
      if (step === undefined) return '';
      try {
        const log = await unwrap(
          client.GET('/api/v1/jobs/{jobId}/log', {
            params: { path: { jobId }, query: { step } },
            signal,
          }),
        );
        const lines = log.lines;
        // The first error that says something: not the runner's closing "exit code" line.
        const errors = lines.filter(
          (l) => l.kind === 'error' || l.text.includes('##[error]'),
        );
        const bad =
          errors.find((l) => !/completed with exit code/.test(l.text)) ?? errors[0];
        const text = bad?.text ?? lines[lines.length - 1]?.text ?? '';
        return plain(text);
      } catch {
        return '';
      }
    },
    [jobId, step],
    [],
  );
  return result.state === 'ready' && result.data ? result.data : undefined;
}

const DISMISSED = 'crsp-failure-dismissed:';

/** LOOK311: the Problem banner of a run or a job can be dismissed; it stays dismissed for this session, per run or job
 * (`key` is `run:<id>` or `job:<id>`). A failure on another run or job shows its own banner. */
export function useDismissedFailure(key: string): [boolean, () => void] {
  const read = () => {
    try {
      return window.sessionStorage.getItem(DISMISSED + key) === '1';
    } catch {
      return false;
    }
  };
  const [gone, setGone] = useState(read);
  return [
    gone,
    () => {
      try {
        window.sessionStorage.setItem(DISMISSED + key, '1');
      } catch {
        /* blocked storage: it is hidden for this view only */
      }
      setGone(true);
    },
  ];
}

/** "build failed at step 4, Run tests. Error: ..." as a problem message. `self`: the job page says "This job". */
export function FailureNote({
  job,
  step,
  self = false,
  onDismiss,
}: {
  job: JobView;
  step: StepView;
  self?: boolean;
  onDismiss?: (() => void) | undefined;
}) {
  const err = useErrorLine(job.def.id, step.n);
  return (
    <Message tone="problem" onDismiss={onDismiss}>
      <span>
        {self ? (
          RUN_WORDS.thisJob
        ) : (
          <JobLink job={{ id: job.def.id, runId: job.def.runId, name: job.def.name }} />
        )}{' '}
        {job.state === 'timed out' ? RUN_WORDS.timedOut : RUN_WORDS.failed}{' '}
        {RUN_WORDS.failedAt(step.n, step.name)}
        {job.def.failHint ? ` ${job.def.failHint}` : ''}
      </span>
      {err ? (
        <>
          <br />
          <Code>{err}</Code>
        </>
      ) : null}
    </Message>
  );
}
