// CRSP552: the Bulletin Runner body, in the approved prototype's arrangement: the title and its one line, the board of
// the runner, the board of its machine (a lane per runner), then the machine's health, folded. The boards are the
// Bulletin Overview's board part; the health sections and the way back are the console's own.
import { PageHeader } from '../../../components/layout';
import type { RunnerTemplateProps } from '../../registry';
import { BulletinBoard } from '../overview/Board';
import { RUNNER_WORDS } from './mapWords';

export function BulletinRunner({
  title,
  lead,
  data,
  slots,
  children,
}: RunnerTemplateProps) {
  // While the machine has not arrived (or has failed) the console's own page carries the loading and failed state.
  const boards = data?.boards;
  if (!boards) return <>{children}</>;
  const sum = (lanes: readonly (typeof boards.machine)[number][]) => ({
    lanes,
    running: lanes.reduce(
      (n, l) =>
        n + l.chips.filter((c) => c.step === 'running' || c.step === 'starting').length,
      0,
    ),
    waiting: lanes.reduce(
      (n, l) =>
        n + l.chips.filter((c) => c.step !== 'running' && c.step !== 'starting').length,
      0,
    ),
    finished: lanes.reduce((n, l) => n + l.finished, 0),
  });
  return (
    <div className="bov">
      {slots.crumbs}
      <PageHeader title={title} lead={lead} />
      {boards.runner ? (
        <BulletinBoard
          id="bulletin-runner-board"
          tone="green"
          cards
          subject={boards.runner.name}
          board={sum([{ ...boards.runner, name: '' }])}
        />
      ) : null}
      <BulletinBoard
        id="bulletin-machine-board"
        cards
        subject={data?.machineName ?? ''}
        board={sum(boards.machine)}
      />
      <details className="bulletin-fold">
        <summary>{RUNNER_WORDS.health}</summary>
        {slots.content}
      </details>
    </div>
  );
}
