// CRSP550: the Bulletin arrangement of a run (D162: ported from the approved review prototype, not redesigned). The
// title "Run" with its one line, then "Where the jobs are" for this run alone in a green double-line box: the six steps
// as columns and a card for each job (Tree and Table are the same jobs). The prototype shows the board only; the
// console's own head, facts, graph, savings, timeline and jobs table stay one fold away under it, a deliberate
// difference the owner decides.
import { useId, useMemo, useState } from 'react';
import { LinkButton } from '../../../components/Button';
import { Tabs } from '../../../components/Controls';
import { PageHeader } from '../../../components/layout';
import { useNavigate } from 'react-router-dom';
import { Disclosure } from '../../../components/Rows';
import { StepBoard, type StepBoardWords } from '../../../components/StepBoard';
import {
  STEP_VIEWS,
  type StepId,
  type StepJob,
  type StepTone,
  type StepView,
} from '../../../components/StepBoard.model';
import type { RunScreenData, RunScreenJob, RunTemplateProps } from '../../registry';
import { OVERVIEW_WORDS } from './words';

const B = OVERVIEW_WORDS.board;

/** The Pool section's own tabs (the console draws them in `PoolSection`; a run opens outside it, so the template shows
 * the same row in the frame's section line, Jobs marked, as the prototype's Run screen does). */
const POOL_TABS = [
  { id: 'overview', label: 'Overview', to: '/pool' },
  { id: 'live', label: 'Live', to: '/pool/live' },
  { id: 'queue', label: 'Queue Analysis', to: '/pool/queue' },
  { id: 'jobs', label: 'Jobs', to: '/pool/jobs' },
  { id: 'machines', label: 'Machines', to: '/pool/machines' },
] as const;

export const RUN_WORDS = {
  title: 'Run',
  lead: 'Every job of one run, each in its step. Nothing to configure here.',
  finished: (done: number, total: number) =>
    `${done} of ${total} ${total === 1 ? 'job' : 'jobs'} finished`,
  running: (n: number) => `${n} running`,
  waiting: (n: number) => `${n} waiting`,
  open: 'Open',
  joined: 'joined the queue',
  /** The fold under the board that holds the console's own run sections. */
  details: 'The run: facts, job graph, savings, timeline and jobs',
} as const;

export const STEP_WORDS: StepBoardWords = {
  title: B.title,
  views: B.view,
  view: B.views,
  steps: B.step,
  empty: 'Nothing here',
  more: B.more,
  columns: { job: B.columns.job, step: B.columns.step, update: 'Update' },
  pane: { close: 'Close' },
};

const WAITING_ON_LABELS = new Set(['no_runner_with_labels', 'machine_drained']);

function stepOf(j: RunScreenJob): StepId {
  if (j.state === 'done') return 'finished';
  // A job that runs with no time yet has not started: its update says `running on <machine>` (no duration).
  if (j.state === 'running')
    return /^running( on |$)/.test(j.update) ? 'starting' : 'running';
  return j.waitReason && WAITING_ON_LABELS.has(j.waitReason) ? 'finding' : 'room';
}

function toneOf(j: RunScreenJob): StepTone {
  if (j.state === 'running') return 'info';
  if (j.state === 'done')
    return j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem';
  return j.waitReason === 'no_runner_with_labels' ? 'problem' : 'warn';
}

/** The jobs of a run as the step board reads them. */
export function runStepJobs(jobs: readonly RunScreenJob[]): StepJob[] {
  return jobs.map((j) => ({
    id: String(j.id),
    name: j.name,
    step: stepOf(j),
    tone: toneOf(j),
    update: j.update || RUN_WORDS.joined,
  }));
}

/** "Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting". */
export function runStatus(data: RunScreenData): string {
  const done = data.jobs.filter((j) => j.state === 'done').length;
  const running = data.jobs.filter((j) => j.state === 'running').length;
  const waiting = data.jobs.length - done - running;
  const parts = [
    RUN_WORDS.finished(done, data.jobs.length),
    ...(running > 0 ? [RUN_WORDS.running(running)] : []),
    ...(waiting > 0 ? [RUN_WORDS.waiting(waiting)] : []),
  ];
  return `Run ${data.id} on ${data.repository}: ${data.jobs.length === 0 ? 'no jobs' : parts.join(', ')}`;
}

export function BulletinRun({ data, slots }: RunTemplateProps) {
  const id = useId();
  const navigate = useNavigate();
  // Pause holds the picture while the data keeps coming.
  const [held, setHeld] = useState<RunScreenData | null>(null);
  const shown = held ?? data;
  const jobs = useMemo(() => (shown ? runStepJobs(shown.jobs) : []), [shown]);
  const [view, setView] = useState<StepView>('board');
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div className="bov">
      <Tabs
        label="Pool sections"
        section
        tabs={POOL_TABS}
        current="jobs"
        onChange={(t) => void navigate(POOL_TABS.find((x) => x.id === t)?.to ?? '/pool')}
      />
      <PageHeader title={RUN_WORDS.title} lead={RUN_WORDS.lead} />
      {data ? (
        <section
          className="bov-box bov-part bov-runboard"
          data-tone="green"
          aria-labelledby={`${id}-h`}
        >
          <div className="bov-board">
            <div className="bov-board__bar">
              <h2 id={`${id}-h`} className="bov-board__title">
                {B.title}
              </h2>
              <div className="bov-board__ctl">
                <div role="group" aria-label={B.view} className="bov-seg">
                  {STEP_VIEWS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      className="bov-btn"
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                    >
                      {B.views[v]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="bov-btn"
                  aria-pressed={held !== null}
                  onClick={() => setHeld(held ? null : data)}
                >
                  <span aria-hidden="true">{held ? '▶' : '❚❚'}</span>{' '}
                  {held ? B.resume : B.pause}
                </button>
                {held ? (
                  <span className="bov-paused" role="status">
                    {B.paused}
                  </span>
                ) : (
                  <span className="bov-dim">
                    <span className="bov-pulse" aria-hidden="true">
                      ●
                    </span>{' '}
                    {B.live}
                  </span>
                )}
              </div>
            </div>
            <p className="bov-board__status" role="status">
              {runStatus(shown ?? data)}
            </p>
            <StepBoard
              jobs={jobs}
              words={STEP_WORDS}
              bare
              view={view}
              selected={sel}
              onSelect={setSel}
              id={`${id}-steps`}
              action={(job) => (
                <LinkButton to={`/pool/jobs/${job.id}`} kind="primary">
                  {RUN_WORDS.open} ›
                </LinkButton>
              )}
            />
          </div>
        </section>
      ) : null}
      <Disclosure summary={RUN_WORDS.details}>
        {slots.head}
        {slots.details}
      </Disclosure>
    </div>
  );
}
