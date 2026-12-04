// The four screens of the CI-run path: Now (Pool's default), Run, Job and Machine. Each screen shows the answer
// first, keeps at most one primary action, and folds the pool detail away (LOOK119 part 2, rules L1 to L8).
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ActionBar,
  Button,
  Message,
  Meter,
  Page,
  PageHeader,
  Pane,
  StatTile,
} from '@crsp/ui';
import {
  JOBS,
  MACHINE,
  RUNS,
  clock,
  dur,
  jobAt,
  loadAt,
  runAt,
  type JobView,
  type RunView,
  type StepView,
} from './data';
import { Freshness, JobRow, RunBlock, StateWord, jobLine, runPath } from './parts';
import { NOW_PATH, jobPath } from './pool';
import { useSim } from './sim';

const FINISHED_WINDOW = 15 * 60;

function allRuns(t: number): RunView[] {
  return RUNS.map((r) => runAt(r, t));
}

function lastChange(t: number): { at: string; by: 'runner' | 'github' } {
  let best = -Infinity;
  let by: 'runner' | 'github' = 'github';
  for (const d of JOBS) {
    const j = jobAt(d, t);
    const moments = [d.startAt, j.endedAt ?? -Infinity];
    for (const m of moments)
      if (m <= t && m > best) {
        best = m;
        by = t - m < 4 ? 'runner' : 'github';
      }
  }
  return { at: clock(best), by };
}

/** Pool > Now: what runs, what waits and why, what just finished. One list, the answer above the fold. */
export function NowScreen() {
  const { t } = useSim();
  const runs = allRuns(t);
  const jobs = runs.flatMap((r) => r.jobs).filter((j) => j.state !== 'skipped');
  const running = jobs.filter((j) => j.state === 'running');
  const waiting = jobs.filter((j) => j.state === 'waiting');
  const failed = jobs.filter(
    (j) => j.state === 'failed' && t - (j.endedAt ?? 0) < FINISHED_WINDOW,
  );
  const open = runs.filter((r) => r.state === 'running' || r.state === 'waiting');
  const done = runs.filter(
    (r) =>
      (r.state === 'passed' || r.state === 'failed') &&
      t - (r.endedAt ?? 0) < FINISHED_WINDOW,
  );
  const load = loadAt(t);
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
  return (
    <Page>
      <PageHeader title="Now" lead={lead} />
      <Freshness at={fresh.at} by={fresh.by} />
      {idle ? (
        // Idle: no counters of zero and no empty boxes (rule L4). One line says the pool is ready; the last runs follow.
        <>
          <p className="p-empty">
            The pool is ready: {MACHINE.slots} free slots on {MACHINE.name}. A new job
            shows here within about a second.
          </p>
          <Pane title="Last runs" count={recent.length}>
            {recent.map((r) => (
              <RunBlock key={r.def.id} run={r} />
            ))}
          </Pane>
        </>
      ) : (
        <>
          <div className="p-tiles">
            <StatTile
              label="Running"
              value={String(running.length)}
              unit="jobs"
              tone="ok"
              to="#open"
              linkName="See them"
              note={`${load.busy} of ${MACHINE.slots} slots on ${MACHINE.name}`}
            />
            <StatTile
              label="Waiting"
              value={String(waiting.length)}
              unit="jobs"
              tone="warn"
              to={waiting.length ? '#open' : undefined}
              linkName={waiting.length ? 'See why' : undefined}
              note={waiting[0] ? 'for memory on GameRoomPC' : 'nothing waits'}
            />
            <StatTile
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
          </div>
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
              {done.map((r) => (
                <RunBlock key={r.def.id} run={r} />
              ))}
            </Pane>
          ) : null}
        </>
      )}
      <p className="p-machine-line">
        <Link className="ds-link" to={`/pool/machines/${MACHINE.id}`}>
          {MACHINE.name}
        </Link>
        : memory {load.memory}% of {MACHINE.memoryBudget}%, CPU {load.cpu}% of{' '}
        {MACHINE.cpuBudget}%, {load.busy} of {MACHINE.slots} slots busy.
      </p>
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

