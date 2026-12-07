// CRSP732 (WP-A; prototype `overview205.tsx`): the CRSP overview, the first page. Six cards: Repositories, Runs now, Jobs
// now, Machines, Runners, Warnings and errors. Every number comes from the same lists as the page its card opens, so the
// counts agree; every card opens that page. Each card loads on its own, so one slow list never blanks the page. Shared
// parts only: Card, StateStrip, SummaryLine, FactGrid, RowList, Spark, Meter, BarList, SlotRow, Status.
import {
  BarList,
  Card,
  CardGrid,
  FactGrid,
  Freshness,
  Meter,
  Page,
  PageHeader,
  PercentMeter,
  RowList,
  SlotRow,
  Spark,
  StateStrip,
  Status,
  SummaryLine,
  TextLink,
  useNow,
  type StateStripItem,
} from '@crsp/ui';
import { useMemo } from 'react';
import { unwrap, useClient } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useMachines, useRefreshTick } from '../../../api/machines';
import { Load } from '../../common';
import { repoShort, clock, dur } from '../common/format';
import {
  JOBS_HISTORY,
  JOBS_LIVE,
  MACHINES_PATH,
  REPOSITORIES_LIVE,
  RUNNERS_PATH,
  RUNS_HISTORY,
  RUNS_LIVE,
  JobLink,
  listPath,
  repoRunsPath,
  runPath,
} from '../common/links';
import { Reloadable } from '../common/listParts';
import {
  bothLoaded,
  mapLoaded,
  useFinishedJobs,
  useFinishedRuns,
  useLiveJobs,
  useLiveRuns,
} from '../common/model/hooks';
import { plural } from '../common/model/lists';
import { runStatus } from '../common/states';
import { runLabel } from '../common/words';
import {
  RUNNER_BUCKET,
  activeTrend,
  jobSpan,
  machineLines,
  percentile,
  runSpan,
  runnerBucket,
  warningsOf,
  type RunnerBucket,
} from './overviewData';

export const OVERVIEW_PATH = '/overview';

const DAY = 24 * 3600;
const HOUR = 3600;

/** The start of the last 24 hours, stable for an hour (a moving start would ask the controller again on every second). */
function useSinceDay(): number {
  const now = useNow() / 1000;
  return useMemo(() => Math.floor(now / HOUR) * HOUR - DAY, [Math.floor(now / HOUR)]);
}

function OpenLinks({ links }: { links: readonly { to: string; text: string }[] }) {
  return (
    <>
      {links.map((l, i) => (
        <span key={l.to}>
          {i ? ' · ' : ''}
          <TextLink to={l.to}>{l.text}</TextLink>
        </span>
      ))}
    </>
  );
}

const stripLabel = (items: readonly StateStripItem[], noun: string): string =>
  `${items.reduce((n, i) => n + i.count, 0)} ${noun}: ${items.map((i) => `${i.count} ${i.word}`).join(', ')}`;

const noReload = () => undefined;

// ------------------------------------------------------------------------------------------ the cards

