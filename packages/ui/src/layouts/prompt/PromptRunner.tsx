// LOOK103: the Prompt Runner body in the approved prototype's arrangement: the way back and the title, the board of
// the runner and the board of its machine (a lane per runner), six steps as columns, then the machine's health, folded.
// The way back and the health sections are the console's own parts. DELIBERATE (needs owner): the Tree and Table
// views and Pause of the console's own Steps board are not drawn on these two boards; Pool and Jobs keep them.
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/layout';
import type {
  OverviewLane,
  OverviewStep,
  OverviewTone,
  RunnerTemplateProps,
} from '../registry';

const STEPS: readonly OverviewStep[] = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
];
const STEP_WORD: Record<OverviewStep, string> = {
  queued: 'Queued',
  finding: 'Finding a runner',
  room: 'Waiting for room',
  starting: 'Starting',
  running: 'Running',
  finished: 'Finished',
};
const GLYPH: Record<OverviewTone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
};
const HEALTH = 'Health and job stats';

const jobsIn = (lane: OverviewLane, step: OverviewStep) =>
  lane.chips.filter((c) => c.step === step);
const countIn = (lane: OverviewLane, step: OverviewStep) =>
  jobsIn(lane, step).length + (step === 'finished' ? lane.finished : 0);

function Lane({ lane }: { lane: OverviewLane }) {
  return (
    <>
      {lane.name ? (
        <p className="prompt-lane__name">
          {lane.to ? <Link to={lane.to}>{lane.name}</Link> : lane.name}{' '}
          <span className="prompt-dim">
            {lane.chips.length + lane.finished}{' '}
            {lane.chips.length + lane.finished === 1 ? 'job' : 'jobs'}
          </span>
        </p>
      ) : null}
      <ul className="prompt-lane">
        {STEPS.map((s) => (
          <li key={s} data-step={s}>
            {jobsIn(lane, s).map((c) => (
              <Link key={c.id} className="prompt-card" data-tone={c.tone} to={c.to}>
                <span className="prompt-card__l1">
                  <span aria-hidden="true">{GLYPH[c.tone]}</span> {c.name}{' '}
                  <span className="prompt-dim">#{c.id}</span>
                </span>
                {c.update ? <span className="prompt-card__l2">{c.update}</span> : null}
              </Link>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

function Board({ subject, lanes }: { subject: string; lanes: readonly OverviewLane[] }) {
  const running = lanes.reduce((n, l) => n + countIn(l, 'running'), 0);
  const finished = lanes.reduce((n, l) => n + countIn(l, 'finished'), 0);
  const waiting = lanes.reduce(
    (n, l) =>
      n + l.chips.filter((c) => c.step !== 'running' && c.step !== 'finished').length,
    0,
  );
  return (
    <section className="prompt-board" aria-label={subject}>
      <h2 className="prompt-board__title">Where the jobs are</h2>
      <p className="prompt-board__sum">
        {subject}: {running} running, {waiting} waiting, {finished} finished
      </p>
      <ul className="prompt-board__head">
        {STEPS.map((s) => (
          <li key={s} data-step={s}>
            {STEP_WORD[s]} <strong>{lanes.reduce((n, l) => n + countIn(l, s), 0)}</strong>
          </li>
        ))}
      </ul>
      {lanes.map((l) => (
        <Lane key={l.name} lane={l} />
      ))}
    </section>
  );
}

export function PromptRunner({
  title,
  lead,
  data,
  slots,
  children,
}: RunnerTemplateProps) {
  // While the machine has not arrived (or has failed) the console's own page carries the loading and failed state.
  const boards = data?.boards;
  if (!boards) return <>{children}</>;
  return (
    <div className="prompt-page">
      {slots.crumbs}
      <PageHeader title={title} lead={lead} />
      {boards.runner ? (
        <Board subject={boards.runner.name} lanes={[{ ...boards.runner, name: '' }]} />
      ) : null}
      <Board subject={data.machineName ?? ''} lanes={boards.machine} />
      <details className="prompt-fold">
        <summary>{HEALTH}</summary>
        {slots.content}
      </details>
    </div>
  );
}
