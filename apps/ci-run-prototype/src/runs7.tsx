// LOOK142: the run and job pages, round 3. Failure first; the log viewer for a finished and a running job; why a job
// waits; commit checks; run notices; failures ranked. Radar layout, ui6 parts, proto.css classes. Demo data only
// (store.ts, R7_*); nothing is written to GitHub (D222): Re-run and Stop go through the crsp App (D218).
// Core UX Principles named per screen: Run CORE-1, 3, 4, 5, 7. Job CORE-1, 2, 3, 4, 5. Checks CORE-1, 3, 4, 5.
// Notices CORE-1, 3, 5. Failures CORE-1, 3, 7.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  ActionBar,
  BarList,
  Button,
  ChoiceChips,
  CheckRow,
  CodeBlock,
  CodeLines,
  Dialog,
  Disclosure,
  ExternalButton,
  FactGrid,
  JobGraph,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  Segmented,
  SelectField,
  Status,
  Table,
  TrendChart,
  type BarItem,
  type Column,
  type JobGraphNode,
  type Series,
  type StatusKind,
} from '@crsp/ui';
import { JOBS, dur, jobAt } from './data';
import { useSim } from './sim';
import { ExpandAll } from './parts';
import { NOW_PATH } from './pool';
import {
  R7_CHECKS,
  R7_COMMIT,
  R7_FAILURES,
  R7_FLAKE_TREND,
  R7_NOTICES,
  R7_PRESETS,
  R7_WAITS,
  log,
  runFix,
  useStore,
  r7Job,
  r7Run,
  type R7Check,
  type R7Job,
  type R7Line,
  type R7Run,
  type R7State,
  type R7Step,
} from './store';

export const RUNS7 = '/pool/runs7';
const runUrl = (r: number | string) => `${RUNS7}/${r}`;
const jobUrl = (r: number | string, j: string, q = '') => `${RUNS7}/${r}/jobs/${j}${q}`;
const checksUrl = (sha: string) => `${RUNS7}/checks/${sha}`;

/** ?pause=1 holds every timer of these pages (screenshots, review). */
const FROZEN = new URLSearchParams(window.location.search).get('pause') === '1';

