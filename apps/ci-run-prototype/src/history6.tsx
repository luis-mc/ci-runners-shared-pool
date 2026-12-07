// LOOK141: Now > History, the console's Jobs list: every finished job of the last 90 days with a search, folded
// filters, group by and a CSV export. Analytics links land here, with the filter they mean already set. One layout,
// the shared parts only (CORE-1 to CORE-7, cited in the report). Demo data, the same on every reload.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Disclosure,
  ExportButton,
  Message,
  Page,
  PageHeader,
  Pager,
  Pane,
  SearchBar,
  SelectField,
  Segmented,
  Status,
  Table,
  matchesSearch,
  paginate,
  parseSearch,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { JOBS, MACHINES, REPOS, RUNS, dur, repoShort } from './data';
import { demoValue } from './demo';
import { rand, seedOf } from './pages5';
import { jobPath } from './pool';

export const HISTORY_PATH = '/jobs/history';

type Result = 'passed' | 'failed' | 'cancelled';

interface Past {
  id: string;
  /** The recorded job this row links to, when it is one of the demo run's jobs. */
  link?: number;
  repo: string;
  job: string;
  branch: string;
  run: number;
  result: Result;
  machine: string;
  labels: string;
  wait: number;
  took: number;
  /** Days ago, 0 is today. */
  day: number;
  at: string;
  why: string;
}

const NAMES = [
  'lint-typecheck-test',
  'web E2E',
  'go test (linux)',
  'web e2e (shard 2 of 4)',
  'check',
  'build (windows)',
  'build (macos)',
  'release notes',
];
const BRANCHES = [
  'main',
  'main',
  'main',
  'feat/import-dates',
  'fix/cache-key',
  'docs/handbook',
];
const WHY: Record<Result, string[]> = {
  passed: ['All steps passed'],
  failed: [
    'Failed at E2E (gating specs)',
    'Failed at Unit tests',
    'Failed at go test ./... (short)',
    'The machine went offline',
  ],
  cancelled: ['A newer push cancelled the run'],
};

function build(): Past[] {
  const r = rand(seedOf('history'));
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)] as T;
  const rows: Past[] = [];
  for (let i = 0; i < 160; i += 1) {
    const day = Math.min(89, Math.floor(r() * r() * 90));
    const x = r();
    const result: Result = x < 0.82 ? 'passed' : x < 0.94 ? 'failed' : 'cancelled';
    const m = pick(MACHINES);
    const hh = 7 + Math.floor(r() * 14);
    const mm = Math.floor(r() * 60);
    rows.push({
      id: `h${i}`,
      repo: pick(REPOS),
      job: pick(NAMES),
      branch: pick(BRANCHES),
      run: 700 + Math.floor(r() * 140) - day,
      result,
      machine: m.name,
      labels: `${m.os}, ${m.arch}`,
      wait: Math.round(r() * r() * (m.os === 'macos' ? 420 : 90)),
      took: result === 'cancelled' ? Math.round(r() * 90) : Math.round(40 + r() * 520),
      day,
      at: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
      why: pick(WHY[result]),
    });
  }
  // The jobs of the demo run, so a row can open its job page.
  RUNS.slice(0, 3).forEach((run) =>
    run.jobs.slice(0, 2).forEach((id) => {
      const d = JOBS.find((j) => j.id === id);
      if (!d || d.skipped) return;
      rows.push({
        id: `j${id}`,
        link: id,
        repo: run.repo,
        job: d.name,
        branch: run.branch,
        run: run.number,
        result: d.failHint ? 'failed' : 'passed',
        machine: MACHINES.find((m) => m.id === d.machine)?.name ?? d.machine,
        labels: d.labels.join(', '),
        wait: Math.max(0, d.startAt - d.queuedAt),
        took: d.steps.reduce((n, st) => n + st.secs, 0),
        day: 0,
        at: '08:00',
        why: d.failHint ? 'Failed at E2E (gating specs)' : 'All steps passed',
      });
    }),
  );
  return rows.sort((a, b) => a.day - b.day || (a.at < b.at ? 1 : -1));
}
const PAST = build();

