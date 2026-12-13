// CRSP732 (WP-A; prototype `overview205.tsx`), CRSP767: the CRSP overview, the first page. One title line (the counts and
// the live mark), then six panes with their count in the title: Repositories, Runs now, Jobs now, Machines, Runners,
// Warnings and errors. Every number comes from the same lists as the page its pane opens, so the counts agree; every pane
// opens that page. Each pane loads on its own, so one slow list never blanks the page. Shared parts only: Card, StateStrip,
// CountLine, InlineFacts, StateLines, UnitBlocks, QuietLine (component 138, one inline line per fact), Spark, Meter,
// PercentMeter, BarList, SlotRow, Status, TextLink.
import {
  BarList,
  Card,
  CardGrid,
  CountLine,
  InlineFacts,
  Meter,
  Page,
  PageHeader,
  PercentMeter,
  SlotRow,
  QuietLine,
  Spark,
  StateLines,
  StateStrip,
  Status,
  TextLink,
  UnitBlocks,
  useNow,
  type StateStripItem,
  type SummaryItem,
} from '@crsp/ui';
import { useMemo } from 'react';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useMachines, useRefreshTick } from '../../../api/machines';
import { Load } from '../../common';
import { repoShort, clockSeconds, dur } from '../common/format';
import {
  JOBS_HISTORY,
  JOBS_TIMELINE,
  MACHINES_PATH,
  REPOSITORIES_LIVE,
  RUNNERS_PATH,
  POOL_HISTORY,
  POOL_TIMELINE,
  JobLink,
  RunLink,
  listPath,
  repoRunsPath,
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
import { runnerPath } from '../common/paths';
import { runStatus } from '../common/states';
import { runLabel } from '../common/words';
import {
  RUNNER_BUCKET,
  activeTrend,
  groupWarnings,
  jobSpan,
  machineLines,
  percentile,
  runSpan,
  runnerBucket,
  warningsOf,
  type RunnerBucket,
} from './overviewData';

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

/** The repositories the Doctor says need the person: any finding on a repository that is not ok, info or skipped. */
function needing(findings: readonly Schemas['DoctorFinding'][]): Set<string> {
  return new Set(
    findings
      .filter(
        (x) =>
          x.subject.kind === 'repository' &&
          x.severity !== 'ok' &&
          x.severity !== 'info' &&
          x.severity !== 'skip',
      )
      .map((x) => x.subject.name),
  );
}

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
  const fixN =
    all.state === 'ready'
      ? all.data.r.filter((x) => needing(all.data.f).has(x.full_name)).length
      : 0;
  return (
    <Card
      title="Repositories"
      count={repos.result.state === 'ready' ? repos.result.data.length : undefined}
      to={REPOSITORIES_LIVE}
      footer={
        <OpenLinks
          links={[
            { to: REPOSITORIES_LIVE, text: 'Open Repositories' },
            ...(fixN
              ? [
                  {
                    to: listPath('/pool/repositories', { state: 'needs' }),
                    text: `Fix ${plural(fixN, 'repository', 'repositories')}`,
                  },
                ]
              : []),
          ]}
        />
      }
    >
      <Load result={all} what="repositories" reload={noReload}>
        {({ r, f, l, j, d }) => {
          const need = needing(f);
          const needs = r.filter((x) => need.has(x.full_name));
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
              <CountLine
                items={[
                  {
                    count: l.rows.length,
                    word: l.rows.length === 1 ? 'active run' : 'active runs',
                  },
                  { count: queued, word: queued === 1 ? 'job waits' : 'jobs wait' },
                ]}
              />
              <InlineFacts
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
    <Card
      title="Runs now"
      count={live.state === 'ready' ? live.data.rows.length : undefined}
      to={POOL_TIMELINE}
      footer={
        <OpenLinks
          links={[
            { to: POOL_TIMELINE, text: 'Open Runs' },
            { to: listPath(POOL_HISTORY, { result: 'failed' }), text: 'Failed runs' },
          ]}
        />
      }
    >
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
          const newest = [...l].sort((a, b) => b.startAt - a.startAt).slice(0, 3);
          return (
            <>
              <CountLine
                items={[
                  { count: running.length, word: 'running' },
                  ...(failing ? [{ count: failing, word: 'failing' }] : []),
                  { count: waiting, word: 'waiting' },
                  { count: failedHour + failing, word: 'failed, last hour' },
                ]}
              />
              <InlineFacts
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
              <StateLines
                label="Newest runs"
                items={newest.map((r) => ({
                  key: String(r.def.id),
                  state: <Status {...runStatus(r.state)} />,
                  body: <RunLink run={r.def}>{runLabel(r.def)}</RunLink>,
                }))}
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
  const waitingNow =
    live.state === 'ready' && live.data.rows.some((j) => j.state === 'waiting');
  return (
    <Card
      title="Jobs now"
      count={live.state === 'ready' ? live.data.rows.length : undefined}
      to={JOBS_TIMELINE}
      footer={
        <OpenLinks
          links={[
            { to: JOBS_TIMELINE, text: 'Open Jobs' },
            ...(waitingNow
              ? [
                  {
                    to: listPath(JOBS_TIMELINE, { state: 'waiting' }),
                    text: 'Waiting jobs',
                  },
                ]
              : []),
            { to: JOBS_HISTORY, text: 'Finished jobs' },
          ]}
        />
      }
    >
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
              <CountLine
                items={[
                  { count: running, word: 'running' },
                  { count: waiting.length, word: 'waiting for a runner' },
                ]}
              />
              <InlineFacts
                items={[
                  {
                    name: 'Longest wait now',
                    value: longest ? (
                      <JobLink
                        job={{
                          id: longest.id,
                          runId: longest.run.id,
                          name: longest.job.name,
                        }}
                      >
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
    <Card
      title="Machines"
      count={machines.state === 'ready' ? machines.data.items.length : undefined}
      to={MACHINES_PATH}
      footer={<OpenLinks links={[{ to: MACHINES_PATH, text: 'Open Machines' }]} />}
    >
      <Load result={machines} what="machines" reload={noReload}>
        {({ items }) => {
          const lines = machineLines(items);
          const online = lines.filter((l) => l.kind !== 'off').length;
          const busy = lines.reduce((n, l) => n + l.busy, 0);
          const slots = lines.reduce((n, l) => n + l.total, 0);
          return (
            <>
              <QuietLine>
                {online} of {lines.length} online, {busy} of {slots} slots busy.
              </QuietLine>
              <UnitBlocks
                label="Machines, problems first"
                items={lines.map((l) => ({
                  key: l.id,
                  head: (
                    <>
                      <TextLink to={`${MACHINES_PATH}/${l.id}`}>{l.name}</TextLink>{' '}
                      <Status kind={l.kind} word={l.word} />
                    </>
                  ),
                  aside: <SlotRow used={l.busy} total={l.total} />,
                  line: (
                    [
                      ['CPU', `CPU of ${l.name}`, l.cpu, undefined],
                      ['Memory', `Memory of ${l.name}`, l.mem, undefined],
                      ['Disk', `Disk used on ${l.name}`, l.disk, 80],
                    ] as const
                  ).map(([word, label, value, warnAt]) => (
                    <span key={word}>
                      {word}{' '}
                      {value === undefined ? (
                        'no data'
                      ) : (
                        <PercentMeter
                          label={label}
                          value={Math.round(value)}
                          warnAt={warnAt}
                        />
                      )}
                    </span>
                  )),
                }))}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

const notTaking = (r: Pick<Schemas['Runner'], 'state'>): boolean =>
  ['offline', 'draining'].includes(runnerBucket(r));

function RunnersCard() {
  const client = useClient();
  const tick = useRefreshTick();
  const runners = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { signal })),
    [],
    [tick],
  ).result;
  const anyOffline = runners.state === 'ready' && runners.data.items.some(notTaking);
  return (
    <Card
      title="Runners"
      count={runners.state === 'ready' ? runners.data.items.length : undefined}
      to={RUNNERS_PATH}
      footer={
        <OpenLinks
          links={[
            { to: RUNNERS_PATH, text: 'Open Runners' },
            ...(anyOffline
              ? [
                  {
                    to: listPath(RUNNERS_PATH, { state: 'offline' }),
                    text: 'Offline runners',
                  },
                ]
              : []),
          ]}
        />
      }
    >
      <Load result={runners} what="runners" reload={noReload}>
        {({ items }) => {
          const order: RunnerBucket[] = ['busy', 'idle', 'draining', 'offline'];
          const strip: StateStripItem[] = order
            .map((b) => ({
              key: b,
              kind: RUNNER_BUCKET[b].kind,
              word: RUNNER_BUCKET[b].word,
              count: items.filter((r) => runnerBucket(r) === b).length,
            }))
            .filter((i) => i.count > 0);
          // Failed runners are listed one by one; runners that are off or not taking jobs, grouped by their machine.
          const failed = items.filter((r) => runnerBucket(r) === 'failed');
          const byMachine = new Map<string, { name: string; id: string; n: number }>();
          for (const r of items.filter(notTaking)) {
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
              {failed.length + byMachine.size === 0 ? (
                <QuietLine>
                  <Status kind="ok" word="Every runner takes jobs." />
                </QuietLine>
              ) : (
                <StateLines
                  label="Runners that need a look"
                  items={[
                    ...failed.map((r) => ({
                      key: `failed-${r.id}`,
                      state: <Status kind="failed" word="failed" />,
                      body: (
                        <TextLink to={runnerPath(r.id)}>
                          {r.name} on {r.machine_name}
                        </TextLink>
                      ),
                    })),
                    ...[...byMachine.values()].map((m) => ({
                      key: `off-${m.id}`,
                      state: <Status kind="off" word="not taking jobs" />,
                      body: (
                        <TextLink to={listPath(RUNNERS_PATH, { machine: m.id })}>
                          {plural(m.n, 'runner', 'runners')} on {m.name}
                        </TextLink>
                      ),
                    })),
                  ]}
                />
              )}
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
  const warnings = mapLoaded(findings, warningsOf);
  const kinds = warnings.state === 'ready' ? groupWarnings(warnings.data).length : 0;
  return (
    <Card
      title="Warnings and errors"
      count={warnings.state === 'ready' ? warnings.data.length : undefined}
      to="/doctor"
      footer={
        <OpenLinks
          links={[
            {
              to: '/doctor',
              text:
                kinds > WARN_MAX
                  ? `Open Doctor, ${kinds - WARN_MAX} more`
                  : 'Open Doctor',
            },
          ]}
        />
      }
    >
      <Load result={warnings} what="warnings" reload={noReload}>
        {(all) => {
          const errors = all.filter((w) => w.kind === 'failed').length;
          const groups = groupWarnings(all);
          return all.length === 0 ? (
            <QuietLine>
              <Status kind="ok" word="Nothing needs you now." />
            </QuietLine>
          ) : (
            <>
              <QuietLine>
                {plural(errors, 'error', 'errors')},{' '}
                {plural(all.length - errors, 'warning', 'warnings')}, worst first.
              </QuietLine>
              <StateLines
                label="Warnings and errors, worst first"
                items={groups.slice(0, WARN_MAX).map((g) => ({
                  key: g.key,
                  state: <Status kind={g.kind} word={g.word} />,
                  body: (
                    <TextLink to={g.to}>
                      {g.count > 1 ? `${g.title} (${g.count})` : g.title}
                    </TextLink>
                  ),
                }))}
              />
            </>
          );
        }}
      </Load>
    </Card>
  );
}

// ------------------------------------------------------------------------------------------ the page

/** The title line: the page's counts and the live mark. A count shows once its list has loaded. */
function Top() {
  const t = useNow() / 1000;
  const live = useLiveRuns();
  const jobs = useLiveJobs();
  const machines = useMachines().result;
  const findings = useDoctorFindings();
  const facts: SummaryItem[] = [];
  if (live.state === 'ready')
    facts.push({
      count: live.data.rows.length,
      word: 'run active',
      plural: 'runs active',
    });
  if (jobs.state === 'ready')
    facts.push({
      count: jobs.data.rows.length,
      word: 'job active',
      plural: 'jobs active',
    });
  if (machines.state === 'ready')
    facts.push({
      count: machines.data.items.filter((m) => m.online).length,
      word: 'machine online',
      plural: 'machines online',
    });
  if (findings.state === 'ready')
    facts.push({
      count: warningsOf(findings.data).length,
      word: 'needs you',
      plural: 'need you',
      tone: 'warning',
    });
  const at = clockSeconds(t);
  return (
    <PageHeader
      title="CRSP"
      facts={facts}
      live={{
        at,
        text: `Live. Every card updates as the runners and machines report (${at}).`,
      }}
    />
  );
}

export function OverviewPage() {
  return <Reloadable>{() => <Overview />}</Reloadable>;
}

function Overview() {
  return (
    <Page>
      <Top />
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
