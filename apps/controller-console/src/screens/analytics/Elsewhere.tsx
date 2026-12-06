// Analytics > Run elsewhere (LOOK182, port P28): the jobs of the range that another runner ran instead of the pool,
// what that cost, why it happened and how to move each back (GET /api/v1/insights/elsewhere, P9). The range is the
// one Analytics range. Built from shared parts only.
import {
  CodeBlock,
  Disclosure,
  Empty,
  Pane,
  Stack,
  Status,
  Text,
  TextLink,
  formatDuration,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { repoPath } from '../jobs/words';
import { money } from '../savings/words';
import { rangeWords, useAnalyticsRange } from './range';

type Item = Schemas['ElsewhereJob'];

export const ELSEWHERE_WORDS = {
  title: 'Run elsewhere',
  pane: 'Jobs that left the pool',
  empty: 'No job ran on another runner in this range.',
  status: 'elsewhere',
  move: 'Move it to the pool',
  keep: 'Keep it on the pool',
  keepLine: 'Turn Cloud overflow off, or add capacity.',
  changeOverflow: 'Change Cloud overflow',
  why: {
    labels: 'Its runs-on has no crsp label, so GitHub gave the job to its own runner.',
    cloud:
      'It waited over 10 minutes and Cloud overflow sent it to GitHub-hosted runners.',
    new: 'The repository is not on the pool yet.',
  },
} as const satisfies { why: Record<Item['why'], string> } & Record<string, unknown>;

/** The labels that ask for the pool: what the workflow's runs-on should say to run here. */
export const POOL_RUNS_ON = 'runs-on: [self-hosted, crsp-pool, linux, x64]';

/** The lead sentence: how many jobs left, in which range, what it cost. */
export function elsewhereLead(count: number, days: number, cost: number): string {
  return `${count} ${count === 1 ? 'job' : 'jobs'} ran on another runner instead of the pool in ${rangeWords(days)}. That cost ${money(cost)}.`;
}

/** The line under a job: where it ran, what it cost, why. */
export function ranOn(j: Item): string {
  const where = j.runner_labels.length > 0 ? j.runner_labels.join(', ') : j.runner_name;
  const took = j.took_seconds > 0 ? ` in ${formatDuration(j.took_seconds)}` : '';
  return `Ran on ${where}${took}, ${money(j.cost_usd ?? 0)}. ${ELSEWHERE_WORDS.why[j.why]}`;
}

function Job({ j }: { j: Item }) {
  return (
    <Stack>
      <Text>
        <Status kind="waiting" word={ELSEWHERE_WORDS.status} /> <b>{j.job_name}</b>
        {' of '}
        <TextLink to={repoPath(j.repository)}>{j.repository}</TextLink>
      </Text>
      <Text tone="muted">{ranOn(j)}</Text>
      {j.why === 'cloud' ? (
        <Disclosure summary={ELSEWHERE_WORDS.keep}>
          <Text>
            {ELSEWHERE_WORDS.keepLine}{' '}
            <TextLink to="/settings/cloud">{ELSEWHERE_WORDS.changeOverflow}</TextLink>.
          </Text>
        </Disclosure>
      ) : (
        <Disclosure summary={ELSEWHERE_WORDS.move}>
          <CodeBlock label={`runs-on for ${j.job_name}`} text={POOL_RUNS_ON} />
        </Disclosure>
      )}
    </Stack>
  );
}

export function ElsewhereTab() {
  const client = useClient();
  const { days } = useAnalyticsRange();
  const { result, reload } = useLoad(
    () =>
      unwrap(client.GET('/api/v1/insights/elsewhere', { params: { query: { days } } })),
    [client, days],
  );
  return (
    <Load result={result} what="the jobs that run elsewhere" reload={reload}>
      {(r) => (
        <Stack>
          <Text>{elsewhereLead(r.items.length, days, r.total_cost_usd)}</Text>
          {r.items.length === 0 ? (
            <Empty title={ELSEWHERE_WORDS.empty} />
          ) : (
            <Pane title={ELSEWHERE_WORDS.pane} count={r.items.length}>
              <Stack>
                {r.items.map((j, i) => (
                  <Job key={`${j.repository}/${j.job_name}/${i}`} j={j} />
                ))}
              </Stack>
            </Pane>
          )}
        </Stack>
      )}
    </Load>
  );
}