function Crumbs({ items }: { items: readonly { to?: string; label: string }[] }) {
  return (
    <nav aria-label="Where you are" className="p-crumbs">
      {items.map((c, i) => (
        <span key={c.label}>
          {i ? <span aria-hidden="true"> › </span> : null}
          {c.to ? (
            <Link className="ds-link" to={c.to}>
              {c.label}
            </Link>
          ) : (
            c.label
          )}
        </span>
      ))}
    </nav>
  );
}

function runMeta(r: RunView): string {
  const d = r.def;
  const parts = [d.repo, `#${d.number}`];
  if (d.pr) parts.push(`PR #${d.pr.number}`);
  parts.push(d.branch);
  if (d.attempts > 1)
    parts.push(`attempt ${d.attempt} of ${d.attempts}, re-run by ${d.actor}`);
  else parts.push(`by ${d.actor}`);
  return parts.join(' · ');
}

/** The run: its title, its result in words, the failure line, its jobs. Pool facts fold away. */
export function RunScreen() {
  const { t } = useSim();
  const { id } = useParams();
  const def = RUNS.find((r) => String(r.id) === id) ?? (RUNS[0] as (typeof RUNS)[number]);
  const run = runAt(def, t);
  const fail = run.jobs.find((j) => j.state === 'failed');
  const rerun = useAsk(
    'Re-run asked. GitHub queued attempt 5; it shows here in about a second.',
  );
  const cancel = useAsk(
    'Cancel asked. GitHub stops the run; the jobs show cancelled in about a second.',
  );
  const counts = (['passed', 'failed', 'running', 'waiting', 'skipped'] as const)
    .map((s) => [s, run.jobs.filter((j) => j.state === s).length] as const)
    .filter(([, n]) => n > 0)
    .map(([s, n]) => `${n} ${s}`)
    .join(', ');
  const open = run.state === 'running' || run.state === 'waiting';
  return (
    <Page>
      <Crumbs
        items={[{ to: NOW_PATH, label: 'Now' }, { label: `${def.repo} #${def.number}` }]}
      />
      <PageHeader title={def.title} lead={runMeta(run)} />
      <p className="p-result">
        <StateWord state={run.state} />{' '}
        {open ? `for ${dur(run.elapsed)}` : `after ${dur(run.elapsed)}`} · {counts}
      </p>
      {fail?.failedStep ? <FailureNote job={fail} step={fail.failedStep} /> : null}
      <Pane title="Jobs" count={run.jobs.length}>
        <ul className="p-jobs">
          {run.jobs.map((j) => (
            <JobRow key={j.def.id} job={j} />
          ))}
        </ul>
      </Pane>
      <Pane
        title="Where the jobs waited"
        fold={{
          summary: `Queued to running: ${run.jobs
            .filter((j) => j.state !== 'skipped')
            .map((j) => `${j.def.name} ${dur(j.waited)}`)
            .join(', ')}`,
        }}
      >
        <ul className="p-plain">
          {run.jobs
            .filter((j) => j.state !== 'skipped')
            .map((j) => (
              <li key={j.def.id}>
                {j.def.name}: queued {clock(j.def.queuedAt)}, a runner took it{' '}
                {j.state === 'waiting' ? '(not yet)' : clock(j.def.startAt)}
                {j.def.waitWhy
                  ? `. ${j.def.waitWhy}`
                  : `, on ${j.def.runner} (slot ${j.def.slot} of ${MACHINE.name})`}
                .
              </li>
            ))}
        </ul>
      </Pane>
      <Pane
        title="Artifacts"
        count={def.artifacts.length}
        fold={{
          summary: def.artifacts.length
            ? def.artifacts.map((a) => `${a.name} (${a.size})`).join(', ')
            : 'none',
        }}
      >
        <ul className="p-plain">
          {def.artifacts.map((a) => (
            <li key={a.name}>
              {a.name}, {a.size}. Download opens GitHub.
            </li>
          ))}
        </ul>
      </Pane>
      <Pane
        title="Run facts"
        fold={{
          summary: `${def.workflow} (${def.workflowFile}), commit ${def.sha}, ${def.event}`,
        }}
      >
        <ul className="p-plain">
          <li>
            Workflow: {def.workflow}, file {def.workflowFile}
          </li>
          <li>
            Commit {def.sha} on {def.branch}
          </li>
          <li>
            Event: {def.event}; started by {def.actor}
          </li>
          <li>GitHub run id {def.id}</li>
        </ul>
      </Pane>
      <ActionBar
        status={
          rerun.said ||
          cancel.said ||
          (open
            ? 'The run is still going.'
            : fail
              ? `${fail.def.name} failed.`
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
            Open on GitHub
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
              disabled={!fail}
              reason="Every job passed"
            >
              Re-run failed jobs
            </Button>
          )
        }
      />
    </Page>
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
      failed at step {step.n}, {step.name}. <code className="p-errline">{err}</code> Every
      test failed in about 1 ms on{' '}
      {job.def.runner.replace(/^gameroompc-(pool-\d+).*$/, '$1')}: probably the runner,
      not the code. Likely.
    </Message>
  );
}

