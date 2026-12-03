// The words of the Radar pool screens (CRSP508). The words the console already has are used as they are; the few
// others are listed in content.md under "Radar pool words".
import type { StepBoardWords } from '../../../components/StepBoard';
import { STEP_NAMES, WORDS as OVERVIEW } from '../overviewWords';

export const POOL_WORDS = {
  board: OVERVIEW.board,
  run: {
    /** The one line above the board of a run. */
    status: (run: number, repository: string, total: number, parts: readonly string[]) =>
      `Run ${run} on ${repository}: ${total === 0 ? 'no jobs' : parts.join(', ')}`,
    finished: (done: number, total: number) =>
      `${done} of ${total} ${total === 1 ? 'job' : 'jobs'} finished`,
    running: (n: number) => `${n} running`,
    waiting: (n: number) => `${n} waiting`,
    open: 'Open',
    joined: 'joined the queue',
    /** The fold under the board that holds the console's own run sections. */
    details: 'The run: facts, job graph, savings, timeline and jobs',
  },
} as const;

/** The words of the step board of a run, the same as the board on the Overview. */
export const RUN_BOARD_WORDS: StepBoardWords = {
  title: OVERVIEW.board.title,
  views: OVERVIEW.board.view.label,
  view: {
    board: OVERVIEW.board.view.board,
    tree: OVERVIEW.board.view.tree,
    table: OVERVIEW.board.view.table,
  },
  steps: STEP_NAMES,
  empty: OVERVIEW.board.empty,
  more: OVERVIEW.board.more,
  columns: OVERVIEW.board.columns,
  pane: { close: OVERVIEW.pane.close },
};
