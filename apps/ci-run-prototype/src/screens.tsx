// The four screens of the CI-run path: Now (Pool's default), Run, Job and Machine. Each screen shows the answer
// first, keeps at most one primary action, and folds the pool detail away (LOOK119 part 2, rules L1 to L8).
import { RunFactsStrip, useTRun } from './reporting11';
import { listJob, listJobAt, listRun, listRunAt } from './listmodel207';
import { JobStepper, RunLead, jobCrumbs, runCrumbs, usePageCrumbs } from './crumbs207';
import { JobStepsTimeline, JobUsage, RunJobsTimeline, usageTitle } from './timeline207';
import { runLabel } from './runlists10';
import { MachineExtras } from './pool11';
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  FactGrid,
  Message,
  Meter,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  StatReadout,
  StatTile,
} from '@crsp/ui';
import {
  isFailedState,
  JOBS,
  MACHINES,
  RUNS,
  RUNS_BY_ID,
  backendWord,
  clock,
  dur,
  jobAt,
  machineById,
  machineLoadAt,
  machineStateAt,
  machineWindowAt,
  runAt,
  runnerByName,
  runnerShort,
  type JobView,
  type MachineDef,
  type RunView,
  type StepView,
} from './data';
import {
  Freshness,
  JobRow,
  RunBlock,
  StateWord,
  jobLine,
  runPath,
  timeWord,
} from './parts';
import {
  DisksPane,
  JobsOverTimePane,
  MachineFactsPane,
  ProblemsPane,
  StatsPane,
} from './machine7';
import { NOW_PATH, jobPath } from './pool';
import { machineHealthAt, useStore } from './store';
import { Runs7Moments } from './runs7';
import { JobLogViewer, Marked, type LogFocus } from './joblog12';
import { buildJobLog, searchJobLog, type LogHit } from './joblog12data';
import { SimMoments, useSim } from './sim';

const FINISHED_WINDOW = 15 * 60;

function allRuns(t: number): RunView[] {
  return RUNS.map((r) => runAt(r, t));
}

function lastChange(t: number): { at: string; by: 'runner' | 'github' } {
  let best = -Infinity;
  let by: 'runner' | 'github' = 'github';
  for (const d of JOBS) {
    const j = jobAt(d, t);
    const moments = [d.queuedAt, d.startAt, j.endedAt ?? -Infinity];
    for (const m of moments)
      if (m <= t && m > best) {
        best = m;
        by = t - m < 4 ? 'runner' : 'github';
      }
  }
  return { at: clock(best), by };
}

