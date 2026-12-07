// LOOK141: Analytics > Tests and Guardrails, folded. The console's Insights tabs had four tables (slowest, flaky,
// duplicated, no-assert), the note on the test report formats crsp reads, and the guardrails G1 to G7 with a trend.
// Here they are two folded panes under the three questions: nothing shows until the person opens it. Demo data.
import { Link } from 'react-router-dom';
import { Disclosure, Pane, Status, Table, type Column, type StatusKind } from '@crsp/ui';
import { dur } from './data';
import { TrendBars } from './ui6';

interface TestRow {
  id: string;
  name: string;
  file: string;
  repo: string;
  value: number;
  note: string;
}

const SLOWEST: TestRow[] = [
  {
    id: 's1',
    name: 'imports a full year of statements',
    file: 'src/import/year.test.ts',
    repo: 'personal-finances-management',
    value: 94,
    note: 'median over 30 runs',
  },
  {
    id: 's2',
    name: 'renders the 200-row timeline',
    file: 'e2e/timeline.spec.ts',
    repo: 'moobable',
    value: 61,
    note: 'median over 30 runs',
  },
  {
    id: 's3',
    name: 'go test ./internal/sync',
    file: 'internal/sync/sync_test.go',
    repo: 'padevia',
    value: 48,
    note: 'median over 30 runs',
  },
  {
    id: 's4',
    name: 'opens the shared library offline',
    file: 'e2e/offline.spec.ts',
    repo: 'comics-organizer',
    value: 39,
    note: 'median over 30 runs',
  },
];
const FLAKY: TestRow[] = [
  {
    id: 'f1',
    name: 'parses a date in UTC+13',
    file: 'src/import/dates.test.ts',
    repo: 'personal-finances-management',
    value: 22,
    note: 'failed 5 of 23 runs, passed when re-run',
  },
  {
    id: 'f2',
    name: 'drag a card between lists',
    file: 'e2e/board.spec.ts',
    repo: 'moobable',
    value: 9,
    note: 'failed 2 of 22 runs, passed when re-run',
  },
];
const DUPLICATED: TestRow[] = [
  {
    id: 'd1',
    name: 'formats a price',
    file: 'src/price.test.ts, src/cart/price.test.ts',
    repo: 'moobable',
    value: 2,
    note: 'same name and same checks in 2 files',
  },
  {
    id: 'd2',
    name: 'rejects an empty title',
    file: 'src/title.test.ts, src/forms/title.test.ts',
    repo: 'comics-organizer',
    value: 2,
    note: 'same name and same checks in 2 files',
  },
];
const NO_ASSERT: TestRow[] = [
  {
    id: 'n1',
    name: 'smoke: starts the server',
    file: 'e2e/smoke.spec.ts',
    repo: 'padevia',
    value: 0,
    note: 'runs, checks nothing',
  },
  {
    id: 'n2',
    name: 'renders without crashing',
    file: 'src/App.test.tsx',
    repo: 'moobable',
    value: 0,
    note: 'runs, checks nothing',
  },
  {
    id: 'n3',
    name: 'loads the sample file',
    file: 'src/sample.test.ts',
    repo: 'personal-finances-management',
    value: 0,
    note: 'runs, checks nothing',
  },
];

function cols(valueHeader: string, fmt: (n: number) => string): Column<TestRow>[] {
  return [
    { id: 'name', header: 'Test', grow: 2, cell: (r) => r.name },
    {
      id: 'file',
      header: 'File',
      grow: 2,
      cell: (r) => <code>{r.file}</code>,
      secondary: true,
    },
    { id: 'repo', header: 'Repository', cell: (r) => r.repo, secondary: true },
    { id: 'value', header: valueHeader, cell: (r) => fmt(r.value), sort: (r) => r.value },
    { id: 'note', header: 'Seen', grow: 2, cell: (r) => r.note, secondary: true },
  ];
}

