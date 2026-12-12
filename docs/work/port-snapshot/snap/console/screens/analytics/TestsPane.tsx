// Analytics > Tests (LOOK184, prototype `tests6.tsx` TestsPane): one folded pane with four closed Disclosures, each a
// table of one kind of test finding. The range is the one range of Analytics (`days`). A test name is text (UX-3).
import {
  Disclosure,
  Empty,
  Pane,
  Table,
  TextLink,
  formatDuration,
  type Column,
} from '@snap/ui';
import { useCallback } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, type Loaded } from '../../api/hooks';
import { Load } from '../common';
import { useAnalyticsRange } from './range';
import { JOBS_HISTORY, listPath } from '../crsp/common/paths';

type Test = Schemas['TestInsight'];
type Page = Schemas['TestInsightList'];
type View = 'slowest' | 'flaky' | 'duplicated' | 'no_assertions';

/** The test report formats crsp reads: one list, the true one (Q-A6). */
export const TEST_FORMATS_WORDS =
  'JUnit, Playwright, vitest, go test, nextest and TRX reports';
export const TEST_FORMATS_LINE =
  `Formats we read: ${TEST_FORMATS_WORDS}. A job that writes none of them is not counted here. ` +
  'Flaky ones also show on';
export const TESTS_EMPTY = `No test reports found. crsp reads ${TEST_FORMATS_WORDS} your CI uploads.`;

interface ViewDef {
  view: View;
  caption: string;
  header: string;
  value: (t: Test) => number;
  fmt: (n: number) => string;
}

const VIEWS: readonly ViewDef[] = [
  {
    view: 'slowest',
    caption: 'Slowest tests',
    header: 'Median',
    value: (t) => (t.p50_ms ?? 0) / 1000,
    fmt: (n) => formatDuration(Math.round(n)),
  },
  {
    view: 'flaky',
    caption: 'Flaky tests',
    header: 'Failures',
    value: (t) => (t.runs > 0 ? Math.round(((t.failures ?? 0) / t.runs) * 100) : 0),
    fmt: (n) => `${n}%`,
  },
  {
    view: 'duplicated',
    caption: 'Duplicated tests',
    header: 'Copies',
    value: (t) => t.copies ?? t.files?.length ?? 1,
    fmt: String,
  },
  {
    view: 'no_assertions',
    caption: 'Tests that check nothing',
    header: 'Checks',
    value: (t) => t.assertions ?? 0,
    fmt: String,
  },
];

/** The "Seen" note of a row, built from what the API counts. */
export function seenNote(view: View, t: Test): string {
  if (view === 'slowest') return `median over ${t.runs} runs`;
  if (view === 'flaky')
    return `failed ${t.failures ?? 0} of ${t.runs} runs, passed when re-run`;
  if (view === 'duplicated')
    return `same name and same checks in ${t.copies ?? t.files?.length ?? 1} files`;
  return 'runs, checks nothing';
}

function columns(def: ViewDef): Column<Test>[] {
  return [
    { id: 'name', header: 'Test', grow: 2, cell: (t) => t.name, sort: (t) => t.name },
    {
      id: 'file',
      header: 'File',
      grow: 2,
      cell: (t) => <code>{t.files?.join(', ') ?? t.file ?? 'not known'}</code>,
      secondary: true,
    },
    { id: 'repo', header: 'Repository', cell: (t) => t.repository, secondary: true },
    {
      id: 'value',
      header: def.header,
      cell: (t) => def.fmt(def.value(t)),
      sort: (t) => def.value(t),
    },
    {
      id: 'note',
      header: 'Seen',
      grow: 2,
      cell: (t) => seenNote(def.view, t),
      secondary: true,
    },
  ];
}

export type TestViews = Record<View, Page>;

/** The four views for the range, read together: the pane's summary line needs all four counts. */
export function useTestViews(days: number): {
  result: Loaded<TestViews>;
  reload: () => void;
} {
  const client = useClient();
  const read = useCallback(
    async (view: View) =>
      unwrap(
        client.GET('/api/v1/insights/tests', {
          params: { query: { view, days: days as 1 | 7 | 14 | 30 | 90 } },
        }),
      ),
    [client, days],
  );
  return useLoad<TestViews>(async () => {
    const [slowest, flaky, duplicated, no_assertions] = await Promise.all(
      VIEWS.map((v) => read(v.view)),
    );
    return {
      slowest: slowest as Page,
      flaky: flaky as Page,
      duplicated: duplicated as Page,
      no_assertions: no_assertions as Page,
    };
  }, [read]);
}

export const testsSummary = (v: TestViews): string =>
  `${v.slowest.items.length} slowest, ${v.flaky.items.length} flaky, ${v.duplicated.items.length} duplicated, ${v.no_assertions.items.length} that check nothing.`;

/** The body: four Disclosures, the formats line. Shared by the folded pane and the More-row page. */
export function TestsBody({ views }: { views: TestViews }) {
  return (
    <>
      {VIEWS.map((def) => {
        const rows = views[def.view].items;
        return (
          <Disclosure key={def.view} summary={`${def.caption}: ${rows.length}`}>
            {rows.length === 0 ? (
              <Empty title="No test matches this view." />
            ) : (
              <Table
                caption={def.caption}
                columns={columns(def)}
                rows={rows}
                rowKey={(t) => t.test_id}
                oneLine
              />
            )}
          </Disclosure>
        );
      })}
      <p>
        {TEST_FORMATS_LINE}{' '}
        <TextLink to={listPath(JOBS_HISTORY, { result: 'failed' })}>History</TextLink>.
      </p>
    </>
  );
}

/** The folded pane on the landing; `open` makes it the page of its own More row (unfolded). */
export function TestsPane({ open = false }: { open?: boolean }) {
  const { days } = useAnalyticsRange();
  const { result, reload } = useTestViews(days);
  return (
    <Load result={result} what="the tests" reload={reload}>
      {(views) => {
        const found = Object.values(views).some((p) => p.reports_found);
        const count = Object.values(views).reduce((n, p) => n + p.items.length, 0);
        return found ? (
          <Pane title="Tests" count={count} fold={{ summary: testsSummary(views), open }}>
            <TestsBody views={views} />
          </Pane>
        ) : (
          <Pane title="Tests">
            <Empty title={TESTS_EMPTY} />
          </Pane>
        );
      }}
    </Load>
  );
}
