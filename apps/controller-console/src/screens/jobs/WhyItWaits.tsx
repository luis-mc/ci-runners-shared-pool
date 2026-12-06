// "Why it waits" of the job page (port LOOK179, prototype runs7): the reason in a word, one plain sentence, and the one
// next action. The pane names it; `waitAction` gives the button the action bar carries as its primary (it never
// starts work, so it is never busy: it opens a page, GitHub, or says there is nothing to do).
import { Button, ExternalButton, LinkButton, Pane, Text } from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { WAITS, waitId, waitSentence, waitsOnly } from './jobWords';

type JobDetail = Schemas['JobDetail'];

export function WhyItWaits({ job }: { job: JobDetail }) {
  const w = WAITS[waitId(job.wait_reason)];
  return (
    <Pane title="Why it waits" tone="needs">
      <Text>{w.word}</Text>
      <Text>{waitSentence(job)}</Text>
      <Text>
        Next: <strong>{w.next}</strong>.
      </Text>
    </Pane>
  );
}

/** The primary action of a waiting job: GitHub, a page of the console, or a notice that nothing is needed. */
export function waitAction(
  job: JobDetail,
  githubUrl: string | undefined,
  said: (line: string) => void,
) {
  const id = waitId(job.wait_reason);
  const w = WAITS[id];
  if (w.external && githubUrl)
    return (
      <ExternalButton kind="primary" href={githubUrl} onOpen={() => said(w.done)}>
        {w.next}
      </ExternalButton>
    );
  if (waitsOnly(id))
    return (
      <Button kind="primary" onPress={() => said(w.done)}>
        {w.next}
      </Button>
    );
  const blocking = job.wait_detail?.blocking_run_id;
  const to =
    id === 'concurrency' && blocking
      ? `/pool/runs/${blocking}`
      : id === 'no_runner'
        ? '/setup/runners'
        : id === 'drained' && job.machine_id
          ? `/pool/machines/${job.machine_id}`
          : `/pool/runs/${job.run_id}?attempt=${job.run_attempt}`;
  return (
    <LinkButton kind="primary" to={to}>
      {w.next}
    </LinkButton>
  );
}