/** Pool > Runs: what runs, what waits and why, what just finished. One list, the answer above the fold. */
export function NowScreen() {
  const { t } = useSim();
  const runs = allRuns(t);
  const jobs = runs.flatMap((r) => r.jobs).filter((j) => j.state !== 'skipped');
  const running = jobs.filter((j) => j.state === 'running');
  const waiting = jobs.filter((j) => j.state === 'waiting');
  const failed = jobs.filter(
    (j) => isFailedState(j.state) && t - (j.endedAt ?? 0) < FINISHED_WINDOW,
  );
  const open = runs.filter((r) => r.state === 'running' || r.state === 'failing' || r.state === 'waiting');
  const done = runs.filter(
    (r) =>
      (r.state === 'passed' || r.state === 'failed' || r.state === 'cancelled') &&
      t - (r.endedAt ?? 0) < FINISHED_WINDOW,
  );
  const fleet = MACHINES.map((m) => ({
    m,
    state: machineStateAt(m, t),
    load: machineLoadAt(m, t),
  }));
  const takers = fleet.filter((f) => f.state === 'online');
  const slotsFree = takers.reduce((n, f) => n + f.m.runners.length - f.load.busy, 0);
  const slotsAll = takers.reduce((n, f) => n + f.m.runners.length, 0);
  const fresh = lastChange(t);
  const idle = running.length + waiting.length === 0 && failed.length === 0;
  const waitWord =
    waiting.length === 0
      ? 'none waits'
      : `${waiting.length} ${waiting.length === 1 ? 'waits' : 'wait'}`;
  const lead =
    running.length + waiting.length === 0
      ? 'Nothing is running or waiting.'
      : `${running.length} ${running.length === 1 ? 'job runs' : 'jobs run'}, ${waitWord}, in ${open.length} ${open.length === 1 ? 'run' : 'runs'}. ${failed.length ? `${failed.length} failed in the last 15 minutes.` : 'None failed in the last 15 minutes.'}`;
  const recent = runs
    .filter((r) => r.endedAt !== undefined)
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))
    .slice(0, 3);
  const waitingFor = Object.entries(
    waiting.reduce<Record<string, number>>((acc, j) => {
      const name = machineById(j.def.machine)?.name ?? j.def.machine;
      acc[name] = (acc[name] ?? 0) + 1;
      return acc;
    }, {}),
  )
    .map(([name, n]) => `${n} for ${name}`)
    .join(', ');
  const shownDone = done.slice(0, 6);
  const offline = fleet.filter((f) => f.state === 'offline');
  const draining = fleet.filter((f) => f.state === 'draining');
  const busiest = [...takers].sort((a, b) => b.load.memory - a.load.memory)[0];
  return (
    <Page>
      <PageHeader title="Now" lead={lead} />
      <Freshness at={fresh.at} by={fresh.by} />
      {idle ? (
        // Idle: no counters of zero and no empty boxes (rule L4). One line says the pool is ready; the last runs follow.
        <>
          <p className="p-empty">
            The pool is ready: {slotsFree} free runners on {takers.length} machines
            {offline.length
              ? ` (${offline.map((f) => f.m.name).join(', ')} offline)`
              : ''}
            . A new job shows here within about a second.
          </p>
          <Pane title="Last runs" count={recent.length}>
            {recent.map((r) => (
              <RunBlock key={r.def.id} run={r} />
            ))}
          </Pane>
        </>
      ) : (
        <>
          <StatReadout>
            <StatTile
              glyph
              label="Running"
              value={String(running.length)}
              unit="jobs"
              tone="ok"
              to={running.length ? '#open' : undefined}
              linkName={running.length ? 'See them' : undefined}
              note={`${slotsAll - slotsFree} of ${slotsAll} runners busy on ${takers.length} machines`}
            />
            <StatTile
              glyph
              label="Waiting"
              value={String(waiting.length)}
              unit="jobs"
              tone="warn"
              to={waiting.length ? '#open' : undefined}
              linkName={waiting.length ? 'See why' : undefined}
              note={waiting[0] ? waitingFor : 'nothing waits'}
            />
            <StatTile
              glyph
              label="Failed, last 15 min"
              value={String(failed.length)}
              unit="jobs"
              tone="problem"
              to={failed.length ? '#open' : undefined}
              linkName={failed.length ? 'See the failures' : undefined}
              note={
                failed[0]
                  ? `${failed[0].def.name} in #${failed[0].run.number}`
                  : 'none failed'
              }
            />
          </StatReadout>
          {open.length ? (
            <div id="open">
              <Pane title="Running and waiting" count={running.length + waiting.length}>
                {open.map((r) => (
                  <RunBlock key={r.def.id} run={r} />
                ))}
              </Pane>
            </div>
          ) : null}
          {done.length ? (
            <Pane title="Finished in the last 15 minutes" count={done.length}>
              {shownDone.map((r) => (
                <RunBlock key={r.def.id} run={r} />
              ))}
              {done.length > shownDone.length ? (
                <p className="p-fold-line">
                  and {done.length - shownDone.length} more finished runs.
                </p>
              ) : null}
            </Pane>
          ) : null}
        </>
      )}
      <p className="p-fold-line">
        Older jobs, with search and CSV export:{' '}
        <Link className="ds-link" to="/jobs/history">
          History
        </Link>
        .
      </p>
      <Pane title="Machines" count={MACHINES.length}>
        <ul className="p-machine-list">
          {fleet.map(({ m, state, load }) => (
            <li key={m.id}>
              <Link className="ds-link" to={`/pool/machines/${m.id}`}>
                {m.name}
              </Link>{' '}
              ({m.osLabel}, {m.arch === 'arm64' ? 'arm64' : 'x64'}):{' '}
              {state === 'offline'
                ? `offline since ${clock(machineWindowAt(m, t)?.from ?? t)}, ${machineWindowAt(m, t)?.why}.`
                : `${state === 'draining' ? 'draining, ' : ''}memory ${load.memory}% of ${m.memoryBudget}%, CPU ${load.cpu}% of ${m.cpuBudget}%, ${load.busy} of ${m.runners.length} runners busy.`}
            </li>
          ))}
        </ul>
      </Pane>
      <SimMoments />
      <Runs7Moments />
    </Page>
  );
}

