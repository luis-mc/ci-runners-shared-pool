// The run page and the job page (LOOK119, LOOK201, LOOK207). LOOK212: both read the ONE model (model.ts): the page id
// IS the record id the list row carries, so a row opens the page of that very run or job. Old addresses that still
// carry `?run=<list id>` / `?job=<list id>` redirect to the record's own address. The run's and the job's facts come
// from facts.tsx, the timelines from the two adapters (runstimeline204 `RunsTimeline`, timeline207
// `JobStepsTimeline`), the links from links.tsx, the words from words.ts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  ExternalButton,
  FactGrid,
  Message,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  TextLink,
} from '@crsp/ui';
import { isFailedState } from './data';
import { MachineSetupScreen } from './setup6';
import {
  jobAt,
  jobRec,
  runAt,
  runRec,
  type JobView,
  type RunView,
  type StepView,
} from './model';
import { JobStepper, RunLead, jobCrumbs, runCrumbs, usePageCrumbs } from './crumbs207';
import { JobStepsTimeline, JobUsage, usageTitle } from './timeline207';
import { RunsTimeline } from './runstimeline204';
import { jobFacts, runFacts } from './facts';
import {
  JOBS_LIVE,
  JobLink,
  RUNS_LIVE,
  githubJobHref,
  githubRunHref,
  jobPath,
  runPath,
  withQuery,
} from './links';
import { WORDS, runLabel } from './words';
import { JobLogViewer, Marked, type LogFocus } from './joblog12';
import { buildJobLog, searchJobLog, type LogHit } from './joblog12data';
import { useSim } from './sim';

/** LOOK212: the old machine screen is gone; main.tsx (WP-C1) still imports the name, so it points at the machine page. */
export const MachineScreen = MachineSetupScreen;

const BUSY_MS = 1200;
/** A cancel that has not stopped the run after this long offers Force cancel. */
const HANG_MS = 8000;

/** "Busy, then a status sentence": the one copy for the run and job actions. */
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
      }, BUSY_MS);
    },
  };
}

type CancelPhase = 'idle' | 'busy' | 'asked' | 'hangs' | 'forcing' | 'forced';

/** Cancel run, then Force cancel only when the cancel hangs (owner, 07 Dec). */
function useCancel(open: boolean) {
  const [phase, setPhase] = useState<CancelPhase>('idle');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), []);
  const later = (ms: number, f: () => void) =>
    timers.current.push(window.setTimeout(f, ms));
  const cancel = () => {
    setPhase('busy');
    later(BUSY_MS, () => setPhase('asked'));
    later(BUSY_MS + HANG_MS, () => setPhase((p) => (p === 'asked' ? 'hangs' : p)));
  };
  const force = () => {
    setPhase('forcing');
    later(BUSY_MS, () => setPhase('forced'));
  };
  const said =
    phase === 'asked'
      ? 'Cancel asked. GitHub stops the run; the jobs show cancelled in about a second.'
      : phase === 'hangs'
        ? `The run has not stopped ${HANG_MS / 1000} s after the cancel. ${WORDS.forceCancel} stops its runners now.`
        : phase === 'forced'
          ? 'Force cancel asked. crsp stops the runners of this run now.'
          : '';
  const stop =
    open && (phase === 'hangs' || phase === 'forcing' || phase === 'forced') ? (
      <Button
        kind="stop"
        busy={phase === 'forcing'}
        busyLabel={WORDS.cancelling}
        onPress={force}
        disabled={phase === 'forced'}
        reason="Force cancel asked"
        reasonQuiet
      >
        {WORDS.forceCancel}
      </Button>
    ) : null;
  /** The props of the primary Cancel run button; the screen draws it inside its action bar. */
  const cancelProps =
    !open || stop
      ? null
      : {
          busy: phase === 'busy',
          busyLabel: WORDS.cancelling,
          onPress: cancel,
          disabled: phase === 'asked',
          reason: 'Cancel asked: waiting for GitHub',
          reasonQuiet: true,
        };
  return { said, stop, cancelProps };
}

const isOpenRun = (r: RunView) =>
  r.state === 'running' || r.state === 'failing' || r.state === 'waiting';

