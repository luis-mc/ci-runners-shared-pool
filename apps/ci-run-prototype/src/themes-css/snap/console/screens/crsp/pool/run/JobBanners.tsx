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
import type { WithModelWait } from '../../../runnermodel/api';
import { MODEL_WORDS, modelWait, type ModelWait } from '../../../runnermodel/words';

type JobDetail = Schemas['JobDetail'];

/** LOOK368 (RES23 Q13): where the one action of a runner-model wait goes; `undefined` only tells the person to wait. */
function modelTarget(w: ModelWait, job: JobDetail): string | undefined {
  const repo = `/pool/repositories/${job.repository}`;
  switch (w.id) {
    case 'no_system':
    case 'public_kept':
      return `${repo}#hosted-fallback`;
    case 'no_label':
      return `${repo}#runs-on-pr`;
    case 'too_large':
      return '/pool/machines';
    case 'offline':
      return `/pool/machines/${w.machine_id}`;
    case 'busy':
      return undefined;
  }
}

/** The server's line says "Waits for a runner" for a busy pool; the timeline row says that, so the banner uses the reason's own sentence. */
function sentenceOf(job: JobDetail): string {
  const s = waitSentence(job);
  return /for a runner/i.test(s) ? WAITS[waitId(job.wait_reason)].sentence : s;
}

export function WaitingNote({ job }: { job: JobDetail }) {
  const navigate = useNavigate();
  const [said, setSaid] = useState('');
  const waiting = job.state === 'queued' && job.wait_reason !== undefined;
  // LOOK368 (RES23 Q13): one plain reason from the ranked list, with its one action.
  const model = (job as JobDetail & WithModelWait).wait_model;
  if (waiting && model) {
    const w = modelWait(model);
    const to = modelTarget(model, job);
    return (
      <Message tone="needs-you" dismissible={false}>
        {RUN_WORDS.waiting}: {w.sentence}{' '}
        <Button
          onPress={() =>
            to ? void navigate(to) : setSaid(MODEL_WORDS.busyDone)
          }
        >
          {w.next}
        </Button>{' '}
        {/* LOOK372 (D649): a job larger than every CI budget also has the GitHub-hosted way out. */}
        {w.fallback ? (
          <>
            <Button onPress={() => void navigate(`/pool/repositories/${job.repository}#hosted-fallback`)}>
              {w.fallback}
            </Button>{' '}
          </>
        ) : null}
        {said}
      </Message>
    );
  }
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
