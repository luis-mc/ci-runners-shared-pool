// LOOK229 (D379): Remove on the one action bar (LOOK228) opens a wizard, at its own address so it survives a reload:
// /pool/runners/:machine/:runner/remove and /pool/machines/:id/remove. Both are the shared `Wizard`; the step, lock,
// Stop and busy state come from it, this page passes data only. Steps: Choose, Review, Removing, Done (or Failed and
// Retry). `?wizard=` opens a state for the review (first-run, ready-to-review, running, paused, stopped, failed,
// done, done-after-reload); `?pause=1` holds the demo clock for screenshots. The last work step uses the store helpers
// (`setRunnerPhase`, `flip`), so the runner ends `removed` and the machine ends `gone-<id>`. Demo data only.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BulletList,
  ChoiceField,
  Message,
  Page,
  PageHeader,
  Stack,
  Text,
  Wizard,
  type LiveEvent,
  type WizardProgressRow,
} from '@crsp/ui';
import { JOBS, MACHINES, dur, jobAt, runnerShort, type MachineDef } from './data';
import { backendKind, runnerOf } from './ia11';
import { MACHINES_PATH, RUNNERS_PATH } from './links';
import { runnerPath } from './places';
import { machinePath } from './pool';
import { runnerRows } from './pool11';
import { runnersOf } from './setup6';
import { useSim } from './sim';
import { flip, log, setRunnerPhase, useStore } from './store';
import { setupCrumbs, usePageCrumbs } from './crumbs207';
import { REMOVE_WORDS as W } from './words';

export const REMOVE_PHASES = [
  'first-run',
  'ready-to-review',
  'running',
  'paused',
  'stopped',
  'failed',
  'done',
  'done-after-reload',
] as const;
type Phase = (typeof REMOVE_PHASES)[number];

/** One step of the work. `waits` holds the wizard paused (a running job ends); `last` cannot stop. */
interface WorkStep {
  name: string;
  lines: readonly string[];
  command: string;
  secs: number;
  waits?: boolean;
  last?: boolean;
  error?: string;
}

interface Op {
  phase: Phase;
  /** The work step that runs, waits, stopped or failed; the step count when done. */
  at: number;
  stopping: boolean;
}

const STEPS = [W.stepChoose, W.stepReview, W.stepRemoving, W.stepDone] as const;
const held = () => new URLSearchParams(window.location.search).get('pause') === '1';
const T0 = Date.parse('2026-12-07T14:00:00Z');

const asPhase = (v: string | null): Phase | undefined =>
  REMOVE_PHASES.find((p) => p === v);

/** A finished removal is kept for the address, so a reload opens it done (done after reload). */
function doneKey(path: string) {
  return `crsp-proto-remove:${path}`;
}
function readDone(path: string): boolean {
  try {
    return window.sessionStorage.getItem(doneKey(path)) === 'done';
  } catch {
    return false;
  }
}
function writeDone(path: string) {
  try {
    window.sessionStorage.setItem(doneKey(path), 'done');
  } catch {
    /* the demo works without it */
  }
}

/** Where a wizard opened at a state stands. */
function stateAt(phase: Phase, work: readonly WorkStep[], failAt: number): Op {
  const waitAt = work.findIndex((s) => s.waits);
  switch (phase) {
    case 'running':
      return { phase, at: Math.min(1, work.length - 1), stopping: false };
    case 'paused':
      return waitAt >= 0
        ? { phase, at: waitAt, stopping: false }
        : { phase: 'running', at: 0, stopping: false };
    case 'stopped':
      return { phase, at: Math.min(1, work.length - 1), stopping: false };
    case 'failed':
      return { phase, at: failAt, stopping: false };
    case 'done':
    case 'done-after-reload':
      return { phase, at: work.length, stopping: false };
    default:
      return { phase, at: 0, stopping: false };
  }
}

