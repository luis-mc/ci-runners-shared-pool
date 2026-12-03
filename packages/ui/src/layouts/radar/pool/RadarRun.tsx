// The Radar arrangement of a run (CRSP508, D162: ported from the approved review prototype, not redesigned). The head
// of the run, then "Where the jobs are" for this run alone (the six steps as columns, a card for each job; Tree and
// Table are the same jobs). The prototype shows the board only; the console's own facts, graph, timeline and jobs table
// stay one fold away under it (wave 4, a deliberate difference the owner decides).
import { useId, useMemo, useState } from 'react';
import { LinkButton } from '../../../components/Button';
import { Segmented } from '../../../components/Controls';
import { Disclosure } from '../../../components/Rows';
import { LiveMark, useLiveOptional } from '../../../components/Live';
import { StepBoard } from '../../../components/StepBoard';
import {
  STEP_VIEWS,
  type StepJob,
  type StepTone,
  type StepView,
} from '../../../components/StepBoard.model';
import type { RunScreenData, RunScreenJob, RunTemplateProps } from '../../registry';
import { gateOfReason, reasonShort, stepOfJob } from '../orbitData';
import { POOL_WORDS, RUN_BOARD_WORDS } from './poolWords';

function toneOf(j: RunScreenJob): StepTone {
  if (j.state === 'running') return 'info';
  if (j.state === 'done')
    return j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem';
  return gateOfReason(j.waitReason) === 1 ? 'problem' : 'warn';
}

/** The jobs of a run as the step board reads them. */
export function runStepJobs(jobs: readonly RunScreenJob[]): StepJob[] {
  return jobs.map((j) => ({
    id: String(j.id),
    name: j.name,
    step: stepOfJob({ state: j.state, wait_reason: j.waitReason }),
    tone: toneOf(j),
    update:
      j.update || (j.waitReason ? reasonShort(j.waitReason) : POOL_WORDS.run.joined),
  }));
}

/** "1 of 6 jobs finished, 3 running, 2 waiting". */
export function runStatus(data: RunScreenData): string {
  const done = data.jobs.filter((j) => j.state === 'done').length;
  const running = data.jobs.filter((j) => j.state === 'running').length;
  const waiting = data.jobs.length - done - running;
  const parts = [
    POOL_WORDS.run.finished(done, data.jobs.length),
    ...(running > 0 ? [POOL_WORDS.run.running(running)] : []),
    ...(waiting > 0 ? [POOL_WORDS.run.waiting(waiting)] : []),
  ];
  return POOL_WORDS.run.status(data.id, data.repository, data.jobs.length, parts);
}

export function RadarRun({ data, slots }: RunTemplateProps) {
  const id = useId();
  const jobs = useMemo(() => (data ? runStepJobs(data.jobs) : []), [data]);
  const [view, setView] = useState<StepView>('board');
  const [sel, setSel] = useState<string | null>(null);
  const live = useLiveOptional();
  return (
    <>
      {slots.head}
      {data ? (
        <div className="rdr-board rdr-runboard">
          <header className="rdr-board__bar">
            <h2 id={`${id}-h`} className="rdr-board__title">
              {POOL_WORDS.board.title}
            </h2>
            <span className="rdr-runboard__tools">
              <Segmented<StepView>
                label={POOL_WORDS.board.view.label}
                options={STEP_VIEWS.map((v) => ({
                  value: v,
                  label: POOL_WORDS.board.view[v],
                }))}
                value={view}
                allLabel={null}
                onChange={(v) => {
                  if (v !== '') setView(v);
                }}
              />
              {live ? <LiveMark /> : null}
            </span>
          </header>
          <p className="rdr-board__status" role="status">
            {runStatus(data)}
          </p>
          <StepBoard
            jobs={jobs}
            words={RUN_BOARD_WORDS}
            bare
            view={view}
            selected={sel}
            onSelect={setSel}
            id={`${id}-steps`}
            action={(job) => (
              <LinkButton to={`/pool/jobs/${job.id}`} kind="primary">
                {POOL_WORDS.run.open} ›
              </LinkButton>
            )}
          />
        </div>
      ) : null}
      {slots.details ? (
        <Disclosure summary={POOL_WORDS.run.details}>{slots.details}</Disclosure>
      ) : null}
    </>
  );
}
