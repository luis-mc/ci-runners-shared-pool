// The Prompt arrangement of a run (LOOK102, D162: ported from the approved review prototype, not redesigned): the
// run as the shared Step board of its jobs, in one block of command output, as the prototype draws it. The prototype
// shows the board only; the console's own head, facts, graph, savings, timeline and jobs table stay one fold away under
// it, a deliberate difference the owner decides. The board is the shared part and keeps its own title and view switch.
import { useId, useMemo, useState } from 'react';
import { LinkButton } from '../../../components/Button';
import { Segmented } from '../../../components/Controls';
import { PageHeader } from '../../../components/layout';
import { LiveMark, useLiveOptional } from '../../../components/Live';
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
import type { RunScreenJob, RunTemplateProps } from '../../registry';

const WORDS: StepBoardWords = {
  ...STEP_BOARD_WORDS,
  title: 'Where the jobs are',
  steps: {
    ...STEP_BOARD_WORDS.steps,
    finding: 'Finding a runner',
    room: 'Waiting for room',
  },
};

const WAITING_ON_LABELS = new Set(['no_runner_with_labels', 'machine_drained']);

function stepOf(j: RunScreenJob): StepId {
  if (j.state === 'done') return 'finished';
  // a running job with no time yet has not started: its update says `running on <machine>`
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
export function promptStepJobs(jobs: readonly RunScreenJob[]): StepJob[] {
  return jobs.map((j) => ({
    id: String(j.id),
    name: j.name,
    step: stepOf(j),
    tone: toneOf(j),
    update: j.update || 'joined the queue',
  }));
}

/** "Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting". */
function statusOf(id: number, repository: string, jobs: readonly RunScreenJob[]): string {
  const done = jobs.filter((j) => j.state === 'done').length;
  const running = jobs.filter((j) => j.state === 'running').length;
  const waiting = jobs.length - done - running;
  const parts = [
    `${done} of ${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'} finished`,
    ...(running > 0 ? [`${running} running`] : []),
    ...(waiting > 0 ? [`${waiting} waiting`] : []),
  ];
  return `Run ${id} on ${repository}: ${jobs.length === 0 ? 'no jobs' : parts.join(', ')}`;
}

export function PromptRun({ data, slots }: RunTemplateProps) {
  const id = useId();
  const jobs = useMemo(() => (data ? promptStepJobs(data.jobs) : []), [data]);
  const [view, setView] = useState<StepView>('board');
  const [sel, setSel] = useState<string | null>(null);
  const live = useLiveOptional();
  return (
    <>
      <PageHeader
        title="Run"
        lead="Every job of one run, each in its step. Nothing to configure here."
      />
      {data ? (
        <section className="prompt-board" aria-labelledby={`${id}-h`}>
          <header className="prompt-board__bar">
            <h2 id={`${id}-h`} className="prompt-board__title">
              {WORDS.title}
            </h2>
            <span className="prompt-board__tools">
              <Segmented<StepView>
                label={WORDS.views}
                options={STEP_VIEWS.map((v) => ({ value: v, label: WORDS.view[v] }))}
                value={view}
                allLabel={null}
                onChange={(v) => {
                  if (v !== '') setView(v);
                }}
              />
              {live ? <LiveMark /> : null}
            </span>
          </header>
          <p className="prompt-board__status" role="status">
            {statusOf(data.id, data.repository, data.jobs)}
          </p>
          <StepBoard
            jobs={jobs}
            words={WORDS}
            bare
            view={view}
            selected={sel}
            onSelect={setSel}
            id={`${id}-steps`}
            action={(job) => (
              <LinkButton to={`/pool/jobs/${job.id}`} kind="primary">
                Open ›
              </LinkButton>
            )}
          />
        </section>
      ) : null}
      <Disclosure summary="The run: facts, job graph, savings, timeline and jobs">
        {slots.head}
        {slots.details}
      </Disclosure>
    </>
  );
}
