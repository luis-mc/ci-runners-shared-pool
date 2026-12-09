// Analytics > Run failures (CRSP746, prototype LOOK215 `Failures7Screen`): the workflows that fail most, and how many
// of those failures pass on a second try, over the one shared range. Like the prototype the page has no filter row;
// it follows the range chosen on the other Analytics pages. This file passes data only.
import {
  ActionBar,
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
type Cause = Schemas['AnalyticsCauseRow'];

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
  rerunPane: 'Passed on a re-run',
  rerunLabel: (days: number) => `Failed jobs run again, by cause, ${rangeWords(days)}`,
  rerunText: (c: Cause['reruns']) =>
    `${formatNumber(c.rerun_passed)} of ${formatNumber(c.failed_rerun)} passed on a re-run${lastRerun(c)}`,
  rerunLinkName: (label: string) => `Failed jobs of ${label.toLowerCase()}, run again`,
  covered: (have: number, want: number) =>
    `History reaches back ${have} of ${want} days.`,
} as const;

const CAUSE_LABELS: Record<Cause['cause'], string> = {
  code: 'The code',
  flaky: 'A flaky test',
  runner: 'The runner or machine',
  cancelled: 'Cancelled by a newer push',
};

/** ", last passed 8 Dec, 13:05" from the newest re-run; nothing when none carries a result or a time. */
function lastRerun(r: Cause['reruns']): string {
  const at = r.last_at === undefined ? undefined : new Date(r.last_at);
  const when =
    at === undefined || Number.isNaN(at.getTime())
      ? ''
      : ` ${at.toLocaleString('en-GB', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'UTC',
        })}`;
  const what = r.last_result ?? '';
  return what === '' && when === ''
    ? ''
    : `, last ${what}${when}`.replace('last  ', 'last ');
}

/** The causes whose failed jobs were run again: only real counts become a row. */
export function rerunItems(causes: readonly Cause[]): BarItem[] {
  return causes
    .filter((c) => c.reruns.failed_rerun > 0)
    .map((c) => ({
      key: c.cause,
      label: CAUSE_LABELS[c.cause],
      value: c.reruns.rerun_passed,
      text: FAILURES_WORDS.rerunText(c.reruns),
      linkName: FAILURES_WORDS.rerunLinkName(CAUSE_LABELS[c.cause]),
      to: listPath(JOBS_HISTORY, { result: 'failed' }),
    }));
}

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
  const causes = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/analytics/failure-causes', {
          params: { query: { days } },
          signal,
        }),
      ),
    [client, days],
  );
  const reruns =
    causes.result.state === 'ready' ? rerunItems(causes.result.data.causes) : [];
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
                <Message tone="note">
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
              {reruns.length > 0 ? (
                <Pane title={W.rerunPane} count={reruns.length}>
                  <BarList label={W.rerunLabel(days)} items={reruns} />
                </Pane>
              ) : null}
              {worst?.latest_failed_run_id === undefined ? null : (
                // The screen's next step, so its one primary, in the action bar (UX-4, UX-71).
                <ActionBar
                  label={W.title}
                  primary={
                    <LinkButton kind="primary" to={runPath(worst.latest_failed_run_id)}>
                      {W.openLatest}
                    </LinkButton>
                  }
                />
              )}
            </>
          );
        }}
      </Load>
    </Page>
  );
}