/** The live log of the work so far, as the shared Wizard draws it (terminal plus weighted bar). */
function liveOf(op: Op, work: readonly WorkStep[], m: MachineDef): LiveEvent[] {
  if (op.phase === 'first-run' || op.phase === 'ready-to-review') return [];
  const machine = { name: m.name, role: 'agent' as const, os: m.os };
  const out: LiveEvent[] = [];
  let tick = 0;
  work.forEach((st, i) => {
    if (i > op.at) return;
    const finished = i < op.at;
    const lines =
      finished || op.phase === 'done' || op.phase === 'done-after-reload'
        ? st.lines
        : op.phase === 'failed'
          ? [...st.lines.slice(0, -1), st.error ?? '']
          : st.lines.slice(0, Math.max(1, st.lines.length - 1));
    lines.forEach((line, k) => {
      tick += 1;
      out.push({
        machine,
        // One block per step: the command heads its first line only.
        command: k === 0 ? st.command : undefined,
        stream:
          op.phase === 'failed' && !finished && k === lines.length - 1
            ? 'stderr'
            : 'stdout',
        line,
        ts: T0 + tick * 1500,
        phase: st.name,
        phaseIndex: i,
        phaseCount: work.length,
        phaseWeight: Math.max(1, st.secs),
        pct:
          finished || op.at >= work.length
            ? 100
            : Math.round(((k + 1) / st.lines.length) * 100),
        ...(op.phase === 'failed' && !finished ? { reason: st.error } : {}),
      });
    });
  });
  return out;
}

function progressOf(op: Op, work: readonly WorkStep[]): WizardProgressRow[] {
  return work.map((st, i) => {
    if (op.phase === 'first-run' || op.phase === 'ready-to-review' || i > op.at)
      return { name: st.name, status: 'later' };
    if (i < op.at || op.at >= work.length) return { name: st.name, status: 'done' };
    if (op.phase === 'failed')
      return { name: st.name, status: 'failed', detail: st.error };
    if (op.phase === 'running')
      return { name: st.name, status: 'active', detail: st.lines[0] };
    return { name: st.name, status: 'later', detail: st.lines[0] };
  });
}

interface RemoveProps {
  name: string;
  path: string;
  initial: Phase | undefined;
  /** The store says it is gone already. */
  removed: boolean;
  work: readonly WorkStep[];
  failAt: number;
  failedNote: string;
  choose: ReactNode;
  review: ReactNode;
  doneNote: string;
  startLabel: string;
  backTo: { label: string; path: string };
  cancelTo: string;
  /** The machine the log lines come from. */
  machine: MachineDef;
  /** What a paused wizard waits for: "the running job" or "the running jobs". */
  pausedWhat: string;
  /** Starts the last step (it ends in the store); the wizard is done when `removed` turns true. */
  onLast: () => void;
  onStart: () => void;
}