function useTick(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (FROZEN) return undefined;
    const id = window.setInterval(() => setN((x) => x + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  return n;
}

const KIND: Record<R7State, StatusKind> = {
  passed: 'ok',
  failed: 'failed',
  running: 'running',
  waiting: 'waiting',
  queued: 'off',
  skipped: 'off',
  cancelled: 'off',
};
const STATE_WORD: Record<R7State, string> = {
  passed: 'passed',
  failed: 'failed',
  running: 'running',
  waiting: 'waiting',
  queued: 'not queued yet',
  skipped: 'skipped',
  cancelled: 'cancelled',
};
const State7 = ({ state }: { state: R7State }) => (
  <Status kind={KIND[state]} word={STATE_WORD[state]} />
);

// ---------------------------------------------------------------------------------------------------------------
// Helpers on the demo data

const failedStep = (j: R7Job): R7Step | undefined =>
  j.steps.find((s) => s.state === 'failed');
const errorIndex = (s: R7Step): number => {
  const i = s.lines.findIndex((l) => l.kind === 'error');
  return i < 0 ? 0 : i + 1;
};
/** The address of the line where a job went wrong: the page opens that step at that line. */
export const errorLink = (run: R7Run, j: R7Job): string => {
  const s = failedStep(j);
  return jobUrl(run.id, j.id, s ? `?line=${s.n}:${errorIndex(s)}` : '');
};
const problemJobs = (r: R7Run) =>
  r.jobs.filter((j) => j.state === 'failed' || j.state === 'waiting');
const jobLine = (j: R7Job): string => {
  const fs = failedStep(j);
  if (j.state === 'failed' && fs)
    return `Failed at step ${fs.n} of ${j.steps.length}, ${fs.name}, after ${dur(fs.secs)}`;
  if (j.state === 'waiting' && j.wait)
    return `${R7_WAITS[j.wait].word}. ${R7_WAITS[j.wait].sentence}`;
  if (j.state === 'running') {
    const cur = j.steps.find((s) => s.state === 'running');
    return cur ? `Step ${cur.n} of ${j.steps.length}, ${cur.name}` : 'Starting';
  }
  if (j.state === 'skipped') return 'Skipped because a job it needs failed';
  if (j.state === 'queued') return `Queues after ${j.needs.join(', ')} finish`;
  return `All ${j.steps.length} steps passed`;
};
const rank: Record<R7State, number> = {
  failed: 0,
  waiting: 1,
  running: 2,
  queued: 3,
  cancelled: 4,
  skipped: 5,
  passed: 6,
};

// ---------------------------------------------------------------------------------------------------------------
// Presets

/** `/pool/runs7?preset=runfail` opens the page of that state. */
export function Runs7Entry() {
  const { search } = useLocation();
  const p = new URLSearchParams(search);
  const preset = R7_PRESETS.find((x) => x.id === p.get('preset')) ?? R7_PRESETS[0];
  const rest = new URLSearchParams(search);
  rest.delete('preset');
  const q = rest.toString();
  return <Navigate to={`${preset.to}${q ? `?${q}` : ''}`} replace />;
}

/** Prototype scaffolding on Now: the pages of LOOK142, one button each. Folded. */
export function Runs7Moments() {
  return (
    <Pane
      title="Run and job pages (prototype)"
      fold={{
        summary: 'Failed run, live log, waiting jobs, checks, notices, failures …',
      }}
    >
      <div className="p-moments">
        {R7_PRESETS.map((p) => (
          <LinkButton key={p.id} to={`${RUNS7}?preset=${p.id}`}>
            {p.label}
          </LinkButton>
        ))}
        <LinkButton to={`${RUNS7}/notices`}>Run notices</LinkButton>
        <LinkButton to="/analytics/failures">Run failures</LinkButton>
      </div>
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The run page

function useAsk() {
  const [busy, setBusy] = useState(false);
  const run = (ms: number, then: () => void) => {
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      then();
    }, ms);
  };
  return { busy, run };
}

type Scope = 'all' | 'failed' | 'one';

function RerunDialog({
  run,
  onClose,
  onDone,
}: {
  run: R7Run;
  onClose: () => void;
  onDone: (said: string) => void;
}) {
  const failed = run.jobs.filter((j) => j.state === 'failed');
  const [scope, setScope] = useState<Scope>(failed.length ? 'failed' : 'all');
  const [one, setOne] = useState(
    (run.jobs.find((j) => j.state === 'failed') ?? run.jobs[0])?.id ?? '',
  );
  const [debug, setDebug] = useState(false);
  const ask = useAsk();
  const label =
    scope === 'all'
      ? `Re-run all ${run.jobs.length} jobs`
      : scope === 'failed'
        ? `Re-run ${failed.length} failed ${failed.length === 1 ? 'job' : 'jobs'}`
        : 'Re-run this job';
  const oneName = run.jobs.find((j) => j.id === one)?.name ?? '';
  return (
    <Dialog
      title="Re-run"
      onClose={ask.busy ? () => undefined : onClose}
      primary={{
        label,
        busy: ask.busy,
        busyLabel: 'Asking GitHub',
        kind: 'primary',
        disabled: scope === 'failed' && failed.length === 0,
        reason: 'No job failed',
        onPress: () =>
          ask.run(1200, () => {
            log({
              kind: 'person',
              who: 'luis-mc',
              text: `luis-mc re-ran ${scope === 'one' ? oneName : scope === 'failed' ? 'the failed jobs' : 'all jobs'} of run #${run.id}${debug ? ' with debug logs' : ''}.`,
              code: `run.rerun run=${run.id} scope=${scope} debug=${String(debug)} actor=luis-mc`,
            });
            onDone(
              `Attempt ${run.attempt + 1} asked. GitHub queues ${scope === 'one' ? oneName : scope === 'failed' ? 'the failed jobs' : 'all jobs'} within a second. A re-run costs $0 on the pool.`,
            );
          }),
      }}
    >
      <ChoiceChips
        label="Which jobs"
        value={scope}
        onChange={(v) => setScope(v as Scope)}
        choices={[
          {
            value: 'failed',
            label: `Failed jobs (${failed.length})`,
            ...(failed.length ? {} : { disabledReason: 'No job failed' }),
          },
          { value: 'all', label: `All jobs (${run.jobs.length})` },
          { value: 'one', label: 'One job' },
        ]}
      />
      {scope === 'one' ? (
        <SelectField
          label="Job"
          value={one}
          onChange={setOne}
          choices={run.jobs.map((j) => ({ value: j.id, label: j.name }))}
        />
      ) : null}
      <p className="ds-text">
        The jobs that need {scope === 'one' ? 'this one' : 'them'} run again after it.
        About {dur(Math.max(...run.jobs.map((j) => j.runSecs)) + 20)} on the pool.
      </p>
      <Disclosure summary="More options">
        <CheckRow
          label="Enable debug logging"
          checked={debug}
          onChange={setDebug}
          help="Adds the runner's own lines to the log. Easier to read than to write; leave it off unless a job fails without a clear reason."
        />
      </Disclosure>
    </Dialog>
  );
}

function StopDialog({
  run,
  force,
  onClose,
  onDone,
}: {
  run: R7Run;
  force: boolean;
  onClose: () => void;
  onDone: (said: string) => void;
}) {
  const ask = useAsk();
  const live = run.jobs.filter((j) => j.state === 'running').map((j) => j.name);
  return (
    <Dialog
      title={force ? 'Force stop the run' : 'Stop the run'}
      onClose={ask.busy ? () => undefined : onClose}
      primary={{
        label: force ? 'Force stop' : 'Stop the run',
        busy: ask.busy,
        busyLabel: force ? 'Forcing' : 'Stopping',
        kind: 'danger',
        onPress: () =>
          ask.run(1200, () => {
            log({
              kind: 'person',
              who: 'luis-mc',
              text: `luis-mc ${force ? 'force stopped' : 'stopped'} run #${run.id}.`,
              code: `run.${force ? 'force_cancel' : 'cancel'} run=${run.id} actor=luis-mc`,
            });
            onDone(
              force
                ? 'Force stop asked. GitHub ends the run without waiting for the jobs to clean up.'
                : 'Stop asked. Jobs get 30 seconds to clean up. If the run is still going after that, Force stop appears here.',
            );
          }),
      }}
    >
      <p className="ds-text">
        {force
          ? 'The jobs end at once and skip their clean-up steps. Use it only when Stop did not end the run.'
          : 'The jobs stop where they are. Finished jobs keep their results; the log up to now stays.'}
      </p>
      {live.length ? (
        <ul className="ds-list" aria-label="Jobs that stop">
          {live.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
    </Dialog>
  );
}

/** A small markdown subset (### heading, - item, text) drawn as text. Never HTML (D222: summaries are sanitised). */
function Summary({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="p7-md">
      {lines.map((l, i) =>
        l.startsWith('### ') ? (
          <h4 key={i}>{l.slice(4)}</h4>
        ) : l.startsWith('- ') ? (
          <ul key={i}>
            <li>{l.slice(2)}</li>
          </ul>
        ) : (
          <p key={i} className="p-plain">
            {l}
          </p>
        ),
      )}
    </div>
  );
}

function JobLine({ run, j }: { run: R7Run; j: R7Job }) {
  return (
    <li className="p-job" data-state={j.state}>
      <span className="p-job__state">
        <State7 state={j.state} />
      </span>
      <span className="p-job__main">
        <Link
          className="ds-link p-job__name"
          to={j.state === 'failed' ? errorLink(run, j) : jobUrl(run.id, j.id)}
        >
          {j.name}
        </Link>
        <span
          className="p-job__line"
          data-tone={j.state === 'failed' ? 'problem' : undefined}
        >
          {jobLine(j)}
        </span>
      </span>
      <span className="p-job__where">
        {j.state === 'skipped' || j.state === 'queued' ? '' : `${j.machine}, ${j.size}`}
      </span>
      <span className="p-job__time">
        {j.state === 'waiting'
          ? `waiting ${dur(j.queueSecs)}`
          : j.state === 'skipped' || j.state === 'queued'
            ? ''
            : j.state === 'running'
              ? 'running'
              : dur(j.runSecs)}
      </span>
    </li>
  );
}

function groupState(jobs: readonly R7Job[]): R7State {
  for (const s of ['failed', 'waiting', 'running', 'queued', 'skipped'] as const)
    if (jobs.some((j) => j.state === s)) return s;
  return 'passed';
}

function RunGraph({ run }: { run: R7Run }) {
  const nav = useNavigate();
  // One box per job, or per matrix group; a group says how many of its jobs are in which state.
  const key = (j: R7Job) => j.group ?? j.id;
  const ids = [...new Set(run.jobs.map(key))];
  const nodes: JobGraphNode[] = ids.map((id) => {
    const jobs = run.jobs.filter((j) => key(j) === id);
    const st = groupState(jobs);
    const bad =
      jobs.find((j) => j.state === 'failed') ??
      jobs.find((j) => j.state === 'waiting') ??
      jobs[0];
    const w = jobs.find((j) => j.state === 'waiting' && j.wait);
    const sub =
      jobs.length > 1
        ? `${jobs.filter((j) => j.state === 'passed').length} of ${jobs.length} passed${st === 'failed' ? ', 1 failed' : ''}`
        : st === 'waiting' && w?.wait
          ? `waits: ${R7_WAITS[w.wait].word.toLowerCase()}`
          : st === 'failed'
            ? 'failed'
            : st === 'skipped'
              ? 'skipped'
              : st === 'queued'
                ? 'not queued yet'
                : st === 'running'
                  ? 'running'
                  : dur(jobs[0]?.runSecs ?? 0);
    return {
      id,
      label: jobs.length > 1 ? id : (jobs[0]?.name ?? id),
      sublabel: sub,
      status: KIND[st],
      ...(jobs.length > 1 ? { copies: jobs.length } : {}),
      ...(st === 'failed' ? { critical: true } : {}),
      onOpen: () =>
        void nav(
          bad
            ? bad.state === 'failed'
              ? errorLink(run, bad)
              : jobUrl(run.id, bad.id)
            : runUrl(run.id),
        ),
    };
  });
  const edges = new Map<string, [string, string]>();
  for (const j of run.jobs)
    for (const n of j.needs) {
      const from = key(run.jobs.find((x) => x.id === n) ?? j);
      if (from !== key(j)) edges.set(`${from}>${key(j)}`, [from, key(j)]);
    }
  return (
    <JobGraph
      label={`Jobs of run #${run.id} and what each needs`}
      nodes={nodes}
      edges={[...edges.values()]}
      emptyText="This run has no jobs."
    />
  );
}

export function Run7Screen() {
  const { rid = '' } = useParams();
  const run = r7Run(rid);
  const [dialog, setDialog] = useState<'rerun' | 'stop' | 'force' | null>(null);
  const [said, setSaid] = useState('');
  const [stopped, setStopped] = useState(false);
  const live = run.state === 'running' || run.state === 'waiting';
  const failed = run.jobs.filter((j) => j.state === 'failed');
  const first = failed[0];
  const fs = first ? failedStep(first) : undefined;
  const waits = run.jobs.filter((j) => j.state === 'waiting');
  const errs = fs ? fs.lines.filter((l) => l.kind === 'error') : [];
  const tail = fs ? fs.lines.filter((l) => l.text.trim() !== '').slice(-6) : [];
  const rest = [...run.jobs].filter((j) => j.state !== 'failed' && j.state !== 'waiting');
  const counts = (
    ['failed', 'waiting', 'running', 'passed', 'skipped', 'queued'] as const
  )
    .map((s) => [s, run.jobs.filter((j) => j.state === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${s === 'queued' ? 'not queued yet' : s}`)
    .join(', ');
  const ann = run.annotations;
  const files = [...new Set(ann.map((a) => a.file))];
  const order = { error: 0, warning: 1, notice: 2 } as const;
  const summaries = run.jobs.filter((j) => j.summary);
  const hits = run.cache.filter((c) => c.hit).length;
  const sha = run.sha;
  return (
    <Page>
      <PageHeader
        title={run.title}
        lead={`${run.repo} · ${run.workflow} · ${run.branch} · ${run.trigger} · started by ${run.by} · attempt ${run.attempt} · commit ${sha}`}
      />
      <p className="p-result">
        <State7 state={run.state} />{' '}
        {live
          ? `for ${run.runningFor ?? ''}`
          : `${run.startedAt} to ${run.endedAt ?? ''}`}{' '}
        · {counts}
      </p>
      {first && fs ? (
        <Message
          tone="problem"
          action={
            <LinkButton to={errorLink(run, first)}>Open the log at the error</LinkButton>
          }
        >
          {first.name} failed at step {fs.n}, {fs.name}, after {dur(fs.secs)} (
          {failed.length > 1
            ? `${failed.length} jobs failed in all`
            : 'the only failed job'}
          ).
        </Message>
      ) : null}
      {first && fs ? (
        <Pane title="What went wrong" count={errs.length}>
          <CodeLines text={errs.map((l) => l.text).join('\n')} />
          <Disclosure summary={`Last ${tail.length} lines of the step`}>
            <CodeLines text={tail.map((l) => l.text).join('\n')} />
          </Disclosure>
        </Pane>
      ) : null}
      {waits.length ? (
        <Message tone="needs-you">
          {waits.length} {waits.length === 1 ? 'job waits' : 'jobs wait'}, for{' '}
          {new Set(waits.map((w) => w.wait)).size}{' '}
          {new Set(waits.map((w) => w.wait)).size === 1 ? 'reason' : 'different reasons'}.
          Each job below says why and what to do.
        </Message>
      ) : null}
      <Pane title="Jobs" count={run.jobs.length}>
        <RunGraph run={run} />
        <ul className="p-jobs">
          {problemJobs(run)
            .sort((a, b) => rank[a.state] - rank[b.state])
            .map((j) => (
              <JobLine key={j.id} run={run} j={j} />
            ))}
          {rest
            .filter((j) => j.state === 'running')
            .map((j) => (
              <JobLine key={j.id} run={run} j={j} />
            ))}
        </ul>
        {rest.filter((j) => j.state !== 'running').length ? (
          <details className="ds-details">
            <summary>
              {rest.filter((j) => j.state !== 'running').length} other jobs (
              {[
                ...new Set(
                  rest
                    .filter((j) => j.state !== 'running')
                    .map((j) => STATE_WORD[j.state]),
                ),
              ].join(', ')}
              )
            </summary>
            <ul className="p-jobs">
              {rest
                .filter((j) => j.state !== 'running')
                .sort((a, b) => rank[a.state] - rank[b.state])
                .map((j) => (
                  <JobLine key={j.id} run={run} j={j} />
                ))}
            </ul>
          </details>
        ) : null}
      </Pane>
      <Pane
        title="Annotations"
        count={ann.length}
        fold={{
          summary: ann.length
            ? `${ann.filter((a) => a.level === 'error').length} errors, ${ann.filter((a) => a.level === 'warning').length} warnings, ${ann.filter((a) => a.level === 'notice').length} notices in ${files.length} files`
            : 'None',
          open: ann.some((a) => a.level === 'error'),
        }}
      >
        {files.map((f) => (
          <div key={f} className="p-sub">
            <strong>
              <code>{f}</code>
            </strong>
            <ul className="p-plain">
              {ann
                .filter((a) => a.file === f)
                .sort((a, b) => order[a.level] - order[b.level] || a.line - b.line)
                .map((a) => (
                  <li key={`${a.file}${a.line}${a.text}`}>
                    <Status
                      kind={
                        a.level === 'error'
                          ? 'failed'
                          : a.level === 'warning'
                            ? 'waiting'
                            : 'info'
                      }
                      word={a.level}
                    />{' '}
                    line {a.line}: {a.text}{' '}
                    <Link className="ds-link" to={jobUrl(run.id, a.job)}>
                      {run.jobs.find((j) => j.id === a.job)?.name ?? a.job}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </Pane>
      <Pane
        title="Artifacts"
        count={run.artifacts.length}
        fold={{
          summary: run.artifacts.length
            ? run.artifacts.map((a) => `${a.name} (${a.size})`).join(', ')
            : 'None yet',
        }}
      >
        {run.artifacts.map((a) => (
          <div key={a.name} className="p-row">
            <span className="p-row__main">
              <strong>{a.name}</strong>, {a.size}. {a.expires}.
            </span>
            <span className="p-row__act">
              <Button
                onPress={() =>
                  setSaid(
                    `Download of ${a.name} started. crsp passes it on from GitHub; nothing is stored here.`,
                  )
                }
              >
                Download
              </Button>
            </span>
          </div>
        ))}
      </Pane>
      <Pane
        title="Job summaries"
        count={summaries.length}
        fold={{
          summary: summaries.length
            ? summaries.map((j) => j.name).join(', ')
            : 'No job wrote a summary',
        }}
      >
        {summaries.map((j) => (
          <div key={j.id} className="p-sub">
            <strong>{j.name}</strong>
            <Summary text={j.summary ?? ''} />
          </div>
        ))}
      </Pane>
      <Pane
        title="Cache"
        fold={{
          summary: run.cache.length
            ? `${hits} of ${run.cache.length} caches found${run.cache.length - hits ? `, ${run.cache.length - hits} missed` : ''}`
            : 'No job asked for a cache yet',
        }}
      >
        <ul className="p-plain">
          {run.cache.map((c) => (
            <li key={c.key}>
              <Status kind={c.hit ? 'ok' : 'info'} word={c.hit ? 'found' : 'missed'} />{' '}
              <code>{c.key}</code>
              {c.hit ? `, ${c.size}` : ', built again and saved'} ({c.job})
            </li>
          ))}
        </ul>
      </Pane>
      <Disclosure summary="More facts of the run">
        <ul className="p-plain">
          <li>
            Checks of this commit:{' '}
            <Link className="ds-link" to={checksUrl(sha)}>
              all checks of {sha}
            </Link>
          </li>
          <li>GitHub run id {run.id}</li>
        </ul>
      </Disclosure>
      <ActionBar
        status={
          said ||
          (live
            ? stopped
              ? 'Stopping the run.'
              : 'The run is still going.'
            : failed.length
              ? `${failed.length} of ${run.jobs.length} jobs failed.`
              : 'Every job passed.')
        }
        secondary={
          <>
            {live && stopped ? (
              <Button
                kind="stop"
                onPress={() => setDialog('force')}
                reason="Use it when Stop did not end the run."
              >
                Force stop
              </Button>
            ) : null}
            <ExternalButton
              href={`https://github.com/${run.repo}/actions/runs/${run.id}`}
            >
              See it on GitHub
            </ExternalButton>
          </>
        }
        primary={
          live ? (
            <Button
              kind="stop"
              disabled={stopped}
              reason="Stop asked"
              onPress={() => setDialog('stop')}
            >
              Stop the run
            </Button>
          ) : (
            <Button kind="primary" onPress={() => setDialog('rerun')}>
              {failed.length
                ? `Re-run ${failed.length} failed ${failed.length === 1 ? 'job' : 'jobs'}`
                : 'Re-run all jobs'}
            </Button>
          )
        }
      />
      {dialog === 'rerun' ? (
        <RerunDialog
          run={run}
          onClose={() => setDialog(null)}
          onDone={(s) => {
            setSaid(s);
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === 'stop' || dialog === 'force' ? (
        <StopDialog
          run={run}
          force={dialog === 'force'}
          onClose={() => setDialog(null)}
          onDone={(s) => {
            setSaid(s);
            setStopped(true);
            setDialog(null);
          }}
        />
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The log viewer

type Mode = 'highlight' | 'only';
const GLYPH = {
  pending: '·',
  running: '▶',
  passed: '✓',
  failed: '✕',
  skipped: '–',
} as const;
const LIVE_POOL = [
  '  ✓ [chromium] › orders.spec.ts:{n} › the order list sorts by date ({ms} ms)',
  '  ✓ [chromium] › search.spec.ts:{n} › a typo still finds the product ({ms} ms)',
  '  ✓ [chromium] › login.spec.ts:{n} › a wrong password shows the hint ({ms} ms)',
  '  ✓ [chromium] › cart.spec.ts:{n} › the total follows the coupon ({ms} ms)',
];
const liveLine = (i: number): R7Line => ({
  kind: 'plain',
  text: (LIVE_POOL[i % LIVE_POOL.length] ?? '')
    .replace('{n}', String(20 + i))
    .replace('{ms}', String(310 + ((i * 97) % 700))),
});

function StepLog({
  job,
  step,
  lines,
  q,
  mode,
  noise,
  open,
  onToggle,
  target,
  live,
  tick,
  runId,
}: {
  job: R7Job;
  step: R7Step;
  lines: readonly R7Line[];
  q: string;
  mode: Mode;
  noise: boolean;
  open: boolean;
  onToggle: (o: boolean) => void;
  target: string;
  live: boolean;
  tick: number;
  runId: number;
}) {
  const needle = q.trim().toLowerCase();
  const hit = (l: R7Line) => needle !== '' && l.text.toLowerCase().includes(needle);
  const box = useRef<HTMLPreElement>(null);
  const [follow, setFollow] = useState(true);
  const [seen, setSeen] = useState(lines.length);
  const secs = step.state === 'running' ? step.secs + (FROZEN ? 0 : tick) : step.secs;
  useEffect(() => {
    const el = box.current;
    if (live && follow && el) {
      el.scrollTop = el.scrollHeight;
      setSeen(lines.length);
    }
  }, [lines.length, live, follow]);
  const rows: ReactNode[] = [];
  let hidden = 0;
  const flush = (at: number) => {
    if (hidden > 0) {
      rows.push(
        <p key={`h${at}`} className="p7-folded">
          {hidden} {hidden === 1 ? 'line' : 'lines'} hidden: download progress and runner
          notes.
        </p>,
      );
      hidden = 0;
    }
  };
  lines.forEach((l, i) => {
    const isHit = hit(l);
    const shown = needle ? (mode === 'only' ? isHit : true) : true;
    if (!shown) return;
    if (
      (l.kind === 'noise' || l.kind === 'debug') &&
      !noise &&
      !isHit &&
      l.kind !== undefined
    ) {
      hidden += 1;
      return;
    }
    flush(i);
    const id = `${step.n}:${i + 1}`;
    rows.push(
      <div
        key={i}
        className="p7-line"
        id={`L${step.n}-${i + 1}`}
        data-kind={l.kind}
        data-hit={isHit || undefined}
        data-target={target === id || undefined}
      >
        <Link
          className="ds-link p7-line__no"
          to={`?line=${id}`}
          aria-label={`Link to line ${i + 1} of step ${step.n}`}
        >
          {i + 1}
        </Link>
        <span>{l.text}</span>
      </div>,
    );
  });
  flush(lines.length);
  const matches = needle ? lines.filter(hit).length : 0;
  void runId;
  void job;
  return (
    <details
      className="p7-step"
      data-state={step.state}
      open={open}
      onToggle={(e) => onToggle(e.currentTarget.open)}
    >
      <summary>
        <span aria-hidden="true">{GLYPH[step.state]}</span>
        <span>{step.n}</span>
        <span>
          {step.name}
          {needle && matches
            ? ` (${matches} ${matches === 1 ? 'match' : 'matches'})`
            : ''}
        </span>
        <span>
          {step.state === 'pending'
            ? ''
            : step.state === 'skipped'
              ? 'skipped'
              : dur(secs)}
        </span>
      </summary>
      {step.lines.length === 0 && !live ? (
        <p className="p-fold-line">
          {step.state === 'pending' ? 'Has not started.' : 'Wrote nothing.'}
        </p>
      ) : (
        <>
          <pre
            ref={box}
            className="p7-log"
            data-live={live || undefined}
            aria-label={`Log of step ${step.name}`}
            onScroll={(e) => {
              if (!live) return;
              const el = e.currentTarget;
              const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
              setFollow(bottom);
              if (bottom) setSeen(lines.length);
            }}
          >
            {rows}
          </pre>
          {live ? (
            <p className="p7-follow" aria-live="polite">
              {follow ? (
                <span>Following the live log. Scroll up to stop it from moving.</span>
              ) : (
                <>
                  <span>
                    Paused while you read. {Math.max(0, lines.length - seen)} new lines
                    wait.
                  </span>
                  <Button
                    onPress={() => {
                      const el = box.current;
                      if (el) el.scrollTop = el.scrollHeight;
                      setFollow(true);
                    }}
                  >
                    Jump to the latest line
                  </Button>
                </>
              )}
            </p>
          ) : null}
        </>
      )}
    </details>
  );
}

export function LogViewer({ run, job }: { run: { id: number }; job: R7Job }) {
  const [sp] = useSearchParams();
  const target = sp.get('line') ?? '';
  const tick = useTick();
  const running = job.state === 'running';
  // The live step grows by one line a second and a bit (unless held); every other step is as it was written.
  const liveStep = job.steps.find((s) => s.state === 'running');
  const extra = running && !FROZEN ? Math.floor(tick * 1.1) : 0;
  const bodyOf = useCallback(
    (s: R7Step): readonly R7Line[] =>
      s === liveStep
        ? [...s.lines, ...Array.from({ length: extra }, (_, i) => liveLine(i))]
        : s.lines,
    [liveStep, extra],
  );
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>('highlight');
  const [noise, setNoise] = useState(false);
  const needle = q.trim().toLowerCase();
  const initialOpen = () => {
    const o: Record<number, boolean> = {};
    for (const s of job.steps) o[s.n] = s.state === 'failed' || s.state === 'running';
    const t = target.split(':')[0];
    if (t) o[Number(t)] = true;
    return o;
  };
  const [open, setOpen] = useState<Record<number, boolean>>(initialOpen);
  const [quietOpen, setQuietOpen] = useState(false);
  useEffect(() => {
    const t = target.split(':')[0];
    if (t) setOpen((o) => ({ ...o, [Number(t)]: true }));
  }, [target]);
  // Open the step of the error and scroll to its line; a link to a line does the same.
  useEffect(() => {
    const fs = failedStep(job);
    const want = target || (fs ? `${fs.n}:${errorIndex(fs)}` : '');
    if (!want) return undefined;
    const [s, n] = want.split(':');
    const id = window.setTimeout(
      () => document.getElementById(`L${s}-${n}`)?.scrollIntoView({ block: 'center' }),
      60,
    );
    return () => window.clearTimeout(id);
  }, [target, job]);
  const all = job.steps.map((s) => ({ s, lines: bodyOf(s) }));
  const total = needle
    ? all.reduce(
        (a, x) => a + x.lines.filter((l) => l.text.toLowerCase().includes(needle)).length,
        0,
      )
    : 0;
  const inSteps = needle
    ? all.filter((x) => x.lines.some((l) => l.text.toLowerCase().includes(needle))).length
    : 0;
  const quiet = all.filter((x) => x.s.quiet);
  const main = all.filter((x) => !x.s.quiet);
  const noiseCount = all.reduce(
    (a, x) => a + x.lines.filter((l) => l.kind === 'noise' || l.kind === 'debug').length,
    0,
  );
  const draw = (x: { s: R7Step; lines: readonly R7Line[] }) => {
    const has = needle
      ? x.lines.some((l) => l.text.toLowerCase().includes(needle))
      : true;
    if (needle && mode === 'only' && !has) return null;
    return (
      <StepLog
        key={x.s.n}
        job={job}
        step={x.s}
        lines={x.lines}
        q={q}
        mode={mode}
        noise={noise}
        open={needle ? has : (open[x.s.n] ?? false)}
        onToggle={(o) => setOpen((p) => ({ ...p, [x.s.n]: o }))}
        target={target}
        live={x.s === liveStep}
        tick={tick}
        runId={run.id}
      />
    );
  };
  return (
    <Pane
      title="Steps and log"
      count={job.steps.length}
      actions={
        <ExpandAll
          what="steps"
          allOpen={job.steps.every((s) => open[s.n]) && (quiet.length === 0 || quietOpen)}
          allClosed={job.steps.every((s) => !open[s.n]) && !quietOpen}
          onExpand={() => {
            setOpen(Object.fromEntries(job.steps.map((s) => [s.n, true])));
            setQuietOpen(true);
          }}
          onCollapse={() => {
            setOpen({});
            setQuietOpen(false);
          }}
        />
      }
    >
      <div className="p7-toolbar" role="search">
        <SearchBar
          value={q}
          onChange={setQ}
          label="Search all steps"
          placeholder="error, timeout, a file name"
        />
        <Segmented
          label="What the search shows"
          allLabel={null}
          value={mode}
          onChange={(v) => setMode(v === '' ? 'highlight' : v)}
          options={[
            { value: 'highlight', label: 'Mark matches' },
            { value: 'only', label: 'Only matching lines' },
          ]}
        />
      </div>
      <p className="p-fold-line" aria-live="polite">
        {needle
          ? total
            ? `${total} ${total === 1 ? 'match' : 'matches'} in ${inSteps} of ${job.steps.length} steps.`
            : 'No match in any step.'
          : `${job.steps.length} steps. The failed or running step is open.`}
      </p>
      <CheckRow
        label={`Show download progress and runner notes (${noiseCount} lines)`}
        checked={noise}
        onChange={setNoise}
      />
      {main.map(draw)}
      {quiet.length ? (
        <details
          className="ds-details"
          open={quietOpen}
          onToggle={(e) => setQuietOpen(e.currentTarget.open)}
        >
          <summary>
            Set up and clean-up ({quiet.length} steps,{' '}
            {dur(quiet.reduce((a, x) => a + x.s.secs, 0))})
          </summary>
          {quiet.map(draw)}
        </details>
      ) : null}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Resources of one job

const SIZES = [
  { label: 'small', cpus: 1, gb: 2 },
  { label: 'medium', cpus: 2, gb: 4 },
  { label: 'large', cpus: 4, gb: 8 },
  { label: 'xl', cpus: 8, gb: 16 },
] as const;

function Resources({ job }: { job: R7Job }) {
  const u = job.use;
  if (!u) {
    return (
      <Pane
        title="CPU, memory and disk"
        fold={{ summary: 'Measured while the job runs' }}
      >
        <p className="p-empty">This job has not run, so nothing was measured.</p>
      </Pane>
    );
  }
  const n = u.cpu.length;
  const per = job.runSecs / n;
  const marks = new Map<number, string>();
  let at = 0;
  for (const s of job.steps) {
    if (s.state !== 'pending' && s.state !== 'skipped' && !s.quiet)
      marks.set(Math.min(n - 1, Math.floor(at / per)), `Step ${s.n} starts: ${s.name}`);
    at += s.secs;
  }
  const t = (i: number) =>
    `${Math.floor((i * per) / 60)}:${String(Math.round((i * per) % 60)).padStart(2, '0')}`;
  const mk = (id: string, label: string, v: readonly number[]): Series => ({
    id,
    label,
    points: v.map((y, i) => ({
      x: t(i),
      y,
      ...(marks.has(i) ? { note: marks.get(i) as string } : {}),
    })),
  });
  const cpuPct = u.peakCpu;
  const memPct = Math.round((u.peakMemGb / u.gb) * 100);
  const idx = SIZES.findIndex((s) => s.label === u.label);
  const small = SIZES[idx - 1];
  const big = SIZES[idx + 1];
  const tooBig = idx > 0 && cpuPct < 40 && memPct < 40 && small !== undefined;
  const tooSmall =
    idx < SIZES.length - 1 && (cpuPct > 92 || memPct > 90) && big !== undefined;
  const to = tooBig ? small : tooSmall ? big : undefined;
  return (
    <Pane
      title="CPU, memory and disk"
      fold={{
        summary: `Peak CPU ${cpuPct}%, memory ${u.peakMemGb} of ${u.gb} GB on ${u.label}${to ? `. Fits ${to.label} better.` : '. The size fits.'}`,
        open: Boolean(to),
      }}
    >
      <TrendChart
        label={`CPU, memory and disk of ${job.name} over the run, with the start of each step`}
        unit="percent"
        series={[
          mk('cpu', `CPU (of ${u.cpus})`, u.cpu),
          mk('mem', `Memory (of ${u.gb} GB)`, u.mem),
          mk('disk', 'Disk', u.disk),
        ]}
        emptyText="Nothing was measured."
      />
      <p className="p-fold-line">
        Steps on the chart:{' '}
        {[...marks.values()].map((m) => m.replace(' starts', '')).join(', ')}.
      </p>
      {to ? (
        <Message tone="note">
          {tooBig
            ? `This job used at most ${cpuPct}% of ${u.cpus} CPUs and ${u.peakMemGb} of ${u.gb} GB. It is too big for its size.`
            : `This job reached ${Math.max(cpuPct, memPct)}% of its ${u.label} machine. It is too small and may slow down or run out of memory.`}{' '}
          Switch the label to <code>crsp-{to.label}</code> ({to.cpus} CPU, {to.gb} GB) in
          the workflow file:
        </Message>
      ) : (
        <Message tone="done">
          The size fits: peak CPU {cpuPct}%, memory {memPct}% of {u.gb} GB.
        </Message>
      )}
      {to ? (
        <CodeBlock
          label="Runner label to use"
          text={`runs-on: [self-hosted, crsp-${to.label}]`}
        />
      ) : null}
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The job page

export function Job7Screen() {
  const { rid = '', jid = '' } = useParams();
  const run = r7Run(rid);
  const job = r7Job(run, jid);
  const tick = useTick();
  const nav = useNavigate();
  const [said, setSaid] = useState('');
  const [dialog, setDialog] = useState<'rerun' | 'stop' | null>(null);
  const ask = useAsk();
  const live = job.state === 'running';
  const fs = failedStep(job);
  const errs = fs ? fs.lines.filter((l) => l.kind === 'error').slice(0, 4) : [];
  const waited = job.queueSecs + (job.state === 'waiting' && !FROZEN ? tick : 0);
  const ran = job.runSecs + (live && !FROZEN ? tick : 0);
  const sizeName = job.use?.label ?? job.size;
  const size = SIZES.find((s) => s.label === sizeName) ?? SIZES[1];
  const w = job.wait ? R7_WAITS[job.wait] : undefined;
  const nextWait = () =>
    ask.run(900, () => {
      if (job.wait === 'concurrency') return void nav(runUrl(8142));
      if (job.wait === 'drained') return void nav('/pool/machines/winbuild');
      if (job.wait === 'no_runner') return void nav('/pool/configuration');
      setSaid(w?.done ?? '');
    });
  const facts = [
    {
      name: 'Runs on',
      value: `${job.machine}, ${sizeName} (${size.cpus} CPU, ${size.gb} GB)`,
    },
    {
      name: 'Machine ready in',
      value:
        job.state === 'waiting' || job.state === 'queued' || job.state === 'skipped'
          ? 'Not started'
          : dur(job.bootSecs),
    },
    {
      name: 'Waited in line',
      value:
        job.state === 'skipped' || job.state === 'queued' ? 'Not queued' : dur(waited),
    },
    {
      name: 'Ran',
      value:
        job.state === 'waiting' || job.state === 'skipped' || job.state === 'queued'
          ? 'Not started'
          : dur(ran),
    },
    {
      name: 'Start to end',
      value:
        job.state === 'waiting' || job.state === 'skipped' || job.state === 'queued'
          ? 'Not started'
          : dur(waited + job.bootSecs + ran),
    },
    {
      name: 'Saved against GitHub-hosted',
      value: job.savedMin ? `about ${job.savedMin} min` : 'less than a minute',
    },
  ];
  return (
    <Page>
      <PageHeader
        title={job.name}
        lead={`Job in ${run.repo} · ${run.workflow} · ${run.branch} · commit ${run.sha} · attempt ${run.attempt}`}
      />
      <p className="p-result">
        <State7 state={job.state} /> {jobLine(job)}
      </p>
      {job.state === 'failed' && fs ? (
        <Message
          tone="problem"
          action={
            <LinkButton to={errorLink(run, job)}>Show the error in the log</LinkButton>
          }
        >
          Failed at step {fs.n}, {fs.name}, after {dur(fs.secs)}.{' '}
          <code className="p-errline">{errs[0]?.text ?? ''}</code>
        </Message>
      ) : null}
      {job.state === 'waiting' && w ? (
        <Pane title="Why it waits" tone="needs">
          <p className="p-result">{w.word}</p>
          <p className="p-plain">{w.sentence}</p>
          <p className="p-plain">
            Next: <strong>{w.next}</strong>.
          </p>
        </Pane>
      ) : null}
      {job.state === 'queued' ? (
        <Message tone="note">
          Not queued yet. It queues when {job.needs.join(' and ')} finish.
        </Message>
      ) : null}
      <Pane title="Job card">
        <FactGrid dense items={facts} />
      </Pane>
      {job.state === 'waiting' ||
      job.state === 'queued' ||
      job.state === 'skipped' ? null : (
        <LogViewer run={run} job={job} />
      )}
      {job.state === 'waiting' ||
      job.state === 'queued' ||
      job.state === 'skipped' ? null : (
        <Resources job={job} />
      )}
      {job.summary ? (
        <Pane
          title="Summary from the job"
          fold={{ summary: job.summary.split('\n')[0]?.replace('### ', '') ?? '' }}
        >
          <Summary text={job.summary} />
        </Pane>
      ) : null}
      <ActionBar
        status={
          said ||
          (live
            ? 'Steps and the log update as the runner reports them.'
            : `${job.name} ${STATE_WORD[job.state]}.`)
        }
        secondary={
          <ExternalButton
            href={`https://github.com/${run.repo}/actions/runs/${run.id}/job/${job.id}`}
          >
            See it on GitHub
          </ExternalButton>
        }
        primary={
          job.state === 'waiting' && w ? (
            w.external ? (
              <ExternalButton
                kind="primary"
                href={`https://github.com/${run.repo}/actions/runs/${run.id}`}
                onOpen={() => setSaid(w.done)}
              >
                {w.next}
              </ExternalButton>
            ) : (
              <Button
                kind="primary"
                busy={ask.busy}
                busyLabel="Opening"
                onPress={nextWait}
              >
                {w.next}
              </Button>
            )
          ) : live ? (
            <Button kind="stop" onPress={() => setDialog('stop')}>
              Stop the run
            </Button>
          ) : job.state === 'skipped' || job.state === 'queued' ? (
            <LinkButton kind="primary" to={runUrl(run.id)}>
              Open the run
            </LinkButton>
          ) : (
            <Button kind="primary" onPress={() => setDialog('rerun')}>
              {job.state === 'failed' ? 'Re-run this job' : 'Re-run this job'}
            </Button>
          )
        }
      />
      {dialog === 'rerun' ? (
        <RerunDialog
          run={{ ...run, jobs: [job, ...run.jobs.filter((j) => j !== job)] }}
          onClose={() => setDialog(null)}
          onDone={(s) => {
            setSaid(s);
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === 'stop' ? (
        <StopDialog
          run={run}
          force={false}
          onClose={() => setDialog(null)}
          onDone={(s) => {
            setSaid(s);
            setDialog(null);
          }}
        />
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The checks of a commit

const CHECK_RANK: Record<R7State, number> = {
  failed: 0,
  waiting: 1,
  running: 2,
  queued: 3,
  cancelled: 4,
  skipped: 5,
  passed: 6,
};

export function Checks7Screen() {
  const nav = useNavigate();
  const rows = [...R7_CHECKS].sort((a, b) => CHECK_RANK[a.state] - CHECK_RANK[b.state]);
  const count = (s: R7State) => R7_CHECKS.filter((c) => c.state === s).length;
  const bad = rows.find((c) => c.state === 'failed');
  const run = r7Run(bad?.run ?? 8141);
  const open = (c: R7Check) => {
    if (!c.run) return;
    const j =
      run.id === c.run
        ? run.jobs.find((x) => x.id === c.job)
        : r7Run(c.run).jobs.find((x) => x.id === c.job);
    void nav(
      j && j.state === 'failed'
        ? errorLink(r7Run(c.run), j)
        : c.job
          ? jobUrl(c.run, c.job)
          : runUrl(c.run),
    );
  };
  const cols: Column<R7Check>[] = [
    {
      id: 'state',
      header: 'Result',
      cell: (c) => <State7 state={c.state} />,
      sort: (c) => CHECK_RANK[c.state],
    },
    {
      id: 'name',
      header: 'Check',
      grow: 2,
      cell: (c) =>
        c.run ? (
          <Link
            className="ds-link"
            to={
              c.job
                ? c.state === 'failed'
                  ? errorLink(
                      r7Run(c.run),
                      r7Run(c.run).jobs.find((j) => j.id === c.job) as R7Job,
                    )
                  : jobUrl(c.run, c.job)
                : runUrl(c.run)
            }
          >
            {c.name}
          </Link>
        ) : (
          c.name
        ),
      title: (c) => c.name,
    },
    {
      id: 'note',
      header: 'What happened',
      grow: 3,
      cell: (c) => c.note,
      title: (c) => c.note,
    },
    { id: 'where', header: 'Runs on', secondary: true, cell: (c) => c.where },
    {
      id: 'req',
      header: 'Needed to merge',
      secondary: true,
      cell: (c) => (c.required ? 'Yes' : 'No'),
    },
    {
      id: 'secs',
      header: 'Time',
      secondary: true,
      cell: (c) => (c.secs ? dur(c.secs) : ''),
    },
  ];
  return (
    <Page>
      <PageHeader
        title={R7_COMMIT.message}
        lead={`${R7_COMMIT.repo} · pull request #${R7_COMMIT.pr} · ${R7_COMMIT.branch} · commit ${R7_COMMIT.sha}`}
      />
      <p className="p-result">
        <Status kind="failed" word="not ready to merge" /> {count('failed')} failed,{' '}
        {count('waiting')} waiting, {count('skipped')} skipped, {count('passed')} passed
        of {R7_CHECKS.length} checks.
      </p>
      {bad ? (
        <Message
          tone="problem"
          action={<Button onPress={() => open(bad)}>Open the failed step</Button>}
        >
          {bad.name}: {bad.note}. {R7_CHECKS.filter((c) => c.state === 'skipped').length}{' '}
          checks were skipped because of it.
        </Message>
      ) : null}
      <Table
        caption="Every check of this commit, failed ones first"
        title="Checks"
        columns={cols}
        rows={rows}
        rowKey={(c) => c.id}
        fold="lines"
      />
      <ActionBar
        status={`${R7_CHECKS.length} checks, ${count('failed')} failed.`}
        secondary={
          <ExternalButton
            href={`https://github.com/${R7_COMMIT.repo}/pull/${R7_COMMIT.pr}`}
          >
            Open the pull request
          </ExternalButton>
        }
        primary={
          bad ? (
            <LinkButton
              kind="primary"
              to={errorLink(run, run.jobs.find((j) => j.id === bad.job) as R7Job)}
            >
              Open the failed step
            </LinkButton>
          ) : (
            <LinkButton kind="primary" to={NOW_PATH}>
              Open Runs
            </LinkButton>
          )
        }
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Notifications: the notice list and the desktop toast of "run failed" and "back to green" (D224)

export function Notices7Screen() {
  return (
    <Page>
      <PageHeader
        title="Run notices"
        lead="One notice for a run. The failures of one run come in one notice. Back to green is sent only after a failure."
      />
      <Pane title="Notice list" count={R7_NOTICES.length}>
        <ul className="p-jobs">
          {R7_NOTICES.map((n) => {
            const run = r7Run(n.run);
            const j = run.jobs.find((x) => x.id === n.job) as R7Job;
            const to = n.kind === 'failed' ? errorLink(run, j) : runUrl(run.id);
            return (
              <li
                key={n.id}
                className="p-job"
                data-state={n.kind === 'failed' ? 'failed' : 'passed'}
              >
                <span className="p-job__state">
                  <Status
                    kind={n.kind === 'failed' ? 'failed' : 'ok'}
                    word={n.kind === 'failed' ? 'run failed' : 'back to green'}
                  />
                </span>
                <span className="p-job__main">
                  <Link className="ds-link p-job__name" to={to}>
                    {n.title}
                  </Link>
                  <span className="p-job__line">{n.text}</span>
                </span>
                <span className="p-job__where">
                  {n.kind === 'failed' ? 'Opens the failed step' : 'Opens the run'}
                </span>
                <span className="p-job__time">{n.at}</span>
              </li>
            );
          })}
        </ul>
      </Pane>
      <Pane
        title="Desktop notification"
        fold={{ summary: 'As the desktop shows it for a failed run', open: true }}
      >
        <Message
          tone="problem"
          action={
            <LinkButton
              to={errorLink(
                r7Run(8141),
                r7Run(8141).jobs.find((j) => j.id === 'test-24') as R7Job,
              )}
            >
              Open the failed step
            </LinkButton>
          }
        >
          CI on feature/retry-loop failed. moobable run #8141: test (node 24) failed at
          Unit tests, 2 tests failed.
        </Message>
        <Message tone="done" dismissible={false}>
          CI on main is green again. moobable run #8144 passed.
        </Message>
      </Pane>
      <Pane
        title="How crsp decides"
        fold={{ summary: 'One notice per run; the channels you already set' }}
      >
        <ul className="p-plain">
          <li>
            The notice goes through the channels you set in Settings, Notices. There is
            nothing new to set up.
          </li>
          <li>One notice for a run, however many of its jobs fail.</li>
          <li>
            Back to green is sent once, after a failure, when the next run of the same
            workflow and branch passes.
          </li>
          <li>Every notice opens the failed step in crsp, not GitHub.</li>
        </ul>
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Analytics: failures ranked, flake rate

export function Failures7Screen() {
  const { t } = useSim();
  const store = useStore();
  const flaky = JOBS.find((j) => j.id === 4241);
  const showFlaky = Boolean(
    flaky && jobAt(flaky, t).state === 'failed' && !store.fixed.flaky && t < 640,
  );
  const ranked = [...R7_FAILURES].sort((a, b) => b.failed / b.runs - a.failed / a.runs);
  const items: BarItem[] = ranked.map((f) => ({
    key: `${f.repo}${f.workflow}`,
    label: `${f.repo.replace('luis-mc/', '')} · ${f.workflow}`,
    value: (f.failed / f.runs) * 100,
    text: `${Math.round((f.failed / f.runs) * 100)}% failed (${f.failed} of ${f.runs} runs, ${f.flaky} flaky)`,
    linkName: `failed runs of ${f.repo} ${f.workflow}`,
    to: runUrl(8141),
  }));
  const days = R7_FLAKE_TREND.map((y, i) => ({ x: `Nov ${21 + i}`, y }));
  const series: Series[] = [
    { id: 'flake', label: 'Flaky share of failures', points: days },
  ];
  const worst = ranked[0];
  return (
    <Page>
      <PageHeader
        title="Run failures"
        lead="Which repositories and workflows fail most, and how many of those failures pass on a second try."
      />
      {worst ? (
        <Message
          tone="note"
          action={<LinkButton to={runUrl(8141)}>Open the latest failed run</LinkButton>}
        >
          {worst.repo.replace('luis-mc/', '')} {worst.workflow} fails most often:{' '}
          {Math.round((worst.failed / worst.runs) * 100)}% of its runs.
        </Message>
      ) : null}
      {showFlaky ? (
        <Pane title="A failure that looks flaky" tone="problem">
          <p className="p-fold-line">
            <Status kind="waiting" word="flaky" />{' '}
            <b>personal-finances-management failed a time zone test.</b>{' '}
            src/import/dates.test.ts fails only in UTC+13; it passed on the last 5 runs of
            main. Likely the test, not the runner.
          </p>
          <p className="p-fold-line">
            <Button
              busy={Boolean(store.busy.flaky)}
              busyLabel="Re-running"
              onPress={() =>
                runFix('flaky', 2000, {
                  kind: 'person',
                  who: 'luis-mc',
                  text: 'luis-mc re-ran personal-finances-management test (attempt 2).',
                  code: 'job.rerun id=4241 actor=luis-mc',
                })
              }
            >
              Re-run the failed job
            </Button>
          </p>
          <CodeBlock
            label="Reproduce the flaky test"
            text="TZ=Pacific/Auckland pnpm vitest run src/import/dates.test.ts"
          />
        </Pane>
      ) : null}
      <Pane title="Failure rate by workflow" count={items.length}>
        <BarList
          label="Workflows ranked by the share of runs that failed"
          items={items}
        />
      </Pane>
      <Pane title="Flake rate">
        <TrendChart
          label="Share of failures that passed on a re-run, per day, last 14 days"
          series={series}
          unit="percent"
          emptyText="No failures in this range."
        />
        <p className="p-fold-line">
          A flaky failure passes on a re-run with no change.{' '}
          {R7_FAILURES.reduce((a, f) => a + f.flaky, 0)} of{' '}
          {R7_FAILURES.reduce((a, f) => a + f.failed, 0)} failures were flaky.
        </p>
      </Pane>
    </Page>
  );
}