function StepRow({ s }: { s: StepView }) {
  const open = s.state === 'running' || s.state === 'failed';
  const glyph = { pending: '·', running: '▶', passed: '✓', failed: '✕', skipped: '–' }[
    s.state
  ];
  return (
    <li className="p-step" data-state={s.state}>
      <div className="p-step__head">
        <span className="p-step__glyph" aria-hidden="true">
          {glyph}
        </span>
        <span className="p-step__n">{s.n}</span>
        <span className="p-step__name">{s.name}</span>
        <span className="p-step__secs">
          {s.state === 'pending' ? '' : s.state === 'skipped' ? 'skipped' : dur(s.secs)}
        </span>
      </div>
      {open && s.log.length ? (
        <pre className="p-log" aria-label={`Last lines of ${s.name}`}>
          {s.log.map((l, i) => (
            <span
              key={i}
              className="p-log__line"
              data-error={l.startsWith('Error') || undefined}
            >
              {l}
              {'\n'}
            </span>
          ))}
        </pre>
      ) : null}
    </li>
  );
}

/** Passed steps fold into one line; the running or failed step is open; the next three show, the rest count. */
function StepList({
  main,
  post,
}: {
  main: readonly StepView[];
  post: readonly StepView[];
}) {
  const focus = main.findIndex((s) => s.state === 'running' || s.state === 'failed');
  const all = [...main, ...post];
  if (focus < 0) {
    const passed = main.filter((s) => s.state === 'passed' || s.state === 'skipped');
    if (passed.length === main.length)
      return (
        <details className="ds-details">
          <summary>
            All {main.length} steps passed ({dur(main.reduce((a, s) => a + s.secs, 0))})
          </summary>
          <ol className="p-steps">
            {all.map((s) => (
              <StepRow key={s.n} s={s} />
            ))}
          </ol>
        </details>
      );
    return (
      <ol className="p-steps">
        {all.map((s) => (
          <StepRow key={s.n} s={s} />
        ))}
      </ol>
    );
  }
  const before = main.slice(0, focus);
  const after = main.slice(focus + 1);
  const next = after.slice(0, 3);
  const rest = after.length - next.length;
  return (
    <>
      {before.length ? (
        <details className="ds-details">
          <summary>
            {before.length} steps passed ({dur(before.reduce((a, s) => a + s.secs, 0))})
          </summary>
          <ol className="p-steps">
            {before.map((s) => (
              <StepRow key={s.n} s={s} />
            ))}
          </ol>
        </details>
      ) : null}
      <ol className="p-steps">
        {[main[focus] as StepView, ...next, ...post].map((s) => (
          <StepRow key={s.n} s={s} />
        ))}
      </ol>
      {rest > 0 ? (
        <p className="p-fold-line">
          {rest} more {rest === 1 ? 'step' : 'steps'} after these.
        </p>
      ) : null}
    </>
  );
}