type GroupBy = 'none' | 'repo' | 'machine' | 'result' | 'day';
const GROUPS: readonly { value: GroupBy; label: string }[] = [
  { value: 'none', label: 'No grouping' },
  { value: 'repo', label: 'Repository' },
  { value: 'machine', label: 'Machine' },
  { value: 'result', label: 'Result' },
  { value: 'day', label: 'Day' },
];
const FIELDS = ['repo', 'job', 'branch', 'machine', 'result', 'label'];

const kindOf = (r: Result): StatusKind =>
  r === 'passed' ? 'ok' : r === 'failed' ? 'failed' : 'off';
const dayWord = (d: number) =>
  d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`;

function csv(rows: readonly Past[]): Blob {
  const q = (v: string | number) =>
    `"${String(v)
      .replace(/"/g, '""')
      .replace(/^[=+@-]/, "'$&")}"`;
  const head = [
    'when',
    'repository',
    'job',
    'branch',
    'run',
    'result',
    'machine',
    'labels',
    'waited s',
    'took s',
  ];
  const lines = rows.map((p) =>
    [
      dayWord(p.day) + ' ' + p.at,
      p.repo,
      p.job,
      p.branch,
      p.run,
      p.result,
      p.machine,
      p.labels,
      p.wait,
      p.took,
    ]
      .map(q)
      .join(','),
  );
  return new Blob([[head.map(q).join(','), ...lines].join('\n')], { type: 'text/csv' });
}

const PAGE = 15;

