// LOOK198 (D303-D305): the reporting screens. Repositories, Runs and Jobs, each with Live and History, filtered by
// repository, machine and runner, and offered as a list, a timeline or the layout's own visual (the same data in
// each view). LOOK212 (WP-M, WP-B): every row is a record of the ONE model (model.ts) at the clock second t; the row's
// id is the page it opens. Facts come from facts.tsx, timelines from the two adapters, states from states.ts, links
// from links.tsx, words from words.ts. No CPU or memory in a run or job list (owner, 07 Dec): resource use is per job,
// on the job page.
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CappedList,
  DateTime,
  FactGrid,
  Message,
  Page,
  PageControls,
  PageHeader,
  Pane,
  Segmented,
  Status,
  Table,
  TextLink,
  type Column,
} from '@crsp/ui';
import { clock, dur, repoShort } from './data';
import {
  MACHINE_CHOICES,
  RUNNER_CHOICES,
  RUN_REPOS,
  finishedJobs,
  finishedRuns,
  isLiveJob,
  jobItems,
  lastRuns,
  liveRuns,
  liveRunsOf,
  machinesOfRun,
  matchesWhere,
  queuedJobsOf,
  runAt,
  runningJobsOf,
  whereOfRun,
  type JobItem,
  type RunView,
} from './model';
import { allRepos } from './elements9';
import { Bar } from './bars11';
import { fact, freshLive } from './parts';
import { msAt } from './pool';
import { jobStatus, repoStatus, runStatus, type RepoState } from './states';
import { jobFacts, runFacts } from './facts';
import {
  JOBS_HISTORY,
  JOBS_ISSUES,
  JOBS_LIVE,
  JobLink,
  MachineLink,
  REPOSITORIES_HISTORY,
  REPOSITORIES_LIVE,
  RUNS_HISTORY,
  RUNS_LIVE,
  RepoLink,
  RunLink,
  RunnerLink,
  listPath,
  runnerPath,
} from './links';
import { TAB_WORDS, TOP_WORDS, WORDS, issuesLabel, refOf, runLabel } from './words';
import { PageTabs, usePageTab, type PageTab } from './pagetabs';
import { useSim } from './sim';
import { useStore } from './store';
import { FilterBar, useQueryFilters, type FilterDef } from './filterbar';
import { RunPicker, RunsTimeline, usePickedRuns } from './runstimeline204';
import { JobStepsTimeline } from './timeline207';
import { VisualBody } from './visual';
import type { LayoutVisual } from './visuals';

export {
  JOBS_HISTORY,
  JOBS_ISSUES,
  JOBS_LIVE,
  REPOSITORIES_HISTORY,
  REPOSITORIES_LIVE,
  RUNNERS_PATH,
  RUNS_HISTORY,
  RUNS_LIVE,
} from './links';
/** The runner page (kept by name for pool11; the one builder is links.tsx `runnerPath`). */
export const runnerPage = runnerPath;

// ---------------------------------------------------------------------------------------------------------------
// Small shared bits

/** One value of the address (`?view=`), so a choice survives a reload and a link can set it. */
function useParam(name: string): [string, (v: string) => void] {
  const [p, setP] = useSearchParams();
  return [
    p.get(name) ?? '',
    (v: string) =>
      setP(
        (old) => {
          const n = new URLSearchParams(old);
          if (v) n.set(name, v);
          else n.delete(name);
          return n;
        },
        { replace: true },
      ),
  ];
}

type View = 'list' | 'timeline' | 'visual';

function ViewSwitch({
  view,
  onChange,
  visual,
}: {
  view: View;
  onChange: (v: View) => void;
  visual: LayoutVisual;
}) {
  return (
    <Segmented<View>
      label="View"
      allLabel={null}
      value={view}
      onChange={(v) => onChange(v || 'list')}
      options={[
        { value: 'list', label: 'List' },
        { value: 'timeline', label: 'Timeline' },
        { value: 'visual', label: visual.name },
      ]}
    />
  );
}

/** LOOK210: Live and History are a switch inside the page; each value keeps its own address. */
function HistorySwitch({
  live,
  history,
  now,
}: {
  live: string;
  history: string;
  now: 'live' | 'history';
}) {
  const navigate = useNavigate();
  return (
    <Segmented<'live' | 'history'>
      label="Show"
      allLabel={null}
      value={now}
      onChange={(v) => void navigate(v === 'history' ? history : live)}
      options={[
        { value: 'live', label: 'Live' },
        { value: 'history', label: 'History' },
      ]}
    />
  );
}