/** The job: its steps live, the running or failed step open with its last lines, re-run or cancel. */
export function JobScreen() {
  const { t } = useSim();
  const { id } = useParams();
  const def = JOBS.find((j) => String(j.id) === id) ?? (JOBS[2] as (typeof JOBS)[number]);
  const job = jobAt(def, t);
  const run = job.run;
  const rerun = useAsk(
    'Re-run asked. GitHub queued this job again; it shows here in about a second.',
  );
  const cancel = useAsk(
    'Cancel asked. GitHub stops the run; this job shows cancelled in about a second.',
  );
  const main = job.steps.filter(
    (s) => !s.name.startsWith('Post ') && s.name !== 'Complete job',
  );
  const post = job.steps.filter(
    (s) => s.name.startsWith('Post ') || s.name === 'Complete job',
  );
  const postShown = post.some((s) => s.state === 'running' || s.state === 'failed');
  const open = job.state === 'running' || job.state === 'waiting';
  return (
    <Page>
      <Crumbs
        items={[
          { to: NOW_PATH, label: 'Now' },
          { to: runPath(run.id), label: `#${run.number} ${run.title}` },
          { label: def.name },
        ]}
      />
      <PageHeader
        title={def.name}
        lead={`Job in ${run.repo} #${run.number}${run.pr ? `, PR #${run.pr.number}` : ''}`}
      />
      <p className="p-result">
        <StateWord state={job.state} /> {job.failedStep ? '' : `${jobLine(job)} · `}
        {job.state === 'waiting'
          ? `waiting ${dur(job.waited)}`
          : open
            ? dur(job.elapsed)
            : `took ${dur(job.elapsed)}`}
      </p>
      {job.failedStep ? <FailureNote job={job} step={job.failedStep} self /> : null}
      <Pane title="Steps" count={job.steps.length}>
        <StepList main={main} post={postShown ? post : []} />
        {postShown ? null : (
          <p className="p-fold-line">
            {post.length} clean-up steps{' '}
            {post.every((s) => s.state === 'passed')
              ? 'passed'
              : post.some((s) => s.state === 'pending')
                ? 'follow'
                : ''}
            .
          </p>
        )}
      </Pane>
      <Pane
        title="Where it ran"
        fold={{
          summary: def.runner
            ? `${def.runner} on ${MACHINE.name}, waited ${dur(job.waited)}`
            : 'Not on the pool',
        }}
      >
        <ul className="p-plain">
          <li>
            Runner {def.runner}, a container on{' '}
            <Link className="ds-link" to={`/pool/machines/${MACHINE.id}`}>
              {MACHINE.name}
            </Link>
            , slot {def.slot} of {MACHINE.slots}
          </li>
          <li>
            Queued {clock(def.queuedAt)}, taken {clock(def.startAt)}: waited{' '}
            {dur(job.waited)}
          </li>
          <li>
            Before the job crsp cleaned the runner: removed 3 entries, dependencies kept
          </li>
          <li>Machine load when it started: memory 63% of 85%, CPU 15% of 60%</li>
        </ul>
      </Pane>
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
            Open the full log on GitHub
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

/** The machine as a CI user needs it: is it loaded, what runs on it, why a job waits for it. */
export function MachineScreen() {
  const { t } = useSim();
  const load = loadAt(t);
  const jobs = JOBS.map((d) => jobAt(d, t));
  const here = jobs.filter((j) => j.state === 'running');
  const waits = jobs.filter((j) => j.state === 'waiting');
  return (
    <Page>
      <Crumbs items={[{ to: NOW_PATH, label: 'Now' }, { label: MACHINE.name }]} />
      <PageHeader title={MACHINE.name} lead={`${MACHINE.host}. Taking jobs.`} />
      <div className="p-meters">
        <Meter
          label="Memory"
          value={load.memory}
          text={`Memory ${load.memory}% of the ${MACHINE.memoryBudget}% budget`}
          budget={MACHINE.memoryBudget}
        />
        <Meter
          label="CPU"
          value={load.cpu}
          text={`CPU ${load.cpu}% of the ${MACHINE.cpuBudget}% budget`}
          budget={MACHINE.cpuBudget}
        />
        <Meter
          label="Slots"
          value={load.busy}
          max={MACHINE.slots}
          text={`Slots ${load.busy} of ${MACHINE.slots} busy`}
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
          <p className="p-empty">Nothing runs here now.</p>
        )}
        <p className="p-fold-line">{MACHINE.slots - here.length} idle slots.</p>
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
      <Pane
        title="Runners"
        count={5}
        fold={{ summary: '5 container runners, pool-1 to pool-5, all healthy' }}
      >
        <ul className="p-plain">
          {['pool-1', 'pool-2', 'pool-3', 'pool-4', 'pool-5'].map((p) => (
            <li key={p}>gameroompc-{p}: container, cleaned before each job</li>
          ))}
        </ul>
      </Pane>
    </Page>
  );
}