/** The actions of a run: Cancel run (Force cancel when it hangs) while it goes, re-run once it ended, GitHub. */
function RunActions({ run }: { run: RunView }) {
  const open = isOpenRun(run);
  const fail = run.jobs.find((j) => isFailedState(j.state));
  const rerun = useAsk(
    'Re-run asked. GitHub queued a new attempt; it shows here in about a second.',
  );
  const cancel = useCancel(open);
  const status =
    rerun.said ||
    cancel.said ||
    (open
      ? 'The run is still going.'
      : fail
        ? `${fail.def.name} ${fail.state}.`
        : run.state === 'cancelled'
          ? 'The run was cancelled.'
          : `${WORDS.everyJobPassed}.`);
  return (
    <ActionBar
      status={status}
      secondary={
        <ExternalButton href={githubRunHref(run.def.repo, run.def.id)}>
          {WORDS.onGitHub}
        </ExternalButton>
      }
      primary={
        cancel.stop ?? (
          <Button
            kind="primary"
            {...(cancel.cancelProps ?? {
              busy: rerun.busy,
              busyLabel: WORDS.asking,
              onPress: rerun.ask,
              disabled: !fail && run.state !== 'cancelled',
              reason: WORDS.everyJobPassed,
            })}
          >
            {cancel.cancelProps
              ? WORDS.cancelRun
              : run.state === 'cancelled'
                ? WORDS.rerunAll
                : WORDS.rerunFailed}
          </Button>
        )
      }
    />
  );
}

/** The actions of a job: Cancel run while it goes (a job is cancelled with its run), else re-run this job. */
function JobActions({ job }: { job: JobView }) {
  const open =
    job.state === 'running' || job.state === 'waiting' || job.state === 'upcoming';
  const rerun = useAsk(
    'Re-run asked. GitHub queued this job again; it shows here in about a second.',
  );
  const cancel = useCancel(open);
  return (
    <ActionBar
      status={
        rerun.said ||
        cancel.said ||
        (open
          ? 'Steps update as the runner reports them.'
          : `${job.def.name} ${job.state}.`)
      }
      secondary={
        <ExternalButton href={githubJobHref(job.run.repo, job.run.id, job.def.id)}>
          {WORDS.onGitHub}
        </ExternalButton>
      }
      primary={
        cancel.stop ?? (
          <Button
            kind="primary"
            {...(cancel.cancelProps ?? {
              busy: rerun.busy,
              busyLabel: WORDS.asking,
              onPress: rerun.ask,
            })}
          >
            {cancel.cancelProps ? WORDS.cancelRun : WORDS.rerunJob}
          </Button>
        )
      }
    />
  );
}

/** What the linked lead (RunLead) does not say: the attempt. */
function runMeta(r: RunView): string {
  const d = r.def;
  if (d.attempt > 1) return `attempt ${d.attempt} of ${d.attempts}, re-run by ${d.actor}`;
  if (d.attempts > 1) return `attempt 1 of ${d.attempts}, then re-run`;
  return '';
}

/** The old address of a run or job (`?run=` / `?job=` with a list id): the record's own address, the rest kept. */
function legacyTarget(
  kind: 'run' | 'job',
  id: string | undefined,
  q: URLSearchParams,
): string | undefined {
  const old = q.get(kind);
  if (old === null) return undefined;
  const rec = kind === 'run' ? (old === 'none' ? undefined : runRec(old)) : jobRec(old);
  const target = rec?.id ?? (id === undefined ? undefined : Number(id));
  if (target === undefined || Number.isNaN(target)) return undefined;
  const rest: Record<string, string> = {};
  q.forEach((v, k) => {
    if (k !== kind) rest[k] = v;
  });
  return withQuery(kind === 'run' ? runPath(target) : jobPath(target), rest);
}

function NotFound({ what, list }: { what: string; list: string }) {
  return (
    <Page>
      <PageHeader title={`No ${what} with this id`} />
      <Message tone="note">
        The demo has no {what} at this address. Open the list instead:{' '}
        <TextLink to={list}>{what === 'run' ? 'Runs' : 'Jobs'}</TextLink>.
      </Message>
    </Page>
  );
}

