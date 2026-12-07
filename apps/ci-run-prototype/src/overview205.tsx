// LOOK205 (owner ask, 07 Dec): the CRSP overview, the first page. One dense screen of six cards: Repositories, Runs now,
// Jobs now, Machines, Runners, Warnings and errors. Every number comes from the same demo data and helpers as the page
// the card opens, so the counts agree; every card opens that page. Shared parts only (CORE-2): Card, StateStrip, Spark,
// Meter (Bar), BarList, SlotRow, Status. Demo data only; it moves with the sim clock (`?pause=1` holds it).
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  BarList,
  Card,
  CardGrid,
  Meter,
  Page,
  PageHeader,
  SlotRow,
  Spark,
  StateStrip,
  Status,
  TextLink,
  type StateStripItem,
  type StatusKind,
} from '@crsp/ui';
import { clock, dur, machineById, repoShort } from './data';
import { problemsAt, type Problem } from './doctor6';
import { allRepos, problemsOn, repoIsOff } from './elements9';
import { ALL_RUNS, isLiveJob, jobItems, liveRunsOf, queuedJobsOf } from './ia11';
import { machineRows } from './machines8';
import { Live } from './pages5';
import { Bar } from './bars11';
import { demoOn } from './demo';
import { placePath, REPOSITORIES_PATH, runnerOfMachine, type Place } from './places';
import { MACHINES_PATH, jobPath, machinePath, runPath } from './pool';
import { RUNNER_STATE, runnerRows } from './pool11';
import {
  JOBS_LIVE,
  REPOSITORIES_LIVE,
  RUNNERS_PATH,
  RUNS_HISTORY,
  RUNS_LIVE,
} from './reporting11';
import { KIND } from './runs10';
import {
  PAST,
  RUNNING,
  endTOf,
  jobStateAt,
  runLabel,
  runStateAt,
  type TRun,
} from './runlists10';
import { useSim } from './sim';
import { useStore, type Store } from './store';

export const OVERVIEW_PATH = '/overview';

const DAY = 24 * 3600;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------------------------------------------------------
// Data: the same helpers the Repositories, Runs, Jobs, Machines, Runners and Doctor pages use

/** Runs that are live now, as Pool > Runs (Live) counts them. */
const liveRuns = (t: number) =>
  RUNNING.filter((r) => runStateAt(r, t) !== 'passed' && runStateAt(r, t) !== 'failed');

/** How many runs were active at a clock second (started and not yet ended). */
function runsActiveAt(at: number, t: number): number {
  return ALL_RUNS.filter((r) => {
    if (r.startT > at || r.startT > t) return false;
    const end = r.result === undefined ? Infinity : endTOf(r);
    return at < end;
  }).length;
}

/** How many jobs ran at a clock second, over every run. */
function jobsRunningAt(at: number, t: number): number {
  let n = 0;
  for (const r of ALL_RUNS) {
    if (r.startT > at || r.startT > t) continue;
    for (const j of r.jobs) if (jobStateAt(j, at - r.startT).state === 'running') n += 1;
  }
  return n;
}

/** The value at a share of the sorted list (nearest rank). */
function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))] ?? 0;
}

/** Where a finding is fixed. A runner the demo pool does not list has no page of its own (its address answers Not
 * found), so it opens its machine's page at the problem instead. */
function fixPath(at: Place, id: string): string {
  if (at.kind === 'runner') {
    const m = machineById(at.machine);
    if (!m || !runnerOfMachine(m, at.runner))
      return placePath({ kind: 'machine', id: at.machine }, id);
  }
  return placePath(at, id);
}

const runLink = (r: TRun) => `${runPath(r.link)}?run=${r.id}`;

/** Worst first: a failure, then something waiting, then a note. */
const SEVERITY: Record<StatusKind, number> = {
  failed: 0,
  waiting: 1,
  running: 2,
  info: 3,
  off: 4,
  ok: 5,
};

interface Warning {
  key: string;
  kind: StatusKind;
  word: string;
  title: string;
  where: string;
  to: string;
}

/** Every warning and error: the Doctor findings (the header's Needs you count), then the update that is ready. */
function warningsOf(problems: readonly Problem[]): Warning[] {
  const out: Warning[] = problems.map((p) => {
    const at = p.at?.[0];
    return {
      key: p.id,
      kind: p.kind,
      word: p.word,
      title: p.title,
      where: at ? 'Opens where you fix it' : 'Opens Doctor',
      to: at ? fixPath(at, p.id) : `/doctor#problem-${p.id}`,
    };
  });
  if (demoOn('update'))
    out.push({
      key: 'update',
      kind: 'info',
      word: 'update',
      title: 'v0.1.29 is ready, installs tonight 02:00',
      where: 'Opens Updates',
      to: '/settings/updates',
    });
  return out.sort((a, b) => SEVERITY[a.kind] - SEVERITY[b.kind]);
}

