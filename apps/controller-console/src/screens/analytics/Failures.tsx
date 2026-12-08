// Analytics > Run failures (CRSP746, prototype LOOK215 `Failures7Screen`): the workflows that fail most, and how many
// of those failures pass on a second try, over the one shared range. Like the prototype the page has no filter row;
// it follows the range chosen on the other Analytics pages. This file passes data only.
import {
  BarList,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  Text,
  TrendChart,
  formatNumber,
  type BarItem,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { rangeWords, useAnalyticsRange } from './range';
import { JOBS_HISTORY, listPath, runPath } from '../crsp/common/paths';

type Item = Schemas['WorkflowFailure'];

export const FAILURES_WORDS = {
  title: 'Run failures',
  lead: 'Which repositories and workflows fail most, and how many of those failures pass on a second try.',
  ratePane: 'Failure rate by workflow',
  rateLabel: 'Workflows ranked by the share of runs that failed',
  flakePane: 'Flake rate',
  flakeLabel: (days: number) =>
    `Share of failures that passed on a re-run, per day, ${rangeWords(days).replace('the ', '')}`,
  empty: 'No failures in this range.',
  noWorkflows: 'No workflow failed in this range.',
  openLatest: 'Open the latest failed run',
  worst: (name: string, pct: number) => `${name} fails most often: ${pct}% of its runs.`,
  explain: (flaky: number, failed: number) =>
    `A flaky failure passes on a re-run with no change. ${formatNumber(flaky)} of ${formatNumber(failed)} failures were flaky.`,
  bar: (i: Item) =>
    `${pct(i)}% failed (${formatNumber(i.failed)} of ${formatNumber(i.runs)} runs, ${formatNumber(i.flaky)} flaky)`,
  linkName: (i: Item) => `failed runs of ${i.repository} ${i.workflow}`,
  covered: (have: number, want: number) =>
    `History reaches back ${have} of ${want} days.`,
} as const;

const pct = (i: Item): number => Math.round((i.failed / Math.max(1, i.runs)) * 100);
const share = (i: Item): number => i.failed / Math.max(1, i.runs);

/** The workflows that failed at least once, the most failing first. */
export function rankFailures(items: readonly Item[]): Item[] {
  return items.filter((i) => i.failed > 0).sort((a, b) => share(b) - share(a));
}

/** The jobs list behind a bar: this repository, failed (the console's History filters). */
export function failedRunsLink(i: Item): string {
  return listPath(JOBS_HISTORY, { q: i.repository, result: 'failed' });
}

const shortName = (repository: string): string =>
  repository.split('/').pop() ?? repository;

export function Failures() {
  const { days } = useAnalyticsRange();
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/insights/workflow-failures', {
          params: { query: { days } },
          signal,
        }),
      ),
    [client, days],
  );
  const W = FAILURES_WORDS;
  return (
    <Page>
      <PageHeader title={W.title} lead={W.lead} />
      <Load result={result} what="the run failures" reload={reload}>
        {(f) => {
          const ranked = rankFailures(f.items);
          const worst = ranked[0];
          const items: BarItem[] = ranked.map((i) => ({
            key: `${i.repository}/${i.workflow}`,
            label: `${shortName(i.repository)} · ${i.workflow}`,
            value: share(i) * 100,
            text: W.bar(i),
            linkName: W.linkName(i),
            to: failedRunsLink(i),
          }));
          const failed = f.items.reduce((n, i) => n + i.failed, 0);
          const flaky = f.items.reduce((n, i) => n + i.flaky, 0);
          return (
            <>
              {f.covered_days < f.days ? (
                <Text tone="muted">{W.covered(f.covered_days, f.days)}</Text>
              ) : null}
              {worst ? (
                <Message
                  tone="note"
                  {...(worst.latest_failed_run_id === undefined
                    ? {}
                    : {
                        action: (
                          // The screen's next step, so its one primary (UX-4).
                          <LinkButton
                            kind="primary"
                            to={runPath(worst.latest_failed_run_id)}
                          >
                            {W.openLatest}
                          </LinkButton>
                        ),
                      })}
                >
                  {W.worst(
                    `${shortName(worst.repository)} ${worst.workflow}`,
                    pct(worst),
                  )}
                </Message>
              ) : null}
              <Pane title={W.ratePane} count={items.length}>
                <BarList label={W.rateLabel} items={items} empty={W.noWorkflows} />
              </Pane>
              <Pane title={W.flakePane}>
                <TrendChart
                  label={W.flakeLabel(days)}
                  unit="percent"
                  emptyText={W.empty}
                  series={[
                    {
                      id: 'flake',
                      label: 'Flaky share of failures',
                      points: (f.flake_trend ?? []).map((d) => ({
                        x: Date.parse(`${d.day}T00:00:00Z`),
                        y: d.value * 100,
                      })),
                    },
                  ]}
                />
                <Text>{W.explain(flaky, failed)}</Text>
              </Pane>
            </>
          );
        }}
      </Load>
    </Page>
  );
}