function useAsk(label: string): { busy: boolean; said: string; ask: () => void } {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  return {
    busy,
    said,
    ask: () => {
      setBusy(true);
      window.setTimeout(() => {
        setBusy(false);
        setSaid(label);
      }, 1200);
    },
  };
}

/** LOOK207: what the linked lead (RunLead) does not say: the attempt. */
function runMeta(r: RunView): string {
  const d = r.def;
  const parts: string[] = [];
  if (d.attempt > 1)
    parts.push(`attempt ${d.attempt} of ${d.attempts}, re-run by ${d.actor}`);
  else if (d.attempts > 1) parts.push(`attempt 1 of ${d.attempts}, then re-run`);
  return parts.join(' · ');
}

/** The run: its title, its result in words, the failure line, its jobs. Pool facts fold away. */
export function RunScreen() {
  const { t } = useSim();
  const { id } = useParams();
  const [q] = useSearchParams();
  // LOOK207: a run opened from a list (`?run=run-2731`, or its page id) shows THAT run, not a demo run by modulo.
  const lr = listRun(q.get('run')) ?? listRun(id);
  const def = lr?.def ?? RUNS.find((r) => String(r.id) === id) ?? (RUNS[0] as (typeof RUNS)[number]);
  const run = lr ? listRunAt(lr, t) : runAt(def, t);
  usePageCrumbs(runCrumbs(def));
  const fail = run.jobs.find((j) => isFailedState(j.state));
  const rerun = useAsk(
    'Re-run asked. GitHub queued attempt 5; it shows here in about a second.',
  );
  const cancel = useAsk(
    'Cancel asked. GitHub stops the run; the jobs show cancelled in about a second.',
  );
  const open = run.state === 'running' || run.state === 'failing' || run.state === 'waiting';
  // LOOK204: the run reached from Runs or Jobs (`?run=`) is named title first, as in every list.
  const trun = useTRun(String(def.id));
  return (
    <Page>
      <PageHeader title={trun ? runLabel(trun) : def.title} />
      <RunLead run={def} extra={runMeta(run)} />
      {fail?.failedStep ? <FailureNote job={fail} step={fail.failedStep} /> : null}
      {run.state === 'cancelled' && def.note ? (
        <Message tone="note">{def.note}</Message>
      ) : null}
      <RunFactsStrip def={def} view={run} link={String(def.id)} />
      <RunLogs run={run} t={t} />
      <ActionBar
        status={
          rerun.said ||
          cancel.said ||
          (open
            ? 'The run is still going.'
            : fail
              ? `${fail.def.name} failed.`
              : run.state === 'cancelled'
                ? 'The run was cancelled.'
                : 'Every job passed.')
        }
        secondary={
          <a
            className="ds-button"
            data-kind="default"
            href={`https://github.com/${def.repo}/actions/runs/${def.id}`}
            target="_blank"
            rel="noreferrer"
          >
            See it on GitHub
          </a>
        }
        primary={
          open ? (
            <Button
              kind="primary"
              busy={cancel.busy}
              busyLabel="Cancelling"
              onPress={cancel.ask}
            >
              Cancel run
            </Button>
          ) : (
            <Button
              kind="primary"
              busy={rerun.busy}
              busyLabel="Asking GitHub"
              onPress={rerun.ask}
              disabled={!fail && run.state !== 'cancelled'}
              reason="Every job passed"
            >
              {run.state === 'cancelled' ? 'Re-run' : 'Re-run failed jobs'}
            </Button>
          )
        }
      />
    </Page>
  );
}