/** The run page: title, failure line, facts, its jobs on one clock (a job picks its log), the logs, actions. */
export function RunScreen() {
  const { id } = useParams();
  const [q] = useSearchParams();
  // Old run pages also took `?job=` to pick a job's log: that one stays (it is the run page's own choice).
  const to = q.get('run') !== null ? legacyTarget('run', id, q) : undefined;
  if (to) return <Navigate replace to={to} />;
  const def = runRec(id);
  if (!def) return <NotFound what="run" list={RUNS_LIVE} />;
  return <RunPage key={def.id} id={def.id} />;
}

function RunPage({ id }: { id: number }) {
  const { t } = useSim();
  const run = runAt(id, t);
  const def = run.def;
  usePageCrumbs(runCrumbs(def));
  const fail = run.jobs.find((j) => isFailedState(j.state));
  return (
    <Page>
      <PageHeader title={runLabel(def)} />
      <RunLead run={def} extra={runMeta(run) || undefined} />
      {fail?.failedStep ? <FailureNote job={fail} step={fail.failedStep} /> : null}
      {run.state === 'cancelled' && def.note ? (
        <Message tone="note">{def.note}</Message>
      ) : null}
      <Pane title={WORDS.run}>
        <FactGrid dense items={runFacts(run, 'page')} />
      </Pane>
      <RunLogs run={run} t={t} />
      <RunActions run={run} />
    </Page>
  );
}

/** LOOK201: the run as GitHub shows it: its jobs on one clock (a job line picks that job), the job's log, one search
 * for all logs. One job list: the timeline (LOOK207). */
function RunLogs({ run, t }: { run: RunView; t: number }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(true);
  const [focus, setFocus] = useState<LogFocus | undefined>(undefined);
  const first =
    run.jobs.find((j) => isFailedState(j.state)) ??
    run.jobs.find((j) => j.state === 'running') ??
    run.jobs[0];
  const wanted = run.jobs.find((j) => String(j.def.id) === params.get('job'));
  const job = wanted ?? first;
  const searching = q.trim().length >= 2;
  const hits = useMemo(() => {
    if (!searching) return [] as LogHit[];
    return run.jobs
      .filter((j) => !['skipped', 'upcoming', 'waiting'].includes(j.state))
      .flatMap((j) => searchJobLog(buildJobLog(j), q));
  }, [run, q, searching]);
  const select = (jid: number) => {
    const next = new URLSearchParams(params);
    next.set('job', String(jid));
    setParams(next, { replace: true });
    setFocus(undefined);
  };
  const pick = (h: LogHit) => {
    select(h.jobId);
    setResults(false);
    setFocus({ step: h.step, no: h.no, token: Date.now() });
  };
  if (!job) return null;
  let body: ReactNode;
  if (searching && results)
    body = hits.length ? (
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
    );
  else
    body = (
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
    );
  return (
    <>
      <Pane title="Timeline" count={run.jobs.length}>
        <RunsTimeline
          runs={[run]}
          t={t}
          picked={job.def.id}
          onPick={(jid) => {
            select(jid);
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
        <div>{body}</div>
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
      {self ? 'This job' : <JobLink job={{ id: job.def.id, name: job.def.name }} />}{' '}
      {job.state === 'timed out' ? 'timed out' : 'failed'} at step {step.n}, {step.name}.{' '}
      <code className="p-errline">{err}</code>
      {job.def.failHint ? job.def.failHint : ''}
    </Message>
  );
}

/** The job page: its facts, what it used, its steps on its clock (a step opens its log), the log, actions. */
export function JobScreen() {
  const { id } = useParams();
  const [q] = useSearchParams();
  const to = legacyTarget('job', id, q);
  if (to) return <Navigate replace to={to} />;
  const def = jobRec(id);
  if (!def) return <NotFound what="job" list={JOBS_LIVE} />;
  return <JobPage key={def.id} id={def.id} />;
}

function JobPage({ id }: { id: number }) {
  const { t } = useSim();
  const job = jobAt(id, t);
  const def = job.def;
  usePageCrumbs(jobCrumbs(job));
  const [stepFocus, setStepFocus] = useState<LogFocus | undefined>(undefined);
  return (
    <Page>
      <PageHeader title={def.name} action={<JobStepper job={job} />} />
      <RunLead run={job.run} job={job} />
      {job.failedStep ? <FailureNote job={job} step={job.failedStep} self /> : null}
      <Pane title={WORDS.job}>
        <FactGrid dense items={jobFacts(job, 'page')} />
      </Pane>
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
      <JobActions job={job} />
    </Page>
  );
}
