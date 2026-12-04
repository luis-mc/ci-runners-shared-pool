// The Terminal arrangement of a run (LOOK94, from the approved prototype's `current` run screen): the Pool tabs, the
// title "Run" with its one line, then "Where the jobs are" for this run alone and its summary line. The prototype shows
// the board only; the console's own head, facts, graph, savings, timeline and jobs table stay one fold below it
// (DELIBERATE: the shipped console shows them, nothing is dropped). Only Terminal opts in; every other layout keeps
// its own run page.
import { useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LinkButton } from '../../../components/Button';
import { Segmented, Tabs } from '../../../components/Controls';
import { PageHeader } from '../../../components/layout';
import { Disclosure } from '../../../components/Rows';
import {
  STEP_BOARD_WORDS,
  StepBoard,
  type StepBoardWords,
} from '../../../components/StepBoard';
import {
  STEP_VIEWS,
  type StepId,
  type StepJob,
  type StepTone,
  type StepView,
} from '../../../components/StepBoard.model';
import type { RunScreenData, RunScreenJob, RunTemplateProps } from '../../registry';

/** The Pool section's own tabs: a run opens outside the Pool page, so the template shows the same row, Jobs marked. */
const POOL_TABS = [
  { id: 'overview', label: 'Overview', to: '/pool' },
  { id: 'live', label: 'Live', to: '/pool/live' },
  { id: 'queue', label: 'Queue Analysis', to: '/pool/queue' },
  { id: 'jobs', label: 'Jobs', to: '/pool/jobs' },
  { id: 'machines', label: 'Machines', to: '/pool/machines' },
] as const;

export const CURRENT_RUN_WORDS = {
  title: 'Run',
  lead: 'Every job of one run, each in its step. Nothing to configure here.',
  board: 'Where the jobs are',
  finding: 'Finding a runner',
  room: 'Waiting for room',
  open: 'Open',
  joined: 'joined the queue',
  details: 'The run: facts, job graph, savings, timeline and jobs',
  finished: (done: number, total: number) =>
    `${done} of ${total} ${total === 1 ? 'job' : 'jobs'} finished`,
} as const;

const WORDS: StepBoardWords = {
  ...STEP_BOARD_WORDS,
  title: CURRENT_RUN_WORDS.board,
  steps: {
    ...STEP_BOARD_WORDS.steps,
    finding: CURRENT_RUN_WORDS.finding,
    room: CURRENT_RUN_WORDS.room,
  },
};

function stepOf(j: RunScreenJob): StepId {
  if (j.state === 'done') return 'finished';
  // a running job whose update has no time has not started yet
  if (j.state === 'running')
    return /^running( on |$)/.test(j.update) ? 'starting' : 'running';
  if (j.waitReason === 'no_runner_with_labels') return 'finding';
  return 'room';
}

function toneOf(j: RunScreenJob): StepTone {
  if (j.state === 'running') return 'info';
  if (j.state === 'done')
    return j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem';
  return 'warn';
}

/** The jobs of a run as the step board reads them. */
export function currentRunJobs(jobs: readonly RunScreenJob[]): StepJob[] {
  return jobs.map((j) => ({
    id: String(j.id),
    name: j.name,
    step: stepOf(j),
    tone: toneOf(j),
    update: j.update || CURRENT_RUN_WORDS.joined,
  }));
}

/** "Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting". */
export function currentRunLine(data: RunScreenData): string {
  const done = data.jobs.filter((j) => j.state === 'done').length;
  const running = data.jobs.filter((j) => j.state === 'running').length;
  const waiting = data.jobs.length - done - running;
  const parts = [
    CURRENT_RUN_WORDS.finished(done, data.jobs.length),
    ...(running > 0 ? [`${running} running`] : []),
    ...(waiting > 0 ? [`${waiting} waiting`] : []),
  ];
  return `Run ${data.id} on ${data.repository}: ${data.jobs.length === 0 ? 'no jobs' : parts.join(', ')}`;
}

export default function CurrentRun({ data, slots }: RunTemplateProps) {
  const id = useId();
  const navigate = useNavigate();
  const [view, setView] = useState<StepView>('board');
  const jobs = useMemo(() => (data ? currentRunJobs(data.jobs) : []), [data]);
  return (
    <div className="cur-run" data-screen="run">
      <PageHeader title={CURRENT_RUN_WORDS.title} lead={CURRENT_RUN_WORDS.lead} />
      <Tabs
        label="Pool sections"
        section
        tabs={POOL_TABS}
        current="jobs"
        onChange={(t) => void navigate(POOL_TABS.find((x) => x.id === t)?.to ?? '/pool')}
      />
      {data ? (
        <>
          <div className="cur-run__head">
            <h2 id={`${id}-title`} className="cur-run__title">
              {CURRENT_RUN_WORDS.board}
            </h2>
            <Segmented<StepView>
              label={WORDS.views}
              options={STEP_VIEWS.map((v) => ({ value: v, label: WORDS.view[v] }))}
              value={view}
              onChange={(v) => setView(v || 'board')}
              allLabel={null}
            />
          </div>
          <p className="cur-run__line" role="status">
            {currentRunLine(data)}
          </p>
          <StepBoard
            jobs={jobs}
            words={WORDS}
            bare
            view={view}
            id={`${id}-steps`}
            action={(job) => (
              <LinkButton to={`/pool/jobs/${job.id}`} kind="primary">
                {CURRENT_RUN_WORDS.open}
              </LinkButton>
            )}
          />
        </>
      ) : null}
      <Disclosure summary={CURRENT_RUN_WORDS.details}>
        {slots.head}
        {slots.details}
      </Disclosure>
    </div>
  );
}