/** The filters of Runs and Jobs in the address; choosing another machine drops a runner that is not on it (D304). */
function useFilters(): [Record<string, string>, (id: string, v: string) => void] {
  return useQueryFilters(
    ['repo', 'machine', 'runner', 'result', 'state', 'q'],
    (n, id, v) => {
      const runner = n.get('runner');
      if (id === 'machine' && v && runner && !runner.startsWith(`${v}/`))
        n.delete('runner');
    },
  );
}

function whereDefs(machine: string, runner: string): FilterDef[] {
  return [
    {
      id: 'machine',
      label: WORDS.machine,
      value: machine,
      allLabel: 'Every machine',
      options: MACHINE_CHOICES,
    },
    {
      id: 'runner',
      label: WORDS.runner,
      value: runner,
      allLabel: 'Every runner',
      options: RUNNER_CHOICES.filter(
        (r) => !machine || r.value.startsWith(`${machine}/`),
      ),
    },
  ];
}

const repoDef = (repo: string): FilterDef => ({
  id: 'repo',
  label: WORDS.repo,
  value: repo,
  allLabel: 'Every repository',
  options: RUN_REPOS.map((r) => ({ value: r, label: repoShort(r) })),
});

const resultDef = (result: string, jobs: boolean): FilterDef => ({
  id: 'result',
  label: WORDS.result,
  kind: 'chips',
  value: result,
  allLabel: 'All',
  options: [
    { value: 'passed', label: 'Passed' },
    { value: 'failed', label: 'Failed' },
    ...(jobs ? [{ value: 'timed out', label: 'Timed out' }] : []),
    { value: 'cancelled', label: 'Cancelled' },
  ],
});