export function HistoryScreen() {
  const params = new URLSearchParams(window.location.search);
  const first = demoValue('history') || params.get('result') || '';
  const [query, setQuery] = useState(() => params.get('q') ?? '');
  const [result, setResult] = useState<Result | ''>(
    first === 'failed' || first === 'cancelled' ? first : '',
  );
  const [repo, setRepo] = useState('');
  const [machine, setMachine] = useState('');
  const [range, setRange] = useState('90');
  const [group, setGroup] = useState<GroupBy>(first ? 'repo' : 'none');
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const terms = parseSearch(query, FIELDS);
    return PAST.filter(
      (p) =>
        p.day < Number(range) &&
        (!result || p.result === result) &&
        (!repo || p.repo === repo) &&
        (!machine || p.machine === machine) &&
        matchesSearch(
          terms,
          `${p.repo} ${p.job} ${p.branch} ${p.machine} ${p.result} ${p.labels} ${p.why}`,
          {
            repo: p.repo,
            job: p.job,
            branch: p.branch,
            machine: p.machine,
            result: p.result,
            label: p.labels,
          },
        ),
    );
  }, [query, result, repo, machine, range]);

  const columns: Column<Past>[] = [
    {
      id: 'result',
      header: 'Result',
      cell: (p) => <Status kind={kindOf(p.result)} word={p.result} />,
      sort: (p) => p.result,
    },
    {
      id: 'job',
      header: 'Job',
      grow: 2,
      cell: (p) =>
        p.link ? (
          <Link className="ds-link" to={jobPath(p.link)}>
            {p.job}
          </Link>
        ) : (
          p.job
        ),
      long: (p) => ({ full: `${p.job}. ${p.why}.`, short: p.why }),
    },
    {
      id: 'repo',
      header: 'Repository',
      grow: 2,
      cell: (p) => repoShort(p.repo),
      sort: (p) => p.repo,
    },
    { id: 'branch', header: 'Branch', secondary: true, cell: (p) => p.branch },
    {
      id: 'machine',
      header: 'Machine',
      secondary: true,
      cell: (p) => p.machine,
      sort: (p) => p.machine,
    },
    {
      id: 'wait',
      header: 'Waited',
      secondary: true,
      cell: (p) => dur(p.wait),
      sort: (p) => p.wait,
    },
    { id: 'took', header: 'Took', cell: (p) => dur(p.took), sort: (p) => p.took },
    {
      id: 'when',
      header: 'When',
      cell: (p) => `${dayWord(p.day)} ${p.at}`,
      sort: (p) => p.day * 10000 + (p.at < '12' ? 0 : 1),
    },
  ];

  const keyOf = (p: Past): string =>
    group === 'repo'
      ? repoShort(p.repo)
      : group === 'machine'
        ? p.machine
        : group === 'result'
          ? p.result
          : group === 'day'
            ? dayWord(p.day)
            : '';
  const groups = [...new Set(rows.map(keyOf))].map((k) => ({
    k,
    rows: rows.filter((p) => keyOf(p) === k),
  }));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = group === 'none' ? paginate(rows, Math.min(page, pages), PAGE) : rows;
  const failed = rows.filter((p) => p.result === 'failed').length;
  const set =
    <T,>(f: (v: T) => void) =>
    (v: T) => {
      f(v);
      setPage(1);
    };

  return (
    <Page>
      <PageHeader
        title="History"
        lead={`${rows.length} finished ${rows.length === 1 ? 'job' : 'jobs'} in the last ${range} days, ${failed} failed. crsp keeps 90 days.`}
      />
      <SearchBar
        value={query}
        onChange={set(setQuery)}
        label="Search jobs"
        placeholder="Search, or repo: job: branch: machine: result: label:"
      />
      <Disclosure
        summary={`Filters: ${result || 'any result'}, ${repo ? repoShort(repo) : 'every repository'}, ${machine || 'every machine'}, ${range} days`}
      >
        <Segmented<Result>
          label="Result"
          value={result}
          onChange={set(setResult)}
          options={[
            { value: 'passed', label: 'Passed' },
            { value: 'failed', label: 'Failed' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <SelectField
          label="Repository"
          value={repo}
          onChange={set(setRepo)}
          choices={[
            { value: '', label: 'Every repository' },
            ...REPOS.map((r) => ({ value: r, label: repoShort(r) })),
          ]}
        />
        <SelectField
          label="Machine"
          value={machine}
          onChange={set(setMachine)}
          choices={[
            { value: '', label: 'Every machine' },
            ...MACHINES.map((m) => ({ value: m.name, label: m.name })),
          ]}
        />
        <SelectField
          label="How far back"
          value={range}
          onChange={set(setRange)}
          choices={[
            { value: '1', label: 'Today' },
            { value: '7', label: 'Last 7 days' },
            { value: '30', label: 'Last 30 days' },
            { value: '90', label: 'Last 90 days' },
          ]}
        />
      </Disclosure>
      <Segmented<GroupBy>
        label="Group by"
        allLabel={null}
        value={group}
        onChange={(v) => v && set(setGroup)(v)}
        options={GROUPS}
      />
      {rows.length === 0 ? (
        <Message tone="note">
          No job matches. Clear the search or widen the filters to see them.
        </Message>
      ) : group === 'none' ? (
        <Pane
          title="Finished jobs"
          count={rows.length}
          footer={
            <Pager
              page={Math.min(page, pages)}
              pages={pages}
              onPage={setPage}
              label="History pages"
            />
          }
        >
          <Table
            caption="Finished jobs"
            columns={columns}
            rows={shown}
            rowKey={(p) => p.id}
            oneLine
          />
        </Pane>
      ) : (
        groups.map((g) => (
          <Pane key={g.k} title={g.k} count={g.rows.length}>
            <Table
              caption={`Finished jobs, ${g.k}`}
              columns={columns}
              rows={g.rows.slice(0, 20)}
              rowKey={(p) => p.id}
              oneLine
            />
          </Pane>
        ))
      )}
      <Pane title="Export">
        <p className="p-fold-line">
          The file holds every job that matches the search and filters, {rows.length}{' '}
          rows.
        </p>
        <ExportButton
          what="job history"
          label="Export as CSV"
          disabled={rows.length === 0}
          reason="No job matches, so there is nothing to export."
          run={() => Promise.resolve({ blob: csv(rows) })}
        />
      </Pane>
    </Page>
  );
}
