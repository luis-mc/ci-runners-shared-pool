// "Why it waits" of the job page (port LOOK179, prototype runs7): the reason in a word, one plain sentence, and the one
// next action. The pane names it; `waitAction` gives the button the action bar carries as its primary (it never
// starts work, so it is never busy: it opens a page, GitHub, or says there is nothing to do).
import { Pane, Text } from '@crsp/ui';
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

/** The one next action of a waiting job, as data: the page draws it as its one primary button (UX-71). */
export interface MainAction {
  label: string;
  press: () => void;
}

/** GitHub, a page of the console, or a notice that nothing is needed. */
export function waitAction(
  job: JobDetail,
  githubUrl: string | undefined,
  said: (line: string) => void,
  go: (to: string) => void,
): MainAction {
  const id = waitId(job.wait_reason);
  const w = WAITS[id];
  if (w.external && githubUrl)
    return {
      label: w.next,
      press: () => {
        window.open(githubUrl, '_blank', 'noopener,noreferrer');
        said(w.done);
      },
    };
  if (waitsOnly(id)) return { label: w.next, press: () => said(w.done) };
  const blocking = job.wait_detail?.blocking_run_id;
  const to =
    id === 'concurrency' && blocking
      ? `/pool/now/runs/${blocking}`
      : id === 'no_runner'
        ? '/setup/pool/runners'
        : id === 'drained' && job.machine_id
          ? `/pool/machines/${job.machine_id}`
          : `/pool/now/runs/${job.run_id}?attempt=${job.run_attempt}`;
  return { label: w.next, press: () => go(to) };
}
