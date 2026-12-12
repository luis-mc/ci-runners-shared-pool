// LOOK307 (D537): what the job view says at its top when the job has not run: why a queued job waits, with its one next
// action (it does not say "waiting for a runner" or how long: the first row of the Steps timeline says that), and that a job queues only when the jobs it needs finish. Both are the shared Message, in the place of the failed
// job's Problem banner (`FailureNote`); neither shows when it does not apply.
import { Button, Message } from '@snap/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Schemas } from '../../../../api/api';
import { WAITS, waitId, waitSentence } from '../../../jobs/jobWords';
import { waitAction } from '../../../jobs/WhyItWaits';
import { RUN_WORDS } from '../../common/runPageWords';

type JobDetail = Schemas['JobDetail'];

/** The server's line says "Waits for a runner" for a busy pool; the timeline row says that, so the banner uses the reason's own sentence. */
function sentenceOf(job: JobDetail): string {
  const s = waitSentence(job);
  return /for a runner/i.test(s) ? WAITS[waitId(job.wait_reason)].sentence : s;
}

export function WaitingNote({ job }: { job: JobDetail }) {
  const navigate = useNavigate();
  const [said, setSaid] = useState('');
  const waiting = job.state === 'queued' && job.wait_reason !== undefined;
  if (waiting) {
    const w = WAITS[waitId(job.wait_reason)];
    const url = job.html_url?.startsWith('https://') ? job.html_url : undefined;
    const next = waitAction(job, url, setSaid, (to) => void navigate(to));
    return (
      <Message tone="needs-you" dismissible={false}>
        {RUN_WORDS.waiting}: {w.word}. {sentenceOf(job)} {RUN_WORDS.needsLabels(job.labels)}{' '}
        <Button onPress={next.press}>{next.label}</Button> {said}
      </Message>
    );
  }
  if (job.state === 'queued' && (job.needs?.length ?? 0) > 0)
    return (
      <Message tone="note" dismissible={false}>
        {RUN_WORDS.notQueued(job.needs ?? [])}
      </Message>
    );
  return null;
}
