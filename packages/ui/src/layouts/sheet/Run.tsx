// The Sheet arrangement of a run (LOOK106, D162: ported from the approved review prototype, not redesigned). The
// place row ("Jobs > Run"), the title with its one line, a blank row, then "Where the jobs are" for this run alone
// (the six steps as columns, a card for each job; Tree and Table are the same jobs). The prototype shows the board
// only; the console's own head, facts, graph, savings, timeline and jobs table stay one fold below it (DELIBERATE:
// the console keeps what it shows). Every block is one row of the sheet. The board, its view switch, the live mark
// and the Pause control are the shared parts; the page passes data only.
import { useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LinkButton } from '../../components/Button';
import { Segmented, Tabs } from '../../components/Controls';
import { PageHeader } from '../../components/layout';
import { LiveMark, useLiveOptional } from '../../components/Live';
import { Disclosure } from '../../components/Rows';
import {
  STEP_BOARD_WORDS,
  StepBoard,
  type StepBoardWords,
} from '../../components/StepBoard';
import {
  STEP_VIEWS,
  type StepId,
  type StepJob,
  type StepTone,
  type StepView,
} from '../../components/StepBoard.model';
import type { RunScreenData, RunScreenJob, RunTemplateProps } from '../registry';

/** The Pool area's own tabs: a run opens outside the Pool section, so the template shows the same row, Jobs marked. */
const POOL_TABS = [
  { id: 'overview', label: 'Overview', to: '/pool' },
  { id: 'live', label: 'Live', to: '/pool/live' },
  { id: 'queue', label: 'Queue Analysis', to: '/pool/queue' },
  { id: 'jobs', label: 'Jobs', to: '/pool/jobs' },
  { id: 'machines', label: 'Machines', to: '/pool/machines' },
] as const;

export const SHEET_RUN_WORDS = {
  title: 'Run',
  lead: 'Every job of one run, each in its step. Nothing to configure here.',
  board: 'Where the jobs are',
  view: 'View',
  views: { board: 'Board', tree: 'Tree', table: 'Table' } as const,
  steps: {
    queued: 'Queued',
    finding: 'Finding a runner',
    room: 'Waiting for room',
    starting: 'Starting',
    running: 'Running',
    finished: 'Finished',
  },
  finished: (done: number, total: number) =>
    `${done} of ${total} ${total === 1 ? 'job' : 'jobs'} finished`,
  running: (n: number) => `${n} running`,
  waiting: (n: number) => `${n} waiting`,
  open: 'Open',
  joined: 'joined the queue',
  details: 'The run: facts, job graph, savings, timeline and jobs',
} as const;

const W = SHEET_RUN_WORDS;

const STEP_WORDS: StepBoardWords = {
  ...STEP_BOARD_WORDS,
  title: W.board,
  steps: W.steps,
};

function stepOf(j: RunScreenJob): StepId {
  if (j.state === 'done') return 'finished';
  // A job that runs with no time yet has not started: its update says `running on <machine>` (no duration).
  if (j.state === 'running')
    return /^running( on |$)/.test(j.update) ? 'starting' : 'running';
  return j.waitReason === 'no_runner_with_labels' || j.waitReason === 'machine_drained'
    ? 'finding'
    : 'room';
}

function toneOf(j: RunScreenJob): StepTone {
  if (j.state === 'running') return 'info';
  if (j.state === 'done')
    return j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem';
  return j.waitReason === 'no_runner_with_labels' ? 'problem' : 'warn';
}

/** The jobs of a run as the step board reads them. */
export function sheetRunJobs(jobs: readonly RunScreenJob[]): StepJob[] {
  return jobs.map((j) => ({
    id: String(j.id),
    name: j.name,
    step: stepOf(j),
    tone: toneOf(j),
    update: j.update || W.joined,
  }));
}

/** "Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting". */
export function sheetRunStatus(data: RunScreenData): string {
  const done = data.jobs.filter((j) => j.state === 'done').length;
  const running = data.jobs.filter((j) => j.state === 'running').length;
  const waiting = data.jobs.length - done - running;
  const parts = [
    W.finished(done, data.jobs.length),
    ...(running > 0 ? [W.running(running)] : []),
    ...(waiting > 0 ? [W.waiting(waiting)] : []),
  ];
  return `Run ${data.id} on ${data.repository}: ${data.jobs.length === 0 ? 'no jobs' : parts.join(', ')}`;
}

export function SheetRun({ data, slots }: RunTemplateProps) {
  const id = useId();
  const navigate = useNavigate();
  const jobs = useMemo(() => (data ? sheetRunJobs(data.jobs) : []), [data]);
  const [view, setView] = useState<StepView>('board');
  const [sel, setSel] = useState<string | null>(null);
  const live = useLiveOptional();
  return (
    <>
      <Tabs
        label="Pool sections"
        section
        tabs={POOL_TABS}
        current="jobs"
        onChange={(t) => void navigate(POOL_TABS.find((x) => x.id === t)?.to ?? '/pool')}
      />
      <PageHeader title={W.title} lead={W.lead} />
      <div className="sh-blank" aria-hidden="true" />
      {data ? (
        <section className="sh-runboard" aria-labelledby={`${id}-h`}>
          <header className="sh-runboard__bar">
            <h2 id={`${id}-h`} className="sh-runboard__title">
              {W.board}
            </h2>
            <span className="sh-runboard__tools">
              <Segmented<StepView>
                label={W.view}
                options={STEP_VIEWS.map((v) => ({ value: v, label: W.views[v] }))}
                value={view}
                allLabel={null}
                onChange={(v) => {
                  if (v !== '') setView(v);
                }}
              />
              {live ? <LiveMark /> : null}
            </span>
          </header>
          <p className="sh-runboard__status" role="status">
            {sheetRunStatus(data)}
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
                {W.open} ›
              </LinkButton>
            )}
          />
        </section>
      ) : null}
      <Disclosure summary={W.details}>
        {slots.head}
        {slots.details}
      </Disclosure>
    </>
  );
}
