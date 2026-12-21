// Analytics > Run elsewhere (CRSP746, prototype LOOK215 `ElsewhereScreen`): the jobs of the range that another runner
// ran instead of the pool, what that cost, why, and the action that keeps them on the pool (GET
// /api/v1/insights/elsewhere). The Reason chips filter the table; a row's detail says why and shows the runs-on line.
import {
  CodeBlock,
  FactGrid,
  LinkButton,
  Page,
  PageHeader,
  Pane,
  RowPressAction,
  Status,
  Table,
  TextLink,
  useQueryFilters,
  type Column,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { Load } from '../common';
import { WHERE_PATH } from '../crsp/setup/configuration/configPaths';
import { repoPath } from '../jobs/words';
import { money } from '../savings/words';
import { ANALYTICS_WORDS as W, plural } from './analyticsWords';
import { useElsewhere } from './data';
import { AnalyticsFilters } from './filters';
import { rangeWords, useAnalyticsRange } from './range';
import { repoShort } from './words';

type Item = Schemas['ElsewhereJob'];
type Why = Item['why'];

export const REASON_WORD: Record<Why, string> = {
  labels: 'no crsp label',
  cloud: 'Where jobs run',
  new: 'not on the pool',
};

export const WHY: Record<Why, string> = {
  labels: 'Its runs-on has no crsp label, so GitHub gave the job to its own runner.',
  cloud: 'It waited over 10 minutes, so Where jobs run sent it to GitHub-hosted runners.',
  new: 'The repository is not on the pool yet.',
};

/** Why Move to the pool cannot be pressed: the controller cannot open the pull request yet (owner question). The row
 * detail says it, so the row stays one line (UX-72). */
export const MOVE_NOT_YET =
  'crsp cannot open the pull request yet. Copy the runs-on line from Details into the workflow.';

/** The labels that ask for the pool: what the workflow's runs-on should say to run here. */
export const POOL_RUNS_ON = 'runs-on: [self-hosted, crsp-pool, linux, x64]';

/** Where a job ran: its runner's labels, else the runner's name. */
export const ranOn = (j: Item): string =>
  j.runner_labels.length > 0 ? j.runner_labels.join(', ') : j.runner_name;

/** "3 jobs ran off the pool in the last 14 days, $1.20." or the line when none did. */
export function elsewhereLead(count: number, days: number, cost: number): string {
  return count
    ? `${plural(count, 'job', 'jobs')} ran off the pool in ${rangeWords(days)}, ${money(cost)}.`
    : W.noElsewhere;
}

function ElsewhereAction({ x }: { x: Item }) {
  if (x.why === 'cloud') return <LinkButton to={WHERE_PATH}>{W.keepOnPool}</LinkButton>;
  return (
    <RowPressAction
      label={W.moveToPool}
      name={`${x.job_name} of ${repoShort(x.repository)}`}
      press={{ onPress: () => undefined, disabled: true }}
    />
  );
}

const columns: Column<Item>[] = [
  {
    id: 'job',
    header: W.job,
    grow: 2,
    cell: (x) => (
      <>
        {x.job_name} of{' '}
        <TextLink to={repoPath(x.repository)}>{repoShort(x.repository)}</TextLink>
      </>
    ),
    line: 1,
  },
  { id: 'where', header: W.ranOn, cell: (x) => ranOn(x), secondary: true },
  { id: 'reason', header: W.reason, cell: (x) => REASON_WORD[x.why], line: 2 },
  {
    id: 'cost',
    header: W.cost,
    cell: (x) => money(x.cost_usd ?? 0),
    sort: (x) => x.cost_usd ?? 0,
    line: 2,
  },
  // On a phone the job's own line also holds Details, so the action folds onto the second line and the job keeps its
  // words whole (UX-49).
  { id: 'act', header: W.action, cell: (x) => <ElsewhereAction x={x} />, line: 2 },
];

const keyOf = (x: Item, i: number): string => `${x.repository}/${x.job_name}/${i}`;

export function Elsewhere() {
  const { days } = useAnalyticsRange();
  const r = useElsewhere(days);
  const [fv, setFv] = useQueryFilters(['why']);
  const why = (fv.why ?? '') as Why | '';
  const all = r.result.state === 'ready' ? r.result.data.items : [];
  const keyed = all.map((x, i) => ({ x, key: keyOf(x, i) }));
  const rows = keyed.filter(({ x }) => !why || x.why === why);
  const cost = r.result.state === 'ready' ? r.result.data.total_cost_usd : 0;
  const keys = new Map(keyed.map(({ x, key }) => [x, key]));
  return (
    <Page>
      <PageHeader title={W.elsewhere} lead={elsewhereLead(all.length, days, cost)} />
      <AnalyticsFilters
        label={W.elsewhere}
        filters={[
          {
            id: 'why',
            label: W.reason,
            kind: 'chips',
            allLabel: 'All',
            value: why,
            options: (['labels', 'cloud', 'new'] as const).map((k) => ({
              value: k,
              label: REASON_WORD[k],
              count: all.filter((x) => x.why === k).length,
            })),
          },
        ]}
        onChange={setFv}
        count={plural(rows.length, 'job', 'jobs')}
      />
      <Load result={r.result} what="the jobs that ran elsewhere" reload={r.reload}>
        {() => (
          <Pane
            title={W.elsewhere}
            count={rows.length}
            tone={all.length ? 'needs' : undefined}
          >
            {rows.length === 0 ? (
              <Status kind="ok" word={W.noElsewhere} />
            ) : (
              <Table<Item>
                caption={W.elsewhere}
                columns={columns}
                rows={rows.map(({ x }) => x)}
                rowKey={(x) => keys.get(x) ?? x.job_name}
                rowLabel={(x) => x.job_name}
                fold="lines"
                detail={{
                  label: W.details,
                  render: (x) => (
                    <>
                      <FactGrid
                        dense
                        items={[
                          { name: W.why, value: WHY[x.why] },
                          { name: W.ranOn, value: ranOn(x) },
                          ...(x.why === 'cloud'
                            ? []
                            : [{ name: W.moveToPool, value: MOVE_NOT_YET }]),
                        ]}
                      />
                      {x.why === 'cloud' ? null : (
                        <CodeBlock
                          label={`runs-on for ${x.job_name}`}
                          text={POOL_RUNS_ON}
                        />
                      )}
                    </>
                  ),
                }}
              />
            )}
          </Pane>
        )}
      </Load>
    </Page>
  );
}