/** The one flow of both wizards: the page passes the work, the words and the two store calls. */
function RemoveWizard(p: RemoveProps) {
  const nav = useNavigate();
  const [op, setOp] = useState<Op>(() => {
    if (p.initial) return stateAt(p.initial, p.work, p.failAt);
    if (p.removed || readDone(p.path))
      return stateAt('done-after-reload', p.work, p.failAt);
    return stateAt('first-run', p.work, p.failAt);
  });
  const lastStarted = useRef(false);
  const step = p.work[op.at];
  // The page re-renders with the live clock; the timers read the latest work and calls without restarting.
  const latest = useRef(p);
  latest.current = p;
  const stepName = step?.name;

  // The demo work: each step takes its seconds; a step that waits pauses the wizard until the job ends by itself.
  useEffect(() => {
    const work = latest.current.work;
    const now = work[op.at];
    if ((op.phase !== 'running' && op.phase !== 'paused') || held() || !now)
      return undefined;
    if (now.last) {
      if (!lastStarted.current) {
        lastStarted.current = true;
        latest.current.onLast();
      }
      return undefined;
    }
    const ms = op.phase === 'paused' ? 4000 : Math.max(now.secs, 1) * 900;
    const id = window.setTimeout(() => {
      if (op.stopping) return setOp({ phase: 'stopped', at: op.at, stopping: false });
      const next = op.at + 1;
      setOp({
        phase: work[next]?.waits ? 'paused' : 'running',
        at: next,
        stopping: false,
      });
    }, ms);
    return () => window.clearTimeout(id);
  }, [op, stepName]);

  // The last step ends in the store; the wizard reads it like a page reads the server.
  useEffect(() => {
    if (op.phase === 'running' && p.work[op.at]?.last && p.removed) {
      writeDone(p.path);
      setOp({ phase: 'done', at: p.work.length, stopping: false });
    }
  }, [op.phase, op.at, p.work, p.removed, p.path]);

  const go = (phase: Phase, at = 0) => setOp({ phase, at, stopping: false });
  const current = op.phase === 'first-run' ? 0 : op.phase === 'ready-to-review' ? 1 : 2;
  const live = liveOf(op, p.work, p.machine);
  const canStop = op.phase === 'running' && !step?.last && !step?.waits;

  return (
    <Wizard
      name={p.name}
      steps={STEPS}
      current={current}
      phase={op.phase}
      firstStep={-1}
      review={op.phase === 'ready-to-review'}
      {...(op.phase === 'failed' ? { failedAt: 2 } : {})}
      guide={
        op.phase === 'first-run'
          ? W.chooseGuide
          : op.phase === 'ready-to-review'
            ? W.reviewGuide
            : op.phase === 'running' && step?.last
              ? W.noStop
              : undefined
      }
      stateNote={op.phase === 'done-after-reload' ? W.reloadNote : undefined}
      live={live}
      progressList={
        op.phase === 'first-run' || op.phase === 'ready-to-review'
          ? undefined
          : progressOf(op, p.work)
      }
      progress={{
        text: W.line(
          step?.name ?? W.stepDone,
          Math.min(op.at + 1, p.work.length),
          p.work.length,
        ),
        value: op.at,
        max: p.work.length,
      }}
      canStop={canStop}
      stopping={op.stopping}
      onStop={() => setOp({ ...op, stopping: true })}
      backLabel={op.phase === 'first-run' ? W.cancel : undefined}
      onBack={() => {
        if (op.phase === 'first-run') void nav(p.cancelTo);
        else go('first-run');
      }}
      onStep={(i) => (i === 0 ? go('first-run') : undefined)}
      primary={
        op.phase === 'first-run'
          ? { label: W.next, onPress: () => go('ready-to-review') }
          : {
              label: p.startLabel,
              busyLabel: W.busy,
              onPress: () => {
                p.onStart();
                go(p.work[0]?.waits ? 'paused' : 'running');
              },
            }
      }
      endPrimary={{
        label: op.phase === 'paused' ? W.stopNow : W.continue,
        onPress: () => {
          const next = op.phase === 'paused' ? op.at + 1 : op.at;
          setOp({
            phase: p.work[next]?.waits ? 'paused' : 'running',
            at: next,
            stopping: false,
          });
        },
      }}
      onTryAgain={() => setOp({ phase: 'running', at: op.at, stopping: false })}
      tryAgainLabel={W.retry}
      donePrimary={{ label: p.backTo.label, onPress: () => void nav(p.backTo.path) }}
      onStartAgain={() => go('first-run')}
    >
      {op.phase === 'first-run' ? p.choose : null}
      {op.phase === 'ready-to-review' ? p.review : null}
      {op.phase === 'paused' ? (
        <Message tone="note" dismissible={false}>
          {W.paused(p.pausedWhat)}
        </Message>
      ) : null}
      {op.phase === 'stopped' ? (
        <Message tone="note" dismissible={false}>
          {W.stopped}
        </Message>
      ) : null}
      {op.phase === 'failed' ? <Message tone="problem">{p.failedNote}</Message> : null}
      {op.phase === 'done' || op.phase === 'done-after-reload' ? (
        <Message tone="done" dismissible={false}>
          {p.doneNote}
        </Message>
      ) : null}
    </Wizard>
  );
}

const hash = (x: string) => [...x].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const gb = (n: number) => `${n.toFixed(1)} GB`;

// ---------------------------------------------------------------------------------------------------------------
// Remove runner