/** LOOK201: the run as GitHub shows it. Jobs on the left, the selected job's log on the right, one search for all logs. */
function RunLogs({ run, t }: { run: RunView; t: number }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(true);
  const [focus, setFocus] = useState<LogFocus | undefined>(undefined);
  const first = run.jobs.find((j) => isFailedState(j.state)) ?? run.jobs.find((j) => j.state === 'running') ?? run.jobs[0];
  const wanted = run.jobs.find((j) => String(j.def.id) === params.get('job'));
  const job = wanted ?? first;
  const searching = q.trim().length >= 2;
  const hits = useMemo(() => {
    if (!searching) return [] as LogHit[];
    return run.jobs
      .filter((j) => !['skipped', 'upcoming', 'waiting'].includes(j.state))
      .flatMap((j) => searchJobLog(buildJobLog(j), q));
  }, [run, q, searching]);
  const select = (id: number) => {
    const next = new URLSearchParams(params);
    next.set('job', String(id));
    setParams(next, { replace: true });
    setFocus(undefined);
  };
  const pick = (h: LogHit) => {
    select(h.jobId);
    setResults(false);
    setFocus({ step: h.step, no: h.no, token: Date.now() });
  };
  if (!job) return null;
  return (
    <>
    {/* LOOK207: the run's jobs on one clock, between the facts and the logs; a job line picks that job below. */}
    <Pane title="Timeline" count={run.jobs.length}>
      <RunJobsTimeline
        run={run}
        t={t}
        picked={job.def.id}
        onPick={(id) => {
          select(id);
          setResults(false);
        }}
      />
    </Pane>
    <div className="jl-run">
      <SearchBar
        value={q}
        onChange={(v) => {
          setQ(v);
          setResults(true);
        }}
        label="Search all logs"
        placeholder="Search the logs of every job in this run"
      />
      {/* LOOK207: no side list of jobs: the timeline above picks the job whose log shows here. */}
      <div>
          {searching && results ? (
            hits.length ? (
              <ul className="jl-results" aria-label="Search results">
                {hits.slice(0, 100).map((h) => (
                  <li key={`${h.jobId}-${h.step}-${h.no}`}>
                    <button type="button" className="jl-result" onClick={() => pick(h)}>
                      <span className="jl-result__where">
                        {h.jobName} › {h.stepName} › line {h.no}
                      </span>
                      <span className="jl-result__line">
                        <Marked text={h.text} query={q} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-empty">No log line holds "{q.trim()}".</p>
            )
          ) : (
            <>
              {searching ? (
                <p className="p-fold-line">
                  {hits.length} {hits.length === 1 ? 'match' : 'matches'} in this run.{' '}
                  <Button onPress={() => setResults(true)}>Back to results</Button>
                </p>
              ) : null}
              <JobLogViewer
                key={job.def.id}
                job={job}
                search="none"
                highlight={searching ? q : ''}
                focus={focus}
                pageLink={jobPath(job.def.id)}
              />
            </>
          )}
      </div>
    </div>
    </>
  );
}

function FailureNote({
  job,
  step,
  self = false,
}: {
  job: JobView;
  step: StepView;
  self?: boolean;
}) {
  const err =
    step.log.find((l) => l.startsWith('Error:')) ?? step.log[step.log.length - 1] ?? '';
  return (
    <Message tone="problem">
      {self ? (
        'This job'
      ) : (
        <Link className="ds-link" to={jobPath(job.def.id)}>
          {job.def.name}
        </Link>
      )}{' '}
      failed at step {step.n}, {step.name}. <code className="p-errline">{err}</code>
      {job.def.failHint ? job.def.failHint : ''}
    </Message>
  );
}

/** The job: its steps live, the running or failed step open with its last lines, re-run or cancel. */
export function JobScreen() {
  const { t } = useSim();
  const { id } = useParams();
  const [q] = useSearchParams();
  // LOOK207: a job opened from a list (`?job=r1-19`, or its page id) shows THAT job: name, run, runner, state, steps.
  const lj = listJob(q.get('job')) ?? listJob(id);
  const def = lj?.def ?? JOBS.find((j) => String(j.id) === id) ?? (JOBS[2] as (typeof JOBS)[number]);
  const job = lj ? listJobAt(lj, t) : jobAt(def, t);
  usePageCrumbs(jobCrumbs(job));
  const run = job.run;
  const rerun = useAsk(
    'Re-run asked. GitHub queued this job again; it shows here in about a second.',
  );
  const cancel = useAsk(
    'Cancel asked. GitHub stops the run; this job shows cancelled in about a second.',
  );
  const open =
    job.state === 'running' || job.state === 'waiting' || job.state === 'upcoming';
  const machine = machineById(def.machine) as MachineDef;
  const runner = runnerByName(def.runner);
  const startLoad = machineLoadAt(machine, Math.max(def.startAt - 1, def.queuedAt));
  const ran = Boolean(def.runner) && job.state !== 'waiting' && job.state !== 'upcoming';
  const [stepFocus, setStepFocus] = useState<LogFocus | undefined>(undefined);
  return (
    <Page>
      <PageHeader title={def.name} action={<JobStepper job={job} />} />
      <RunLead run={run} job={job} />
      {job.failedStep ? <FailureNote job={job} step={job.failedStep} self /> : null}
      <Pane title="Job">
        <FactGrid
          dense
          items={[
            {
              name: 'Result',
              value: (
                <>
                  <StateWord state={job.state} />{' '}
                  {job.state === 'waiting'
                    ? `waiting ${dur(job.waited)}`
                    : job.state === 'upcoming' ||
                        job.state === 'cancelled' ||
                        job.state === 'skipped'
                      ? timeWord(job)
                      : open
                        ? dur(job.elapsed)
                        : `took ${dur(job.elapsed)}`}
                </>
              ),
            },
            {
              name: 'Run',
              value: (
                <Link className="ds-link" to={runPath(run.id)}>
                  #{run.number} {run.title}
                </Link>
              ),
            },
            {
              name: 'Runner labels',
              value: ['self-hosted', ...def.labels].join(', '),
            },
            {
              name: def.runner && ran ? 'Ran on' : 'Needs',
              value: (
                <>
                  {def.runner && ran ? (
                    <>
                      {runnerShort(def.runner, def.machine)}
                      {machine.runners.length
                        ? ` (${backendWord(def.runner)}, runner ${def.slot} of ${machine.runners.length})`
                        : ''}{' '}
                      on{' '}
                    </>
                  ) : null}
                  {machine.runners.length ? (
                    <Link className="ds-link" to={`/pool/machines/${machine.id}`}>
                      {machine.name}
                    </Link>
                  ) : (
                    machine.name
                  )}{' '}
                  ({machine.osLabel}, {machine.arch === 'arm64' ? 'arm64' : 'x64'})
                </>
              ),
            },
            ...(ran
              ? [
                  {
                    name: 'Queue wait',
                    value: `${dur(job.waited)} (queued ${clock(def.queuedAt)}, taken ${clock(def.startAt)})${def.waitWhy ? `. ${def.waitWhy}` : ''}`,
                  },
                  {
                    name: 'Machine load at start',
                    // LOOK207: a level over the machine's limit says so plainly ("CPU 61%, over the 60% limit").
                    value: [
                      ['memory', startLoad.memory, machine.memoryBudget] as const,
                      ['CPU', startLoad.cpu, machine.cpuBudget] as const,
                    ]
                      .map(([w, v, cap]) =>
                        v > cap ? `${w} ${v}%, over the ${cap}% limit` : `${w} ${v}% of the ${cap}% limit`,
                      )
                      .join('; '),
                  },
                  { name: 'Runner prepared', value: runner?.note ?? 'clean' },
                ]
              : job.state === 'waiting'
                ? [
                    {
                      name: 'Queue wait',
                      value: `queued ${clock(def.queuedAt)}. ${job.waitText ?? ''}`,
                    },
                  ]
                : job.state === 'upcoming'
                  ? [
                      {
                        name: 'Queues',
                        value: def.needsText ? `after ${def.needsText}` : 'later',
                      },
                    ]
                  : [
                      {
                        name: 'Ended',
                        value:
                          job.state === 'cancelled'
                            ? `cancelled ${clock(job.endedAt ?? 0)} before a runner took it`
                            : 'it never ran',
                      },
                    ]),
          ]}
        />
      </Pane>
      {/* LOOK207: facts, what the job used, ONE timeline of its steps, ONE log viewer; all from the same JobView. */}
      <Pane title={usageTitle(job)}>
        <JobUsage job={job} t={t} />
      </Pane>
      <Pane title="Timeline">
        <JobStepsTimeline
          job={job}
          t={t}
          picked={stepFocus?.step}
          onStep={(n) => setStepFocus({ step: n, no: 1, token: Date.now() })}
        />
      </Pane>
      <JobLogViewer key={def.id} job={job} focus={stepFocus} />
      <ActionBar
        status={
          rerun.said ||
          cancel.said ||
          (open
            ? 'Steps update as the runner reports them.'
            : `${def.name} ${job.state}.`)
        }
        secondary={
          <a
            className="ds-button"
            data-kind="default"
            href={`https://github.com/${run.repo}/actions/runs/${run.id}/job/${def.id}`}
            target="_blank"
            rel="noreferrer"
          >
            See it on GitHub
          </a>
        }
        primary={
          open ? (
            <Button
              kind="primary"
              busy={cancel.busy}
              busyLabel="Cancelling"
              onPress={cancel.ask}
            >
              Cancel run
            </Button>
          ) : (
            <Button
              kind="primary"
              busy={rerun.busy}
              busyLabel="Asking GitHub"
              onPress={rerun.ask}
            >
              Re-run this job
            </Button>
          )
        }
      />
    </Page>
  );
}

/** The runner lines of a machine: runners that are the same (same labels, same note, same state) are one line with a
 * count (D217); a busy runner keeps its own line because its job differs. */
function runnerLines(
  m: MachineDef,
  here: readonly JobView[],
  state: string,
): { key: string; count: number; text: string; same: string }[] {
  const out = new Map<
    string,
    { key: string; count: number; text: string; same: string }
  >();
  for (const r of m.runners) {
    const j = here.find((x) => x.def.runner === r.name);
    const what =
      state === 'offline'
        ? 'offline'
        : j
          ? `busy with ${j.def.name} in #${j.run.number}`
          : 'idle';
    const key = j ? r.name : `${r.labels.join()}|${r.note}|${what}`;
    const e = out.get(key);
    if (e) {
      e.count += 1;
      continue;
    }
    out.set(key, {
      key,
      count: 1,
      text: `${runnerShort(r.name, m.id)} (${r.labels.join(', ')}): ${what}. ${r.note}.`,
      same: `(${r.labels.join(', ')}): ${what}. ${r.note}.`,
    });
  }
  return [...out.values()].map((l) => (l.count > 1 ? { ...l, text: l.same } : l));
}

/** The machine as a CI user needs it: is it loaded, what runs on it, why a job waits for it. */
export function MachineScreen() {
  const { t } = useSim();
  const { id } = useParams();
  const m = machineById(id ?? '') ?? (MACHINES[0] as MachineDef);
  const state = machineStateAt(m, t);
  const win = machineWindowAt(m, t);
  const load = machineLoadAt(m, t);
  const store = useStore();
  const health = machineHealthAt(m.id, t, store);
  const jobs = JOBS.filter((d) => d.machine === m.id).map((d) => jobAt(d, t));
  const here = jobs.filter((j) => j.state === 'running');
  const waits = jobs.filter((j) => j.state === 'waiting');
  const lead =
    state === 'offline'
      ? `${m.host}. Offline since ${clock(win?.from ?? t)}: ${win?.why}. No job starts here; expected back ${clock(win?.to ?? t)}.`
      : state === 'draining'
        ? `${m.host}. Draining (${win?.why}): finishes its ${here.length} ${here.length === 1 ? 'job' : 'jobs'}, takes no new one.`
        : `${m.host}. Taking jobs.`;
  return (
    <Page>
      <PageHeader title={m.name} lead={lead} />
      <p className="p-machine-line">
        {MACHINES.map((o, i) => (
          <span key={o.id}>
            {i ? ' · ' : 'Machines: '}
            {o.id === m.id ? (
              <strong>{o.name}</strong>
            ) : (
              <Link className="ds-link" to={`/pool/machines/${o.id}`}>
                {o.name}
              </Link>
            )}
            {machineStateAt(o, t) === 'online' ? '' : ` (${machineStateAt(o, t)})`}
          </span>
        ))}
      </p>
      <ProblemsPane m={m} h={health} />
      <div className="p-meters">
        <Meter
          label="Memory"
          value={load.memory}
          text={`${load.memory}% of ${m.memoryBudget}% budget`}
          budget={m.memoryBudget}
        />
        <Meter
          label="CPU"
          value={load.cpu}
          text={`${load.cpu}% of ${m.cpuBudget}% budget`}
          budget={m.cpuBudget}
        />
        <Meter
          label="Runners"
          value={load.busy}
          max={m.runners.length}
          text={`Runners ${load.busy} of ${m.runners.length} busy`}
        />
      </div>
      <Pane title="Running here" count={here.length}>
        {here.length ? (
          <ul className="p-jobs">
            {here.map((j) => (
              <JobRow key={j.def.id} job={j} showRun onMachine />
            ))}
          </ul>
        ) : (
          <p className="p-empty">
            {state === 'offline' ? 'The machine is offline.' : 'Nothing runs here now.'}
          </p>
        )}
        {state === 'offline' ? null : (
          <p className="p-fold-line">
            {m.runners.length - here.length} idle{' '}
            {m.runners.length - here.length === 1 ? 'runner' : 'runners'}.
          </p>
        )}
      </Pane>
      {waits.length ? (
        <Pane title="Waiting for this machine" count={waits.length}>
          <ul className="p-jobs">
            {waits.map((j) => (
              <JobRow key={j.def.id} job={j} showRun onMachine />
            ))}
          </ul>
        </Pane>
      ) : null}
      <Pane title="Runners" count={m.runners.length}>
        <ul className="p-plain">
          {runnerLines(m, here, state).map((l) => (
            <li key={l.key}>
              {l.count > 1 ? <b>{l.count} runners </b> : null}
              {l.text}
            </li>
          ))}
        </ul>
      </Pane>
      <DisksPane h={health} />
      <StatsPane m={m} t={t} />
      <JobsOverTimePane m={m} t={t} />
      <MachineFactsPane
        m={m}
        h={health}
        statusWord={
          state === 'online' ? 'online' : `${state}${win ? `: ${win.why}` : ''}`
        }
      />
      <MachineExtras id={m.id} />
    </Page>
  );
}