function TestTable({
  caption,
  rows,
  header,
  fmt,
}: {
  caption: string;
  rows: TestRow[];
  header: string;
  fmt: (n: number) => string;
}) {
  return (
    <Disclosure summary={`${caption}: ${rows.length}`}>
      <Table
        caption={caption}
        columns={cols(header, fmt)}
        rows={rows}
        rowKey={(r) => r.id}
        oneLine
      />
    </Disclosure>
  );
}

export function TestsPane() {
  return (
    <Pane
      title="Tests"
      count={SLOWEST.length + FLAKY.length + DUPLICATED.length + NO_ASSERT.length}
      fold={{
        summary: `${SLOWEST.length} slowest, ${FLAKY.length} flaky, ${DUPLICATED.length} duplicated, ${NO_ASSERT.length} that check nothing.`,
      }}
    >
      <TestTable caption="Slowest tests" rows={SLOWEST} header="Median" fmt={dur} />
      <TestTable
        caption="Flaky tests"
        rows={FLAKY}
        header="Failures"
        fmt={(n) => `${n}%`}
      />
      <TestTable
        caption="Duplicated tests"
        rows={DUPLICATED}
        header="Copies"
        fmt={String}
      />
      <TestTable
        caption="Tests that check nothing"
        rows={NO_ASSERT}
        header="Checks"
        fmt={String}
      />
      <p className="p-fold-line">
        Formats we read: JUnit XML, Go test JSON, Vitest and Playwright JSON reports. A
        job that writes none of them is not counted here. Flaky ones also show on{' '}
        <Link className="ds-link" to="/jobs/history?result=failed">
          History
        </Link>
        .
      </p>
    </Pane>
  );
}

interface Guard {
  id: string;
  name: string;
  breaks: number;
  series: number[];
}
const GUARDS: Guard[] = [
  {
    id: 'G1',
    name: 'Every test has a time limit',
    breaks: 7,
    series: [9, 9, 8, 8, 8, 7, 7, 7],
  },
  {
    id: 'G2',
    name: 'Every CI job has a timeout',
    breaks: 0,
    series: [2, 1, 1, 0, 0, 0, 0, 0],
  },
  { id: 'G3', name: 'No retries in CI', breaks: 0, series: [1, 1, 0, 0, 0, 0, 0, 0] },
  { id: 'G4', name: 'No sleeps in tests', breaks: 6, series: [8, 8, 7, 7, 7, 6, 6, 6] },
  {
    id: 'G5',
    name: 'At most 20 cases per test',
    breaks: 0,
    series: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'G6',
    name: 'No slow property tests on pull requests',
    breaks: 0,
    series: [0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 'G7',
    name: 'Test times are reported',
    breaks: 0,
    series: [3, 2, 2, 1, 0, 0, 0, 0],
  },
];

export function GuardrailsPane() {
  const bad = GUARDS.filter((g) => g.breaks > 0);
  return (
    <Pane
      title="Guardrails"
      count={GUARDS.length}
      fold={{
        summary: `${GUARDS.length - bad.length} of ${GUARDS.length} hold. ${bad.map((g) => `${g.id} has ${g.breaks} breaks`).join(', ')}.`,
      }}
    >
      <ul className="p-plain">
        {GUARDS.map((g) => {
          const kind: StatusKind = g.breaks ? 'waiting' : 'ok';
          return (
            <li key={g.id} className="p-trend">
              <span className="p-trend__head">
                <b>{g.id}</b> {g.name}{' '}
                <Status kind={kind} word={g.breaks ? `${g.breaks} breaks` : 'holds'} />
              </span>
              <span className="p-trend__spark">
                <TrendBars
                  label={`${g.id} breaks over 8 weeks`}
                  values={g.series}
                  tone={g.breaks ? 'needs' : 'ok'}
                  unit="breaks"
                />
              </span>
            </li>
          );
        })}
      </ul>
    </Pane>
  );
}