/** The results of the last runs as marks: a glyph and, for a screen reader, the count in words (UX-58). */
function Marks({ runs }: { runs: readonly RunView[] }) {
  if (runs.length === 0) return <>no run yet</>;
  const passed = runs.filter((r) => r.state === 'passed').length;
  const text = `${passed} of ${runs.length} passed, newest first: ${runs.map((r) => runStatus(r.state).word).join(', ')}`;
  return (
    <span className="p-marks" role="img" aria-label={text} title={text}>
      {runs.map((r) => (
        <span
          key={r.def.id}
          className="p-mark"
          data-mark={runStatus(r.state).kind}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

const passRate = (runs: readonly RunView[]) =>
  Math.round(
    (runs.filter((r) => r.state === 'passed').length / Math.max(1, runs.length)) * 100,
  );

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------------------------------------------------------
// Repositories (D303): the first screen

interface RepoRow {
  repo: string;
  name: string;
  active: number;
  queued: number;
  last: RunView[];
  state: RepoState;
}

function repoRows(repos: readonly string[], t: number): RepoRow[] {
  return repos
    .map((repo): RepoRow => {
      const active = liveRunsOf(repo, t).length;
      const queued = queuedJobsOf(repo, t);
      return {
        repo,
        name: repoShort(repo),
        active,
        queued,
        last: lastRuns(repo, t),
        state: active
          ? queued && !runningJobsOf(repo, t)
            ? 'waiting'
            : 'active'
          : 'idle',
      };
    })
    .sort(
      (a, b) =>
        b.active - a.active || b.queued - a.queued || a.name.localeCompare(b.name),
    );
}

export function RepositoriesLiveScreen() {
  const { t } = useSim();
  const s = useStore();
  const [fv, setFv] = useFilters();
  const q = fv.q ?? '';
  const f = (fv.state ?? '') as '' | RepoState;
  const rows = repoRows(allRepos(s), t);
  const shown = rows.filter(
    (r) => (!f || r.state === f) && r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const active = rows.reduce((n, r) => n + r.active, 0);
  const queued = rows.reduce((n, r) => n + r.queued, 0);
  const columns: Column<RepoRow>[] = [
    {
      id: 'state',
      header: WORDS.status,
      cell: (r) => <Status {...repoStatus(r.state)} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'name',
      header: WORDS.repo,
      grow: 2,
      cell: (r) => <RepoLink repo={r.repo} />,
      sort: (r) => r.name,
      title: (r) => r.repo,
      line: 1,
    },
    {
      id: 'active',
      header: 'Active runs',
      cell: (r) => String(r.active),
      sort: (r) => r.active,
      line: 2,
    },
    {
      id: 'queued',
      header: 'Waiting jobs',
      cell: (r) => String(r.queued),
      sort: (r) => r.queued,
      line: 2,
    },
    {
      id: 'last',
      header: 'Last 10 runs',
      cell: (r) => <Marks runs={r.last} />,
      sort: (r) => r.last.filter((x) => x.state === 'passed').length,
      line: 2,
    },
    {
      id: 'rate',
      header: 'Passed',
      cell: (r) =>
        r.last.length ? (
          <Bar
            label={`Passed of the last ${r.last.length} runs of ${r.name}`}
            value={passRate(r.last)}
            warnAt={101}
          />
        ) : (
          'no run yet'
        ),
      secondary: true,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Repositories"
        facts={[
          fact(active, TOP_WORDS.runsGoing),
          fact(queued, TOP_WORDS.jobsWaiting, 'warning'),
        ]}
        live={freshLive(clock(t), 'runner')}
        controls={
          <>
            <HistorySwitch
              live={REPOSITORIES_LIVE}
              history={REPOSITORIES_HISTORY}
              now="live"
            />
            <FilterBar
              label="Repositories"
              search={{
                value: q,
                onChange: (v) => setFv('q', v),
                label: 'Search repositories',
              }}
              filters={[
                {
                  id: 'state',
                  label: WORDS.status,
                  kind: 'chips',
                  allLabel: 'All',
                  value: f,
                  options: [
                    { value: 'active', label: 'Running' },
                    { value: 'waiting', label: 'Waiting' },
                    { value: 'idle', label: 'Idle' },
                  ],
                },
              ]}
              onChange={(_id, v) => setFv('state', v)}
              count={plural(shown.length, 'repository', 'repositories')}
            />
          </>
        }
      />
      <Pane title="Repositories" count={shown.length}>
        <Table
          caption="Repositories with their active runs, waiting jobs and last 10 runs"
          columns={columns}
          rows={shown}
          rowKey={(r) => r.repo}
          rowLabel={(r) => r.name}
          fold="lines"
          detail={{
            label: 'Runs',
            rowOpen: true,
            render: (r) => <RepoRuns repo={r.repo} t={t} />,
          }}
        />
      </Pane>
    </Page>
  );
}

function RepoRuns({ repo, t }: { repo: string; t: number }) {
  const live = liveRunsOf(repo, t);
  if (live.length === 0) return <Message tone="note">{WORDS.noRepoRun}</Message>;
  return <RunsTimeline runs={live} t={t} label={`Runs of ${repoShort(repo)}`} />;
}

export function RepositoriesHistoryScreen() {
  const { t } = useSim();
  const s = useStore();
  const rows = repoRows(allRepos(s), t);
  const columns: Column<RepoRow>[] = [
    {
      id: 'name',
      header: WORDS.repo,
      grow: 2,
      cell: (r) => <RepoLink repo={r.repo} history />,
      sort: (r) => r.name,
      line: 1,
    },
    { id: 'last', header: 'Last 10 runs', cell: (r) => <Marks runs={r.last} />, line: 1 },
    {
      id: 'rate',
      header: 'Passed',
      cell: (r) =>
        r.last.length ? (
          <Bar
            label={`Passed of the last ${r.last.length} runs of ${r.name}`}
            value={passRate(r.last)}
            warnAt={101}
          />
        ) : (
          'no run yet'
        ),
      sort: (r) => passRate(r.last),
      line: 2,
    },
    {
      id: 'took',
      header: 'Average run',
      cell: (r) =>
        r.last.length
          ? dur(r.last.reduce((n, x) => n + x.elapsed, 0) / r.last.length)
          : 'no run yet',
      line: 2,
    },
    {
      id: 'when',
      header: 'Last run ended',
      cell: (r) =>
        r.last[0]?.endedAt !== undefined ? (
          <DateTime value={msAt(r.last[0].endedAt)} />
        ) : (
          'never'
        ),
      line: 2,
    },
  ];
  return (
    <Page>
      <PageHeader
        title="Repositories history"
        facts={[fact(rows.length, TOP_WORDS.repositories)]}
        controls={
          <HistorySwitch
            live={REPOSITORIES_LIVE}
            history={REPOSITORIES_HISTORY}
            now="history"
          />
        }
      />
      <Pane title="Repositories" count={rows.length}>
        <Table
          caption="Repositories with their finished runs"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.repo}
          rowLabel={(r) => r.name}
          fold="lines"
        />
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Runs (D303): Live and History

const runFilter = (
  runs: readonly RunView[],
  repo: string,
  machine: string,
  runner: string,
): RunView[] =>
  runs.filter(
    (r) =>
      (!repo || r.def.repo === repo) &&
      (!machine && !runner ? true : matchesWhere(whereOfRun(r), machine, runner)),
  );

const machineNames = (r: RunView) => machinesOfRun(r).map((m) => m.name);

function runColumns(history: boolean): Column<RunView>[] {
  return [
    {
      id: 'status',
      header: WORDS.status,
      cell: (r) => <Status {...runStatus(r.state)} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 2,
      cell: (r) => (
        <RunLink run={r.def}>
          {r.def.title} · {r.def.workflow} #{r.def.number}
        </RunLink>
      ),
      title: (r) => runLabel(r.def),
      line: 1,
    },
    {
      id: 'repo',
      header: WORDS.repo,
      grow: 2,
      cell: (r) => <RepoLink repo={r.def.repo} history={history} />,
      sort: (r) => r.def.repo,
      line: 2,
    },
    { id: 'ref', header: WORDS.ref, cell: (r) => refOf(r.def), grow: 1, line: 2 },
    {
      id: 'machines',
      header: WORDS.machines,
      cell: (r) => <CappedList items={machineNames(r)} />,
      title: (r) => machineNames(r).join(', '),
      grow: 1,
      secondary: true,
    },
    {
      id: 'time',
      header: history ? WORDS.took : WORDS.runningFor,
      cell: (r) => dur(r.elapsed),
      sort: (r) => r.elapsed,
      line: 1,
      end: true,
    },
    {
      id: 'when',
      header: history ? WORDS.ended : WORDS.started,
      cell: (r) => (
        <DateTime value={msAt(history ? (r.endedAt ?? r.startAt) : r.startAt)} />
      ),
      sort: (r) => (history ? (r.endedAt ?? 0) : r.startAt),
      line: 2,
    },
  ];
}

/** The detail under a run row: the run's facts (what the columns do not show) and its jobs on its own clock. */
function RunDetail({ run, t }: { run: RunView; t: number }) {
  return (
    <div className="p-detail207">
      <FactGrid dense items={runFacts(run, 'row')} />
      <RunsTimeline runs={[run]} t={t} />
    </div>
  );
}

export function RunsLiveScreen({ visual }: { visual: LayoutVisual }) {
  const { t } = useSim();
  const [view, setView] = useParam('view');
  const [f, setF] = useFilters();
  const running = runFilter(liveRuns(t), f.repo ?? '', f.machine ?? '', f.runner ?? '');
  const [picked, setPicked] = usePickedRuns(running);
  const failing = running.filter((r) => r.state === 'failing').length;
  const waiting = running.filter((r) => r.state === 'waiting').length;
  const v: View = view === 'timeline' || view === 'visual' ? view : 'list';
  const shown = running.filter((r) => picked.includes(r.def.id));
  return (
    <Page>
      <PageHeader
        title="Runs"
        facts={[
          fact(running.length, TOP_WORDS.going),
          fact(waiting, TOP_WORDS.waiting, 'warning'),
          fact(failing, TOP_WORDS.failed, 'danger'),
        ]}
        live={freshLive(clock(t), 'runner')}
        controls={
          <>
            <HistorySwitch live={RUNS_LIVE} history={RUNS_HISTORY} now="live" />
            <ViewSwitch
              view={v}
              onChange={(x) => setView(x === 'list' ? '' : x)}
              visual={visual}
            />
            {v === 'visual' ? null : (
              <FilterBar
                label="Runs"
                filters={[
                  repoDef(f.repo ?? ''),
                  ...whereDefs(f.machine ?? '', f.runner ?? ''),
                ]}
                onChange={setF}
                count={plural(running.length, 'run', 'runs')}
              />
            )}
          </>
        }
      />
      {v === 'visual' ? (
        <VisualBody visual={visual} />
      ) : (
        <>
          {running.length === 0 ? (
            <Message tone="note">{WORDS.noLiveRun}</Message>
          ) : v === 'timeline' ? (
            <Pane title="Timeline" count={shown.length}>
              <RunPicker runs={running} picked={picked} onPick={setPicked} />
              {shown.length === 0 ? (
                <Message tone="note">{WORDS.noPickedRun}</Message>
              ) : (
                <RunsTimeline runs={shown} t={t} />
              )}
            </Pane>
          ) : (
            <Table
              title="Going now"
              caption="Runs that wait or run now"
              columns={runColumns(false)}
              rows={running}
              rowKey={(r) => String(r.def.id)}
              rowLabel={(r) => runLabel(r.def)}
              fold="lines"
              detail={{
                label: WORDS.jobs,
                rowOpen: true,
                render: (r) => <RunDetail run={r} t={t} />,
              }}
            />
          )}
        </>
      )}
    </Page>
  );
}

export function RunsHistoryScreen() {
  const { t } = useSim();
  const [f, setF] = useFilters();
  const result = f.result ?? '';
  const all = finishedRuns(t);
  const past = runFilter(
    all.filter((r) => !result || r.state === result),
    f.repo ?? '',
    f.machine ?? '',
    f.runner ?? '',
  );
  return (
    <Page>
      <PageHeader
        title="Runs history"
        facts={[
          fact(all.length, TOP_WORDS.finished),
          fact(
            all.filter((r) => r.state === 'failed').length,
            TOP_WORDS.failed,
            'danger',
          ),
        ]}
        controls={
          <>
            <HistorySwitch live={RUNS_LIVE} history={RUNS_HISTORY} now="history" />
            <FilterBar
              label="Finished runs"
              filters={[
                resultDef(result, false),
                repoDef(f.repo ?? ''),
                ...whereDefs(f.machine ?? '', f.runner ?? ''),
              ]}
              onChange={setF}
              count={`${past.length} of ${all.length} runs`}
            />
          </>
        }
      />
      <Pane title="Finished runs" count={past.length}>
        {past.length === 0 ? (
          <Message tone="note">{WORDS.noFinishedRun}</Message>
        ) : (
          <Table
            caption="Finished runs"
            columns={runColumns(true)}
            rows={past}
            rowKey={(r) => String(r.def.id)}
            rowLabel={(r) => runLabel(r.def)}
            fold="lines"
            detail={{
              label: WORDS.jobs,
              rowOpen: true,
              render: (r) => <RunDetail run={r} t={t} />,
            }}
          />
        )}
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Jobs (D303): Live and History

/** The one job list's columns (Jobs live and history). No CPU or memory (owner, 07 Dec): those are on the job page. */
function jobColumns(history: boolean): Column<JobItem>[] {
  return [
    {
      id: 'status',
      header: WORDS.status,
      cell: (r) => <Status {...jobStatus(r.state)} />,
      sort: (r) => r.state,
      line: 1,
    },
    {
      id: 'job',
      header: WORDS.job,
      grow: 2,
      cell: (r) => <JobLink job={{ id: r.id, name: r.job.name }} />,
      title: (r) => r.job.name,
      sort: (r) => r.job.name,
      line: 1,
    },
    {
      id: 'run',
      header: WORDS.run,
      grow: 1,
      // LOOK207: the chain job -> run -> repository: the repository opens Runs filtered to it, the run its page.
      cell: (r) => (
        <>
          <RepoLink repo={r.run.repo} history={history} />{' '}
          <RunLink run={r.run} job={r.id} />
        </>
      ),
      title: (r) => runLabel(r.run),
      line: 3,
    },
    {
      id: 'machine',
      header: WORDS.machine,
      cell: (r) => <MachineLink id={r.job.machine} />,
      grow: 1,
      line: 2,
    },
    {
      id: 'runner',
      header: WORDS.runner,
      cell: (r) => <RunnerLink machine={r.job.machine} runner={r.job.runner} />,
      line: 2,
    },
    {
      id: 'wait',
      header: WORDS.waited,
      cell: (r) => dur(r.waited),
      sort: (r) => r.waited,
      secondary: true,
    },
    {
      id: 'time',
      header: history ? WORDS.took : WORDS.runningFor,
      cell: (r) => (r.state === 'waiting' ? 'not started' : dur(r.ran)),
      sort: (r) => r.ran,
      line: 1,
      end: true,
    },
  ];
}

/** The detail under a job row: what the columns do not show, and the job's steps on its clock (the job page's own). */
function JobDetail({ item, t }: { item: JobItem; t: number }) {
  const facts = jobFacts(item.view, 'row');
  return (
    <div className="p-detail207">
      {facts.length ? <FactGrid dense items={facts} /> : null}
      <JobStepsTimeline job={item.view} t={t} />
    </div>
  );
}

/** Every active job on one clock axis, grouped by its run: the same RunsTimeline as Runs > Timeline (LOOK204). */
function ActiveJobsTimeline({ items, t }: { items: readonly JobItem[]; t: number }) {
  const runs = [...new Set(items.map((i) => i.run.id))].map((id) => runAt(id, t));
  const ids = new Set(items.map((i) => i.id));
  return (
    <RunsTimeline
      runs={runs}
      t={t}
      keep={(j) => ids.has(j.def.id)}
      label="Active jobs"
      emptyText={WORDS.noLiveJob}
    />
  );
}

function JobsLive({ visual, t }: { visual: LayoutVisual; t: number }) {
  const [view, setView] = useParam('view');
  const [f, setF] = useFilters();
  const machine = f.machine ?? '';
  const runner = f.runner ?? '';
  const repo = f.repo ?? '';
  const jobState = f.state ?? '';
  const items = jobItems(t)
    .filter(
      (j) =>
        isLiveJob(j) &&
        (!jobState || j.state === jobState) &&
        (!repo || j.run.repo === repo) &&
        (!machine && !runner ? true : matchesWhere([j.job], machine, runner)),
    )
    .sort((a, b) => Number(b.state === 'running') - Number(a.state === 'running'));
  const v: View = view === 'timeline' || view === 'visual' ? view : 'list';
  return (
    <>
      <PageControls>
        <ViewSwitch
          view={v}
          onChange={(x) => setView(x === 'list' ? '' : x)}
          visual={visual}
        />
        {v === 'visual' ? null : (
          <FilterBar
            label="Active jobs"
            filters={[
              {
                id: 'state',
                label: 'State',
                kind: 'chips',
                allLabel: 'All',
                value: jobState,
                options: [
                  { value: 'running', label: 'Running' },
                  { value: 'waiting', label: 'Waiting' },
                ],
              },
              repoDef(repo),
              ...whereDefs(machine, runner),
            ]}
            onChange={setF}
            count={plural(items.length, 'job', 'jobs')}
          />
        )}
      </PageControls>
      {v === 'visual' ? (
        <VisualBody visual={visual} />
      ) : (
        <>
          {items.length === 0 ? (
            <Message tone="note">{WORDS.noLiveJob}</Message>
          ) : v === 'timeline' ? (
            <Pane title="Active jobs" count={items.length}>
              <ActiveJobsTimeline items={items} t={t} />
            </Pane>
          ) : (
            <Table
              title="Active jobs"
              caption="Jobs that run or wait now"
              columns={jobColumns(false)}
              rows={items}
              rowKey={(r) => r.job.id}
              rowLabel={(r) => r.job.name}
              fold="lines"
              detail={{
                label: 'Timeline',
                rowOpen: true,
                render: (r) => <JobDetail item={r} t={t} />,
              }}
            />
          )}
        </>
      )}
    </>
  );
}

function JobsHistory({ t }: { t: number }) {
  const [f, setF] = useFilters();
  const result = f.result ?? '';
  const repo = f.repo ?? '';
  const machine = f.machine ?? '';
  const runner = f.runner ?? '';
  const all = finishedJobs(t);
  const items = all
    .filter(
      (j) =>
        (!result || j.state === result) &&
        (!repo || j.run.repo === repo) &&
        (!machine && !runner ? true : matchesWhere([j.job], machine, runner)),
    )
    .slice(0, 80);
  return (
    <>
      <FilterBar
        label="Finished jobs"
        filters={[resultDef(result, true), repoDef(repo), ...whereDefs(machine, runner)]}
        onChange={setF}
        count={`${plural(items.length, 'job', 'jobs')}, newest first, of ${all.length}`}
      />
      <Pane title="Finished jobs" count={items.length}>
        {items.length === 0 ? (
          <Message tone="note">{WORDS.noFinishedJob}</Message>
        ) : (
          <Table
            caption="Finished jobs"
            columns={jobColumns(true)}
            rows={items}
            rowKey={(r) => r.job.id}
            rowLabel={(r) => r.job.name}
            fold="lines"
            detail={{
              label: 'Timeline',
              rowOpen: true,
              render: (r) => <JobDetail item={r} t={t} />,
            }}
          />
        )}
      </Pane>
    </>
  );
}

/** LOOK216: a waiting job is stuck when no free slot will take it (no runner has its labels, its machine drains, it
 * asks for more memory than a machine has); the free_slot wait is the normal queue. */
const isStuck = (j: JobItem): boolean =>
  j.state === 'waiting' &&
  !!j.view.def.waitReason &&
  j.view.def.waitReason !== 'free_slot';
const FAILED_WINDOW = 3600;
const failedRecently = (j: JobItem, t: number): boolean =>
  (j.state === 'failed' || j.state === 'timed out') && j.at >= t - FAILED_WINDOW;

/** The Jobs Issues tab: stuck jobs first (they need the owner), then the jobs that failed in the last hour. */
function JobsIssues({
  stuck,
  failed,
  t,
}: {
  stuck: readonly JobItem[];
  failed: readonly JobItem[];
  t: number;
}) {
  return (
    <>
      <Pane
        title={TAB_WORDS.stuck}
        count={stuck.length}
        tone={stuck.length ? 'problem' : undefined}
      >
        {stuck.length === 0 ? (
          <Message tone="note">{TAB_WORDS.stuckEmpty}</Message>
        ) : (
          <Table
            caption={TAB_WORDS.stuck}
            columns={[
              ...jobColumns(false),
              {
                id: 'why',
                header: WORDS.wait,
                cell: (r) => r.view.waitText ?? WORDS.wait,
                grow: 2,
                secondary: true,
              },
            ]}
            rows={stuck}
            rowKey={(r) => r.job.id}
            rowLabel={(r) => r.job.name}
            fold="lines"
            detail={{
              label: 'Timeline',
              rowOpen: true,
              render: (r) => <JobDetail item={r} t={t} />,
            }}
          />
        )}
      </Pane>
      <Pane
        title={TAB_WORDS.failedHour}
        count={failed.length}
        tone={failed.length ? 'problem' : undefined}
      >
        {failed.length === 0 ? (
          <Message tone="note">{TAB_WORDS.failedHourEmpty}</Message>
        ) : (
          <Table
            caption={TAB_WORDS.failedHour}
            columns={jobColumns(true)}
            rows={failed}
            rowKey={(r) => r.job.id}
            rowLabel={(r) => r.job.name}
            fold="lines"
            detail={{
              label: 'Timeline',
              rowOpen: true,
              render: (r) => <JobDetail item={r} t={t} />,
            }}
          />
        )}
        <TextLink to={listPath(JOBS_HISTORY, { result: 'failed' })}>
          {TAB_WORDS.allFailed}
        </TextLink>
      </Pane>
    </>
  );
}

/** LOOK216 (owner, 07 Dec): Jobs is one page with tabs, as Machines: Live (running and waiting), History (finished,
 * with its filters) and Issues (stuck jobs and the failures of the last hour; problem tone above 0). Each tab has its
 * own address (/jobs, /jobs/history, /jobs/issues); no stat cards. */
export function JobsScreen({ visual }: { visual: LayoutVisual }) {
  const { t } = useSim();
  const all = jobItems(t);
  const live = all.filter(isLiveJob);
  const running = live.filter((j) => j.state === 'running').length;
  const stuck = live.filter(isStuck);
  const failed = all.filter((j) => failedRecently(j, t)).sort((a, b) => b.at - a.at);
  const issues = stuck.length + failed.length;
  const tabs: PageTab[] = [
    { id: 'live', label: TAB_WORDS.live, to: JOBS_LIVE },
    { id: 'history', label: TAB_WORDS.history, to: JOBS_HISTORY },
    {
      id: 'issues',
      label: issuesLabel(issues),
      to: JOBS_ISSUES,
      tone: issues ? 'problem' : undefined,
    },
  ];
  const tab = usePageTab(tabs);
  const waiting = live.length - running;
  return (
    <Page>
      <PageHeader
        title="Jobs"
        facts={[
          fact(running, TOP_WORDS.running),
          fact(waiting, TOP_WORDS.waiting, 'warning'),
          ...(stuck.length ? [fact(stuck.length, TOP_WORDS.stuck, 'danger')] : []),
        ]}
        live={freshLive(clock(t), 'runner')}
      />
      <PageTabs label="Jobs sections" tabs={tabs} />
      {tab === 'live' ? <JobsLive visual={visual} t={t} /> : null}
      {tab === 'history' ? <JobsHistory t={t} /> : null}
      {tab === 'issues' ? <JobsIssues stuck={stuck} failed={failed} t={t} /> : null}
    </Page>
  );
}