// ---------------------------------------------------------------------------------------------------------------
// The six cards

function OpenLinks({ links }: { links: readonly { to: string; text: string }[] }) {
  return (
    <p className="p-ov-open">
      {links.map((l, i) => (
        <span key={l.to}>
          {i ? ' · ' : ''}
          <TextLink to={l.to}>{l.text}</TextLink>
        </span>
      ))}
    </p>
  );
}

/** The key numbers of a card on one line: `16 running · 1 waiting`. The words carry the meaning, never a colour. */
function Nums({ items }: { items: readonly { n: number | string; word: string }[] }) {
  return (
    <p className="p-ov-nums">
      {items.map((i, at) => (
        <span key={i.word}>
          {at ? <span aria-hidden="true"> · </span> : null}
          <strong className="p-ov-nums__n">{i.n}</strong> {i.word}
        </span>
      ))}
    </p>
  );
}

/** Named rows of one part each (a bar, a spark, a meter): the name in a column, the part beside it. */
function Rows({ items }: { items: readonly { name: string; value: ReactNode }[] }) {
  return (
    <dl className="p-ov-rows">
      {items.map((i) => (
        <div key={i.name} className="p-ov-rows__row">
          <dt>{i.name}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function stripLabel(items: readonly StateStripItem[], noun: string): string {
  const all = items.reduce((n, i) => n + i.count, 0);
  return `${all} ${noun}: ${items.map((i) => `${i.count} ${i.word}`).join(', ')}`;
}

function RepositoriesCard({
  t,
  s,
  problems,
}: {
  t: number;
  s: Store;
  problems: Problem[];
}) {
  const repos = allRepos(s);
  const needs = repos.filter(
    (r) => problemsOn(problems, { kind: 'repo', repo: r }).length,
  );
  const off = repos.filter((r) => !needs.includes(r) && repoIsOff(r, s));
  const using = repos.length - needs.length - off.length;
  const strip: StateStripItem[] = [
    { key: 'using', kind: 'ok' as const, word: 'using the pool', count: using },
    { key: 'needs', kind: 'failed' as const, word: 'need you', count: needs.length },
    { key: 'off', kind: 'off' as const, word: 'not using the pool', count: off.length },
  ].filter((i) => i.count > 0);
  const day = PAST.filter((r) => endTOf(r) >= t - DAY && endTOf(r) <= t);
  const passed = day.filter((r) => r.result === 'passed').length;
  const rate = day.length ? Math.round((passed / day.length) * 100) : 0;
  const active = repos.reduce((n, r) => n + liveRunsOf(r, t).length, 0);
  const queued = repos.reduce((n, r) => n + queuedJobsOf(r, t), 0);
  const counts = new Map<string, number>();
  for (const r of [...day, ...RUNNING.filter((x) => x.startT <= t)])
    counts.set(r.repo, (counts.get(r.repo) ?? 0) + 1);
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([repo, n]) => ({
      key: repo,
      label: repoShort(repo),
      value: n,
      text: plural(n, 'run', 'runs'),
      linkName: `Open the runs of ${repoShort(repo)}`,
      to: `${RUNS_HISTORY}?repo=${repo}`,
    }));
  return (
    <Card
      title="Repositories"
      count={repos.length}
      to={REPOSITORIES_LIVE}
      footer={
        <OpenLinks
          links={[
            { to: REPOSITORIES_LIVE, text: 'Open Repositories' },
            ...(needs.length
              ? [
                  {
                    to: `${REPOSITORIES_PATH}?state=needs`,
                    text: `Fix ${plural(needs.length, 'repository', 'repositories')}`,
                  },
                ]
              : []),
          ]}
        />
      }
    >
      <StateStrip items={strip} label={stripLabel(strip, 'repositories')} />
      <Nums
        items={[
          { n: active, word: active === 1 ? 'active run' : 'active runs' },
          { n: queued, word: queued === 1 ? 'job waits' : 'jobs wait' },
        ]}
      />
      <Rows
        items={[
          {
            name: 'Passed, last 24 h',
            value: day.length ? (
              <Bar
                label={`${passed} of ${day.length} runs passed in the last 24 hours`}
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
    </Card>
  );
}

function RunsCard({ t }: { t: number }) {
  const live = liveRuns(t);
  const running = live.filter(
    (r) => runStateAt(r, t) === 'running' || runStateAt(r, t) === 'failing',
  );
  const failing = live.filter((r) => runStateAt(r, t) === 'failing').length;
  const queued = live.filter((r) => runStateAt(r, t) === 'waiting').length;
  const failedHour = PAST.filter(
    (r) => r.result === 'failed' && endTOf(r) >= t - 3600 && endTOf(r) <= t,
  ).length;
  // Runs active every 5 minutes over the last 2 hours, oldest first.
  const trend = Array.from({ length: 24 }, (_, i) => runsActiveAt(t - (23 - i) * 300, t));
  const newest = [...RUNNING.filter((r) => r.startT <= t), ...PAST]
    .sort((a, b) => b.startT - a.startT)
    .slice(0, 3);
  return (
    <Card
      title="Runs now"
      count={live.length}
      to={RUNS_LIVE}
      footer={
        <OpenLinks
          links={[
            { to: RUNS_LIVE, text: 'Open Runs' },
            { to: `${RUNS_HISTORY}?result=failed`, text: 'Failed runs' },
          ]}
        />
      }
    >
      <Nums
        items={[
          { n: running.length, word: 'running' },
          ...(failing ? [{ n: failing, word: 'failing' }] : []),
          { n: queued, word: 'queued' },
          { n: failedHour + failing, word: 'failed, last hour' },
        ]}
      />
      <Rows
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
      <ul className="p-ov-list" aria-label="Newest runs">
        {newest.map((r) => {
          const st = runStateAt(r, t);
          return (
            <li key={r.id}>
              <Status kind={KIND[st]} word={st} />{' '}
              <Link className="ds-link" to={runLink(r)} title={runLabel(r)}>
                {runLabel(r)}
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function JobsCard({ t }: { t: number }) {
  const all = jobItems(t);
  const live = all.filter(isLiveJob);
  const running = live.filter((j) => j.state === 'running').length;
  const waiting = live.filter((j) => j.state === 'waiting');
  const longest = [...waiting].sort((a, b) => b.waited - a.waited)[0];
  const waits = all.filter((j) => j.state !== 'waiting').map((j) => j.waited);
  const p50 = percentile(waits, 50);
  const p95 = percentile(waits, 95);
  const scale = Math.max(p95, 60);
  // Jobs running each minute over the last 30 minutes, oldest first.
  const trend = Array.from({ length: 30 }, (_, i) => jobsRunningAt(t - (29 - i) * 60, t));
  return (
    <Card
      title="Jobs now"
      count={live.length}
      to={JOBS_LIVE}
      footer={
        <OpenLinks
          links={[
            { to: JOBS_LIVE, text: 'Open Jobs' },
            ...(waiting.length ? [{ to: `${JOBS_LIVE}?state=waiting`, text: 'Waiting jobs' }] : []),
            { to: `${JOBS_LIVE}/history`, text: 'Finished jobs' },
          ]}
        />
      }
    >
      <Nums
        items={[
          { n: running, word: 'running' },
          { n: waiting.length, word: 'waiting for a runner' },
        ]}
      />
      <Rows
        items={[
          {
            name: 'Longest wait now',
            value: longest ? (
              <Link
                className="ds-link"
                to={`${jobPath(longest.job.link)}?job=${longest.job.id}`}
              >
                {dur(longest.waited)}, {longest.job.name}
              </Link>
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
    </Card>
  );
}

function MachinesCard({ t, s }: { t: number; s: Store }) {
  const rows = machineRows(t, s);
  const online = rows.filter((r) => r.state === 'online').length;
  const busy = rows.reduce((n, r) => n + r.busy, 0);
  const slots = rows.reduce((n, r) => n + r.total, 0);
  return (
    <Card
      title="Machines"
      count={rows.length}
      to={MACHINES_PATH}
      footer={<OpenLinks links={[{ to: MACHINES_PATH, text: 'Open Machines' }]} />}
    >
      <p className="p-ov-line">
        {online} of {rows.length} online, {busy} of {slots} slots busy.
      </p>
      <ul className="p-ov-machines" aria-label="Machines, problems first">
        {rows.map((r) => (
          <li key={r.m.id} className="p-ov-machine">
            <span className="p-ov-machine__head">
              <Link className="ds-link" to={machinePath(r.m.id)}>
                {r.m.name}
              </Link>{' '}
              <Status
                kind={r.kind}
                word={r.problem && r.state === 'online' ? 'needs a look' : r.state}
              />
            </span>
            <span className="p-ov-machine__slots">
              <SlotRow used={r.busy} total={r.total} />
            </span>
            <span className="p-ov-machine__bars">
              <span>
                CPU{' '}
                {r.cpu === undefined ? (
                  'no data'
                ) : (
                  <Bar label={`CPU of ${r.m.name}`} value={r.cpu} />
                )}
              </span>
              <span>
                Memory{' '}
                {r.mem === undefined ? (
                  'no data'
                ) : (
                  <Bar label={`Memory of ${r.m.name}`} value={r.mem} />
                )}
              </span>
              <span>
                Disk{' '}
                {r.diskUsed === undefined ? (
                  'no data'
                ) : (
                  <Bar
                    label={`Disk used on ${r.m.name}`}
                    value={r.diskUsed}
                    warnAt={80}
                  />
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function RunnersCard({ t, problems }: { t: number; problems: Problem[] }) {
  const rows = runnerRows(t);
  const strip: StateStripItem[] = (['busy', 'idle', 'draining', 'offline'] as const)
    .map((st) => ({
      key: st,
      kind: RUNNER_STATE[st].kind,
      word: RUNNER_STATE[st].word,
      count: rows.filter((r) => r.state === st).length,
    }))
    .filter((i) => i.count > 0);
  // Failed runners are the Doctor findings on a runner; offline runners are grouped by their machine.
  const failed = problems.filter((p) => p.at?.some((x) => x.kind === 'runner'));
  const offline = new Map<string, { name: string; id: string; n: number }>();
  for (const r of rows.filter((x) => x.state === 'offline' || x.state === 'draining')) {
    const cur = offline.get(r.m.id) ?? { name: r.m.name, id: r.m.id, n: 0 };
    cur.n += 1;
    offline.set(r.m.id, cur);
  }
  const look = failed.length + offline.size;
  return (
    <Card
      title="Runners"
      count={rows.length}
      to={RUNNERS_PATH}
      footer={
        <OpenLinks
          links={[
            { to: RUNNERS_PATH, text: 'Open Runners' },
            ...(offline.size ? [{ to: `${RUNNERS_PATH}?state=offline`, text: 'Offline runners' }] : []),
          ]}
        />
      }
    >
      <StateStrip items={strip} label={stripLabel(strip, 'runners')} />
      {look === 0 ? (
        <p className="p-ov-line">
          <Status kind="ok" word="Every runner takes jobs." />
        </p>
      ) : (
        <ul className="p-ov-list" aria-label="Runners that need a look">
          {failed.map((p) => {
            const at = p.at?.find((x) => x.kind === 'runner') ?? p.at?.[0];
            return (
              <li key={p.id}>
                <Status kind="failed" word="failed" />{' '}
                <Link className="ds-link" to={at ? fixPath(at, p.id) : '/doctor'}>
                  {p.title}
                </Link>
              </li>
            );
          })}
          {[...offline.values()].map((m) => (
            <li key={m.id}>
              <Status kind="off" word="not taking jobs" />{' '}
              <Link className="ds-link" to={`${RUNNERS_PATH}?machine=${m.id}`}>
                {plural(m.n, 'runner', 'runners')} on {m.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const WARN_MAX = 6;

function WarningsCard({ problems }: { problems: Problem[] }) {
  const all = warningsOf(problems);
  const shown = all.slice(0, WARN_MAX);
  const errors = all.filter((w) => w.kind === 'failed').length;
  return (
    <Card
      title="Warnings and errors"
      count={all.length}
      to="/doctor"
      footer={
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
      }
    >
      {all.length === 0 ? (
        <p className="p-ov-line">
          <Status kind="ok" word="Nothing needs you now." />
        </p>
      ) : (
        <>
          <p className="p-ov-line">
            {plural(errors, 'error', 'errors')},{' '}
            {plural(all.length - errors, 'warning', 'warnings')}, worst first.
          </p>
          <ul className="p-ov-list" aria-label="Warnings and errors, worst first">
            {shown.map((w) => (
              <li key={w.key}>
                <Status kind={w.kind} word={w.word} />{' '}
                <Link className="ds-link" to={w.to} title={`${w.title}. ${w.where}.`}>
                  {w.title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The page

export function OverviewScreen() {
  const { t } = useSim();
  const s = useStore();
  const problems = problemsAt(t, s);
  const runs = liveRuns(t).length;
  const jobs = jobItems(t).filter(isLiveJob).length;
  const machines = machineRows(t, s);
  const online = machines.filter((m) => m.state === 'online').length;
  return (
    <Page>
      <PageHeader
        title="CRSP"
        lead={`${plural(runs, 'run', 'runs')} and ${plural(jobs, 'job', 'jobs')} active on ${online} of ${machines.length} machines online. ${
          problems.length
            ? `${plural(problems.length, 'thing needs', 'things need')} you.`
            : 'Nothing needs you.'
        } A card opens its page.`}
      />
      <Live
        text={`Live. Every card updates as the runners and machines report (${clock(t)}).`}
      />
      <CardGrid columns={3}>
        <RepositoriesCard t={t} s={s} problems={problems} />
        <RunsCard t={t} />
        <JobsCard t={t} />
        <MachinesCard t={t} s={s} />
        <RunnersCard t={t} problems={problems} />
        <WarningsCard problems={problems} />
      </CardGrid>
    </Page>
  );
}
