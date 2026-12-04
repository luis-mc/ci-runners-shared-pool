// CRSP575: the page bodies Terminal arranges the way its prototype draws them. Opt-in for this layout only (the
// registry names them under `screens`); every other layout and the console's own pages stay as they were.
import { useState } from 'react';
import { Segmented } from '../../components/Controls';
import { PageHeader } from '../../components/layout';
import { Pane } from '../../components/Pane';
import { StepBoard, type StepBoardWords } from '../../components/StepBoard';
import {
  STEP_VIEWS,
  type StepJob,
  type StepView,
} from '../../components/StepBoard.model';
import type { OverviewLane } from '../registry';

/** The words of the runner page and its boards, the ones the Radar and Bulletin runner pages say (content.md). */
const RUNNER = {
  title: 'Runner',
  lead: 'The jobs of one runner, each in its step. Nothing to configure here.',
  machineBoard: "Where the machine's jobs are",
} as const;

/** The step board's words, as the prototype's board says them. */
const STEP_WORDS: StepBoardWords = {
  title: 'Where the jobs are',
  views: 'View',
  view: { board: 'Board', tree: 'Tree', table: 'Table' },
  steps: {
    queued: 'Queued',
    finding: 'Finding a runner',
    room: 'Waiting for room',
    starting: 'Starting',
    running: 'Running',
    finished: 'Finished',
  },
  empty: 'Nothing here',
  more: (n) => `+${n}`,
  columns: { job: 'Job', step: 'Step', update: 'Update' },
  pane: { close: 'Close' },
};
import type {
  MachineTemplateProps,
  AddMachineTemplateProps,
  MachinesTemplateProps,
  RunnerTemplateProps,
  SuggestionsTemplateProps,
} from '../registry';

/** Machines: search and filter above the list, the list in its own pane, the pool size cards and the one action. */
export function CurrentMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="current-page current-page--machines">
      {slots.listOutside ?? slots.listWithActions ?? slots.list}
      {slots.sizes}
      {slots.actions}
    </div>
  );
}

/** Machine: the name and system, the one action with its line beside it, the sections, the edit bar. */
export function CurrentMachine({ title, lead, data, slots }: MachineTemplateProps) {
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <div className="current-page current-page--machine">
        <div className="current-action">
          {slots.action}
          <span className="current-action__hint">{data?.hint}</span>
        </div>
        {slots.notices}
        {slots.sections}
        {slots.edit}
        {slots.dialogs}
      </div>
    </>
  );
}

const jobsOf = (lanes: readonly OverviewLane[]): StepJob[] =>
  lanes.flatMap((l) =>
    l.chips.map((c) => ({
      id: String(c.id),
      name: c.name,
      step: c.step,
      tone: c.tone,
      update: c.update ?? c.title,
      tag: `#${c.id}`,
    })),
  );

/** One board in its own pane (UX-5: a section of a page is a pane): the view choice, then the shared Step board. */
function BoardPane({
  title,
  id,
  jobs,
}: {
  title: string;
  id: string;
  jobs: readonly StepJob[];
}) {
  const [view, setView] = useState<StepView>('board');
  return (
    <Pane title={title}>
      <Segmented<StepView>
        label={STEP_WORDS.views}
        options={STEP_VIEWS.map((v) => ({ value: v, label: STEP_WORDS.view[v] }))}
        value={view}
        onChange={(v) => setView(v || 'board')}
        allLabel={null}
      />
      <StepBoard id={id} words={{ ...STEP_WORDS, title }} jobs={jobs} bare view={view} />
    </Pane>
  );
}

/** Runner: the jobs of one runner and of its machine, each in its step (the shared Step board), then the machine's
 * health panes. */
export function CurrentRunner({ data, slots, children }: RunnerTemplateProps) {
  // While the machine has not arrived (or has failed) the console's own page carries the loading and failed state.
  const boards = data?.boards;
  if (!boards)
    return (
      <>
        {slots.crumbs}
        {children}
      </>
    );
  return (
    <div className="current-page current-page--runner">
      {slots.crumbs}
      <PageHeader title={RUNNER.title} lead={RUNNER.lead} />
      {boards.runner ? (
        <BoardPane
          id="current-runner-board"
          title={STEP_WORDS.title}
          jobs={jobsOf([boards.runner])}
        />
      ) : null}
      <BoardPane
        id="current-machine-board"
        title={RUNNER.machineBoard}
        jobs={jobsOf(boards.machine)}
      />
      {slots.content}
    </div>
  );
}

/** Add a machine: the title, then the trail where the prototype draws the area's tabs, then the shared wizard whole. */
export function CurrentAddMachine({ title, slots }: AddMachineTemplateProps) {
  return (
    <>
      <PageHeader title={title} />
      <div className="current-page current-page--add-machine">
        {slots.crumbs}
        {slots.wizard}
      </div>
    </>
  );
}

/** Suggestions: the console's own list, in the prototype's compact rows. */
export function CurrentSuggestions({ slots, children }: SuggestionsTemplateProps) {
  return (
    <div className="current-page current-page--suggestions">{slots.page ?? children}</div>
  );
}