function RepositoriesCard() {
  const client = useClient();
  const since = useSinceDay();
  const repos = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/github/repositories', {
          params: { query: { limit: 100 } },
          signal,
        }),
      ).then((p) => p.items),
    [],
  );
  const findings = useDoctorFindings();
  const live = useLiveRuns();
  const jobs = useLiveJobs();
  const day = useFinishedRuns({ from: since }, 100);
  const all = bothLoaded(
    bothLoaded(repos.result, findings, (r, f) => ({ r, f })),
    bothLoaded(
      bothLoaded(live, jobs, (l, j) => ({ l, j })),
      day,
      (a, d) => ({ ...a, d }),
    ),
    (a, b) => ({ ...a, ...b }),
  );
  return (
    <Card title="Repositories" to={REPOSITORIES_LIVE}>
      <Load result={all} what="repositories" reload={noReload}>
        {({ r, f, l, j, d }) => {
          const needing = new Set(
            f
              .filter(
                (x) =>
                  x.subject.kind === 'repository' &&
                  x.severity !== 'ok' &&
                  x.severity !== 'info' &&
                  x.severity !== 'skip',
              )
              .map((x) => x.subject.name),
          );
          const needs = r.filter((x) => needing.has(x.full_name));
          const off = r.filter((x) => !needs.includes(x) && !x.pool_on);
          const using = r.length - needs.length - off.length;
          const strip: StateStripItem[] = [
            { key: 'using', kind: 'ok' as const, word: 'using the pool', count: using },
            {
              key: 'needs',
              kind: 'failed' as const,
              word: 'need you',
              count: needs.length,
            },
            {
              key: 'off',
              kind: 'off' as const,
              word: 'not using the pool',
              count: off.length,
            },
          ].filter((i) => i.count > 0);
          const passed = d.rows.filter((x) => x.state === 'passed').length;
          const rate = d.rows.length ? Math.round((passed / d.rows.length) * 100) : 0;
          const counts = new Map<string, number>();
          for (const x of [...d.rows, ...l.rows])
            counts.set(x.def.repo, (counts.get(x.def.repo) ?? 0) + 1);
          const top = [...counts.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .slice(0, 3)
            .map(([repo, n]) => ({
              key: repo,
              label: repoShort(repo),
              value: n,
              text: plural(n, 'run', 'runs'),
              linkName: `Open the runs of ${repoShort(repo)}`,
              to: repoRunsPath(repo, true),
            }));
          const queued = j.rows.filter((x) => x.state === 'waiting').length;
          return (
            <>
              <StateStrip items={strip} label={stripLabel(strip, 'repositories')} />
              <SummaryLine
                total={[
                  { count: l.rows.length, word: 'active run', plural: 'active runs' },
                  { count: queued, word: 'job waits', plural: 'jobs wait' },
                ]}
              />
              <FactGrid
                dense
                items={[
                  {
                    name: 'Passed, last 24 h',
                    value: d.rows.length ? (
                      <PercentMeter
                        label={`${passed} of ${d.rows.length} runs passed in the last 24 hours`}
                        value={rate}
                        warnAt={101}
                      />
                    ) : (
                      'no run yet'
                    ),
                  },
                ]}
              />
              <BarList
                label="Most runs, last 24 hours"
                items={top}
                empty="No run in the last 24 hours."
              />
              <OpenLinks
                links={[
                  { to: REPOSITORIES_LIVE, text: 'Open Repositories' },
                  ...(needs.length
                    ? [
                        {
                          to: listPath('/pool/repositories', { state: 'needs' }),
                          text: `Fix ${plural(needs.length, 'repository', 'repositories')}`,
                        },
                      ]
                    : []),
                ]}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

function RunsCard() {
  const t = useNow() / 1000;
  const since = useSinceDay();
  const live = useLiveRuns();
  const done = useFinishedRuns({ from: since }, 100);
  const both = bothLoaded(live, done, (l, d) => ({ l: l.rows, d: d.rows }));
  return (
    <Card title="Runs now" to={RUNS_LIVE}>
      <Load result={both} what="runs" reload={noReload}>
        {({ l, d }) => {
          const running = l.filter((r) => r.state === 'running' || r.state === 'failing');
          const failing = l.filter((r) => r.state === 'failing').length;
          const waiting = l.filter((r) => r.state === 'waiting').length;
          const failedHour = d.filter(
            (r) => r.state === 'failed' && (r.endedAt ?? 0) >= t - HOUR,
          ).length;
          // Runs active every 5 minutes over the last 2 hours, oldest first (from the runs the lists hold).
          const trend = activeTrend([...l, ...d].map(runSpan), t, 300, 24);
          const newest = [...l, ...d].sort((a, b) => b.startAt - a.startAt).slice(0, 3);
          return (
            <>
              <SummaryLine
                total={[
                  { count: running.length, word: 'running' },
                  ...(failing
                    ? [{ count: failing, word: 'failing', tone: 'danger' as const }]
                    : []),
                  { count: waiting, word: 'waiting' },
                  {
                    count: failedHour + failing,
                    word: 'failed, last hour',
                    tone: 'danger' as const,
                  },
                ]}
              />
              <FactGrid
                dense
                items={[
                  {
                    name: 'Active, last 2 h',
                    value: (
                      <Spark
                        label="Runs active every 5 minutes over the last 2 hours"
                        values={trend}
                        live
                      />
                    ),
                  },
                ]}
              />
              <RowList
                items={newest.map((r) => ({
                  key: String(r.def.id),
                  title: runLabel(r.def),
                  line: runStatus(r.state).word,
                  to: runPath(r.def.id),
                }))}
              />
              <OpenLinks
                links={[
                  { to: RUNS_LIVE, text: 'Open Runs' },
                  {
                    to: listPath(RUNS_HISTORY, { result: 'failed' }),
                    text: 'Failed runs',
                  },
                ]}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

function JobsCard() {
  const t = useNow() / 1000;
  const since = useSinceDay();
  const live = useLiveJobs();
  const done = useFinishedJobs({ from: since }, 100);
  const both = bothLoaded(live, done, (l, d) => ({ l: l.rows, d: d.rows }));
  return (
    <Card title="Jobs now" to={JOBS_LIVE}>
      <Load result={both} what="jobs" reload={noReload}>
        {({ l, d }) => {
          const running = l.filter((j) => j.state === 'running').length;
          const waiting = l.filter((j) => j.state === 'waiting');
          const longest = [...waiting].sort((a, b) => b.waited - a.waited)[0];
          const waits = [...l, ...d]
            .filter((j) => j.state !== 'waiting')
            .map((j) => j.waited);
          const p50 = percentile(waits, 50);
          const p95 = percentile(waits, 95);
          const scale = Math.max(p95, 60);
          // Jobs running each minute over the last 30 minutes, oldest first (from the jobs the lists hold).
          const trend = activeTrend(
            [...l, ...d]
              .filter((j) => j.view.def.startAt > 0 && j.state !== 'waiting')
              .map(jobSpan),
            t,
            60,
            30,
          );
          return (
            <>
              <SummaryLine
                total={[
                  { count: running, word: 'running' },
                  { count: waiting.length, word: 'waiting for a runner' },
                ]}
              />
              <FactGrid
                dense
                items={[
                  {
                    name: 'Longest wait now',
                    value: longest ? (
                      <JobLink job={{ id: longest.id, name: longest.job.name }}>
                        {dur(longest.waited)}, {longest.job.name}
                      </JobLink>
                    ) : (
                      'nothing waits'
                    ),
                  },
                  {
                    name: 'Typical wait (p50)',
                    value: (
                      <Meter
                        label="Typical queue wait, half the jobs wait less"
                        value={p50}
                        max={scale}
                        cells={8}
                        text={dur(p50)}
                        warnAt={101}
                      />
                    ),
                  },
                  {
                    name: 'Slow end (p95)',
                    value: (
                      <Meter
                        label="Queue wait at the slow end, 95 of 100 jobs wait less"
                        value={p95}
                        max={scale}
                        cells={8}
                        text={dur(p95)}
                        warnAt={101}
                      />
                    ),
                  },
                ]}
              />
              {/* The 30-minute spark is wider than one fact of a dense row: it takes a row of its own, as the Runs card's does. */}
              <FactGrid
                dense
                items={[
                  {
                    name: 'Running, last 30 min',
                    value: (
                      <Spark
                        label="Jobs running every minute over the last 30 minutes"
                        values={trend}
                        live
                      />
                    ),
                  },
                ]}
              />
              <OpenLinks
                links={[
                  { to: JOBS_LIVE, text: 'Open Jobs' },
                  ...(waiting.length
                    ? [
                        {
                          to: listPath(JOBS_LIVE, { state: 'waiting' }),
                          text: 'Waiting jobs',
                        },
                      ]
                    : []),
                  { to: JOBS_HISTORY, text: 'Finished jobs' },
                ]}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

function MachinesCard() {
  const machines = useMachines().result;
  return (
    <Card title="Machines" to={MACHINES_PATH}>
      <Load result={machines} what="machines" reload={noReload}>
        {({ items }) => {
          const lines = machineLines(items);
          const online = lines.filter((l) => l.kind !== 'off').length;
          const busy = lines.reduce((n, l) => n + l.busy, 0);
          const slots = lines.reduce((n, l) => n + l.total, 0);
          return (
            <>
              <SummaryLine
                total={[{ count: lines.length, word: 'machine', plural: 'machines' }]}
                states={[
                  { count: online, word: 'online' },
                  { count: busy, word: `of ${slots} slots busy` },
                ]}
              />
              <RowList
                items={lines.map((l) => ({
                  key: l.id,
                  title: l.name,
                  line: `${l.word}, ${l.busy} of ${l.total} slots busy`,
                  to: `${MACHINES_PATH}/${l.id}`,
                }))}
              />
              {lines.map((l) => (
                <FactGrid
                  key={l.id}
                  dense
                  items={[
                    {
                      name: l.name,
                      value: (
                        <>
                          <Status kind={l.kind} word={l.word} />{' '}
                          <SlotRow used={l.busy} total={l.total} />
                        </>
                      ),
                    },
                    ...(l.cpu === undefined
                      ? []
                      : [
                          {
                            name: 'CPU',
                            value: (
                              <PercentMeter label={`CPU of ${l.name}`} value={l.cpu} />
                            ),
                          },
                        ]),
                    ...(l.mem === undefined
                      ? []
                      : [
                          {
                            name: 'Memory',
                            value: (
                              <PercentMeter label={`Memory of ${l.name}`} value={l.mem} />
                            ),
                          },
                        ]),
                    ...(l.disk === undefined
                      ? []
                      : [
                          {
                            name: 'Disk',
                            value: (
                              <PercentMeter
                                label={`Disk used on ${l.name}`}
                                value={l.disk}
                                warnAt={80}
                              />
                            ),
                          },
                        ]),
                  ]}
                />
              ))}
              <OpenLinks links={[{ to: MACHINES_PATH, text: 'Open Machines' }]} />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

function RunnersCard() {
  const client = useClient();
  const tick = useRefreshTick();
  const runners = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { signal })),
    [],
    [tick],
  ).result;
  return (
    <Card title="Runners" to={RUNNERS_PATH}>
      <Load result={runners} what="runners" reload={noReload}>
        {({ items }) => {
          const order: RunnerBucket[] = ['busy', 'idle', 'draining', 'offline', 'failed'];
          const strip: StateStripItem[] = order
            .map((b) => ({
              key: b,
              kind: RUNNER_BUCKET[b].kind,
              word: RUNNER_BUCKET[b].word,
              count: items.filter((r) => runnerBucket(r) === b).length,
            }))
            .filter((i) => i.count > 0);
          const look = items.filter((r) =>
            ['failed', 'offline', 'draining'].includes(runnerBucket(r)),
          );
          const byMachine = new Map<string, { name: string; id: string; n: number }>();
          for (const r of look) {
            const cur = byMachine.get(r.machine_id) ?? {
              name: r.machine_name,
              id: r.machine_id,
              n: 0,
            };
            cur.n += 1;
            byMachine.set(r.machine_id, cur);
          }
          return (
            <>
              <StateStrip items={strip} label={stripLabel(strip, 'runners')} />
              {byMachine.size === 0 ? (
                <Status kind="ok" word="Every runner takes jobs." />
              ) : (
                <RowList
                  items={[...byMachine.values()].map((m) => ({
                    key: m.id,
                    title: `${plural(m.n, 'runner', 'runners')} on ${m.name}`,
                    line: 'not taking jobs',
                    to: listPath(RUNNERS_PATH, { machine: m.id }),
                  }))}
                />
              )}
              <OpenLinks
                links={[
                  { to: RUNNERS_PATH, text: 'Open Runners' },
                  ...(byMachine.size
                    ? [
                        {
                          to: listPath(RUNNERS_PATH, { state: 'offline' }),
                          text: 'Offline runners',
                        },
                      ]
                    : []),
                ]}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

const WARN_MAX = 6;

function useDoctorFindings() {
  const client = useClient();
  const tick = useRefreshTick();
  return useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/doctor/findings', { params: { query: {} }, signal }),
      ).then((r) => r.items),
    [],
    [tick],
  ).result;
}

function WarningsCard() {
  const findings = useDoctorFindings();
  return (
    <Card title="Warnings and errors" to="/doctor">
      <Load result={mapLoaded(findings, warningsOf)} what="warnings" reload={noReload}>
        {(all) => {
          const errors = all.filter((w) => w.kind === 'failed').length;
          return all.length === 0 ? (
            <Status kind="ok" word="Nothing needs you now." />
          ) : (
            <>
              <SummaryLine
                total={[
                  { count: errors, word: 'error', plural: 'errors', tone: 'danger' },
                  {
                    count: all.length - errors,
                    word: 'warning',
                    plural: 'warnings',
                    tone: 'warning',
                  },
                ]}
              />
              <RowList
                items={all.slice(0, WARN_MAX).map((w) => ({
                  key: w.key,
                  title: w.title,
                  line: w.word,
                  to: w.to,
                }))}
              />
              <OpenLinks
                links={[
                  {
                    to: '/doctor',
                    text:
                      all.length > WARN_MAX
                        ? `Open Doctor, ${all.length - WARN_MAX} more`
                        : 'Open Doctor',
                  },
                ]}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

// ------------------------------------------------------------------------------------------ the page

function Lead() {
  const live = useLiveRuns();
  const jobs = useLiveJobs();
  const machines = useMachines().result;
  const findings = useDoctorFindings();
  const runs = live.state === 'ready' ? live.data.rows.length : undefined;
  const js = jobs.state === 'ready' ? jobs.data.rows.length : undefined;
  const ms = machines.state === 'ready' ? machines.data.items : undefined;
  const needs = findings.state === 'ready' ? warningsOf(findings.data).length : undefined;
  if (runs === undefined || js === undefined || !ms || needs === undefined)
    return <PageHeader title="CRSP" lead="What runs, what waits and what needs you." />;
  const online = ms.filter((m) => m.online).length;
  return (
    <PageHeader
      title="CRSP"
      lead={`${plural(runs, 'run', 'runs')} and ${plural(js, 'job', 'jobs')} active on ${online} of ${ms.length} machines online. ${
        needs
          ? `${plural(needs, 'thing needs', 'things need')} you.`
          : 'Nothing needs you.'
      } A card opens its page.`}
    />
  );
}

export function OverviewPage() {
  return <Reloadable>{() => <Overview />}</Reloadable>;
}

function Overview() {
  const t = useNow() / 1000;
  return (
    <Page>
      <Lead />
      <Freshness at={clock(t)} by="runner" />
      <CardGrid columns={3}>
        <RepositoriesCard />
        <RunsCard />
        <JobsCard />
        <MachinesCard />
        <RunnersCard />
        <WarningsCard />
      </CardGrid>
    </Page>
  );
}