export function RemoveRunnerScreen() {
  const { t } = useSim();
  const s = useStore();
  const [q] = useSearchParams();
  const { machine = '', runner = '' } = useParams();
  const m = MACHINES.find((x) => x.id === machine);
  const r = m ? runnerOf(m, runner) : undefined;
  usePageCrumbs(
    m && r ? setupCrumbs('Runners', RUNNERS_PATH, `${runner} on ${m.name}`) : null,
  );
  const path = `${runnerPath(machine, runner)}/remove`;
  const row = m
    ? runnerRows(t).find((x) => x.m.id === m.id && x.short === runner)
    : undefined;
  // The job of the runner when the wizard opened: a running job does not vanish from the choice while you read.
  const [job] = useState(() =>
    row?.job ? { name: row.job.job.name, ran: dur(row.job.ran) } : undefined,
  );
  const [jobs, setJobs] = useState<'wait' | 'stop'>('wait');
  const kind = r ? backendKind(r) : 'docker';
  const work = useMemo<WorkStep[]>(() => {
    if (!m || !r) return [];
    const steps: WorkStep[] = [];
    if (job)
      steps.push(
        jobs === 'wait'
          ? {
              name: W.wWait(1),
              waits: true,
              secs: 0,
              command: `crsp runner drain ${r.name}`,
              lines: [
                `No new job goes to ${runner}.`,
                `Waiting for ${job.name} to end.`,
                `${job.name} ended.`,
              ],
            }
          : {
              name: W.wStop(1),
              secs: 2,
              command: `crsp job cancel --runner ${r.name}`,
              lines: [
                `Cancelling ${job.name} on GitHub.`,
                `${job.name} stopped: cancelled.`,
              ],
            },
      );
    steps.push(
      {
        name: W.wDeregister(runner),
        secs: 2,
        command: `crsp runner deregister ${r.name}`,
        lines: [
          `DELETE /actions/runners/${100000 + (hash(r.name) % 90000)}`,
          `${runner} is off GitHub.`,
        ],
        error: W.failedRunner,
      },
      {
        name: W.wContainer[kind],
        secs: 2,
        command: `crsp runner rm ${r.name}`,
        lines:
          kind === 'tart'
            ? [`Stopping the VM clone of ${runner}.`, 'VM clone deleted.']
            : kind === 'docker'
              ? [`Stopping container crsp-${runner}.`, 'Container removed.']
              : [
                  `Stopping service crsp-runner-${runner}.`,
                  'Service and work folder removed.',
                ],
      },
      {
        name: W.wSlot,
        secs: 1,
        last: true,
        command: `crsp pool slots ${m.id}`,
        lines: [
          `Freeing the slot on ${m.name}.`,
          `Slot free: ${m.name} has ${Math.max(0, m.runners.length - 1)} runners.`,
        ],
      },
    );
    return steps;
    // r follows m and the runner name.
  }, [m, r?.name, runner, job, jobs, kind]);
  if (!m || !r)
    return (
      <Page>
        <PageHeader title="Runner not found" lead="This runner is not on the pool." />
        <Message tone="note">
          Open <Link to={RUNNERS_PATH}>Runners</Link> to see every runner.
        </Message>
      </Page>
    );
  const phase =
    s.added.find((x) => x.name === r.name)?.phase ?? s.runners[r.name] ?? 'online';
  const left = Math.max(
    0,
    runnersOf(m, s).filter((x) => x.phase !== 'removed').length - 1,
  );
  const initial = asPhase(q.get('wizard'));
  return (
    <Page>
      <PageHeader title={W.runnerTitle(runner)} lead={W.runnerLead(m.name)} />
      <RemoveWizard
        key={`${q.get('wizard') ?? ''}${path}`}
        name={W.runnerTitle(runner)}
        path={path}
        initial={initial}
        removed={phase === 'removed'}
        work={work}
        failAt={job ? 1 : 0}
        failedNote={W.failedRunner}
        doneNote={W.doneRunner(runner, m.name)}
        startLabel={W.startRunner(runner)}
        backTo={{ label: W.backRunners, path: RUNNERS_PATH }}
        cancelTo={runnerPath(m.id, runner)}
        onStart={() =>
          log({
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc started removing ${runner} from ${m.name}.`,
            code: `runner.remove machine=${m.id} runner=${runner} jobs=${job ? jobs : 'none'} actor=luis-mc`,
          })
        }
        machine={m}
        pausedWhat={W.pausedJob}
        onLast={() => setRunnerPhase(r.name, 'removing')}
        choose={
          job ? (
            <Stack>
              <Text>{W.jobNow(job.name, runner, job.ran)}</Text>
              <ChoiceField
                label={W.jobChoice(1)}
                value={jobs}
                onChange={(v) => setJobs(v === 'stop' ? 'stop' : 'wait')}
                choices={[
                  { value: 'wait', label: W.jobWait(1), detail: W.jobWaitDetail },
                  { value: 'stop', label: W.jobStop, detail: W.jobStopDetail },
                ]}
              />
            </Stack>
          ) : (
            <Text>{W.noJob(runner)}</Text>
          )
        }
        review={
          <BulletList
            label={W.stepReview}
            items={[
              ...(job
                ? [jobs === 'wait' ? W.rWaitJob(job.name) : W.rStopJob(job.name)]
                : []),
              W.rDeregister(runner),
              W.rContainer[kind],
              W.rSlot(m.name, left),
              W.rBack,
            ]}
          />
        }
      />
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Remove machine

export function RemoveMachineScreen() {
  const { t } = useSim();
  const s = useStore();
  const [q] = useSearchParams();
  const { id = '' } = useParams();
  const m = MACHINES.find((x) => x.id === id);
  usePageCrumbs(m ? setupCrumbs('Machines', MACHINES_PATH, m.name) : null);
  const path = `${machinePath(id)}/remove`;
  const [running] = useState(() =>
    m
      ? JOBS.filter((d) => d.machine === m.id)
          .map((d) => jobAt(d, t))
          .filter((j) => j.state === 'running')
          .map((j) => j.def.name)
      : [],
  );
  const [jobs, setJobs] = useState<'wait' | 'stop'>('wait');
  const offline = m ? !rowsOnline(m, t) : false;
  const [crsp, setCrsp] = useState<'uninstall' | 'forget'>(
    offline ? 'forget' : 'uninstall',
  );
  const [disk, setDisk] = useState<'keep' | 'delete'>('keep');
  const h = m ? hash(m.id) : 0;
  const sizes = {
    images: 6 + (h % 7) + 0.4,
    tools: 2 + (h % 4) + 0.1,
    work: 1 + (h % 3) + 0.5,
  };
  const total = gb(sizes.images + sizes.tools + sizes.work);
  const runners = m ? runnersOf(m, s).filter((x) => x.phase !== 'removed') : [];
  const shorts = runners.map((x) => runnerShort(x.name, id));
  const work = useMemo<WorkStep[]>(() => {
    if (!m) return [];
    const steps: WorkStep[] = [];
    const n = running.length;
    if (n)
      steps.push(
        jobs === 'wait'
          ? {
              name: W.wWait(n),
              waits: true,
              secs: 0,
              command: `crsp machine drain ${m.id}`,
              lines: [
                `No new job goes to ${m.name}.`,
                `Waiting for ${n} running ${n === 1 ? 'job' : 'jobs'} to end.`,
                'No job runs on the machine now.',
              ],
            }
          : {
              name: W.wStop(n),
              secs: 2,
              command: `crsp job cancel --machine ${m.id}`,
              lines: [
                ...running.map((j) => `Cancelling ${j} on GitHub.`),
                `${n} ${n === 1 ? 'job' : 'jobs'} stopped: cancelled.`,
              ],
            },
      );
    shorts.forEach((short, i) =>
      steps.push({
        name: W.wDeregister(short),
        secs: 1,
        command: `crsp runner deregister ${runners[i]?.name ?? short}`,
        lines: [
          `DELETE /actions/runners/${100000 + (hash(short) % 90000)}`,
          `${short} is off GitHub and removed.`,
        ],
      }),
    );
    steps.push(
      crsp === 'uninstall'
        ? {
            name: W.wUninstall,
            secs: 3,
            command: `crsp machine uninstall ${m.id}`,
            lines: [
              'Stopping the crsp service.',
              'Removing the crsp folders and settings.',
              `crsp is uninstalled from ${m.name}.`,
            ],
            error: W.failedMachine(m.name),
          }
        : {
            name: W.wForget,
            secs: 1,
            command: `crsp machine stop ${m.id}`,
            lines: ['Stopping the crsp service.', 'crsp stays installed, stopped.'],
            error: W.failedMachine(m.name),
          },
    );
    if (disk === 'delete')
      steps.push({
        name: W.wDisk,
        secs: 2,
        command: `crsp machine prune ${m.id} --images --caches`,
        lines: [
          `Runner images: ${gb(sizes.images)} deleted.`,
          `Tool cache: ${gb(sizes.tools)} deleted.`,
          `Work folders: ${gb(sizes.work)} deleted. ${total} free.`,
        ],
      });
    steps.push({
      name: W.wPool,
      secs: 2,
      last: true,
      command: `crsp machine forget ${m.id}`,
      lines: [`${m.name} leaves the pool list.`, `${m.slots} slots off the pool.`],
    });
    return steps;
    // shorts and runners follow `m` and the store; the list is the one the wizard opened with.
  }, [m, running, jobs, crsp, disk]);
  if (!m)
    return (
      <Page>
        <PageHeader title="Machine not found" lead="This machine is not on the pool." />
        <Message tone="note">
          Open <Link to={MACHINES_PATH}>Machines</Link> to see every machine.
        </Message>
      </Page>
    );
  const poolSlots = MACHINES.filter((x) => !s.flags[`gone-${x.id}`]).reduce(
    (n, x) => n + x.slots,
    0,
  );
  const failAt = work.findIndex((x) => x.name === W.wUninstall || x.name === W.wForget);
  const initial = asPhase(q.get('wizard'));
  return (
    <Page>
      <PageHeader title={W.machineTitle(m.name)} lead={W.machineLead} />
      <RemoveWizard
        key={`${q.get('wizard') ?? ''}${path}`}
        name={W.machineTitle(m.name)}
        path={path}
        initial={initial}
        removed={Boolean(s.flags[`gone-${m.id}`])}
        work={work}
        failAt={failAt}
        failedNote={W.failedMachine(m.name)}
        doneNote={W.doneMachine(m.name, shorts.length || m.runners.length)}
        startLabel={W.startMachine(m.name)}
        backTo={{ label: W.backMachines, path: MACHINES_PATH }}
        cancelTo={machinePath(m.id)}
        onStart={() =>
          log({
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc started removing ${m.name} from the pool.`,
            code: `machine.remove.start machine=${m.id} jobs=${running.length ? jobs : 'none'} crsp=${crsp} disk=${disk} actor=luis-mc`,
          })
        }
        machine={m}
        pausedWhat={running.length > 1 ? W.pausedJobs : W.pausedJob}
        onLast={() =>
          flip(`gone-${m.id}`, true, 1600, {
            kind: 'person',
            who: 'luis-mc',
            text: `luis-mc removed ${m.name} from the pool.`,
            code: `machine.remove machine=${m.id} crsp=${crsp} disk=${disk} actor=luis-mc`,
          })
        }
        choose={
          <Stack>
            {running.length ? (
              <>
                <Text>{W.jobsNow(running.length, m.name)}</Text>
                <BulletList label={W.jobChoice(running.length)} items={running} />
                <ChoiceField
                  label={W.jobChoice(running.length)}
                  value={jobs}
                  onChange={(v) => setJobs(v === 'stop' ? 'stop' : 'wait')}
                  choices={[
                    {
                      value: 'wait',
                      label: W.jobWait(running.length),
                      detail: W.jobWaitDetail,
                    },
                    { value: 'stop', label: W.jobStop, detail: W.jobStopDetail },
                  ]}
                />
              </>
            ) : (
              <Text>{W.noJob(m.name)}</Text>
            )}
            <ChoiceField
              label={W.crspChoice(m.name)}
              value={crsp}
              onChange={(v) => setCrsp(v === 'forget' ? 'forget' : 'uninstall')}
              choices={[
                {
                  value: 'uninstall',
                  label: W.uninstall,
                  detail: W.uninstallDetail,
                  disabledReason: offline ? W.offline(m.name) : undefined,
                },
                { value: 'forget', label: W.forget, detail: W.forgetDetail },
              ]}
            />
            <ChoiceField
              label={W.diskChoice}
              value={disk}
              onChange={(v) => setDisk(v === 'delete' ? 'delete' : 'keep')}
              choices={[
                { value: 'keep', label: W.keep, detail: W.keepDetail(total) },
                {
                  value: 'delete',
                  label: W.remove(total),
                  detail: W.removeDetail(
                    gb(sizes.images),
                    gb(sizes.tools),
                    gb(sizes.work),
                  ),
                  disabledReason: offline ? W.offline(m.name) : undefined,
                },
              ]}
            />
          </Stack>
        }
        review={
          <BulletList
            label={W.stepReview}
            items={[
              ...(running.length
                ? [jobs === 'wait' ? W.mWaitJobs : W.mStopJobs(running.length)]
                : []),
              W.mDeregister(shorts.length, shorts.join(', ')),
              W.mSlots(m.slots, Math.max(0, poolSlots - m.slots)),
              crsp === 'uninstall' ? W.mUninstall(m.name) : W.mForget(m.name),
              disk === 'keep' ? W.mKeep(total) : W.mDelete(total),
              W.mStays,
            ]}
          />
        }
      />
    </Page>
  );
}

/** A machine whose runners all report offline cannot run an uninstall. */
function rowsOnline(m: MachineDef, t: number): boolean {
  return runnerRows(t).some((x) => x.m.id === m.id && x.state !== 'offline');
}
