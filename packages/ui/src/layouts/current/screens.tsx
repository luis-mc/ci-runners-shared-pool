// CRSP575: the page bodies Terminal arranges the way its prototype draws them. Opt-in for this layout only (the
// registry names them under `screens`); every other layout and the console's own pages stay as they were.
import { PageHeader } from '../../components/layout';
import { Disclosure } from '../../components/Rows';
import { StepBoard, type StepBoardWords } from '../../components/StepBoard';
import type { StepJob } from '../../components/StepBoard.model';
import type { OverviewLane } from '../registry';
import { WORDS as MACHINES_WORDS } from '../radar/machines/machinesWords';
import { OVERVIEW_WORDS } from '../bulletin/overview/words';

const B = OVERVIEW_WORDS.board;

/** The step board's words, as the prototype's board says them. */
const STEP_WORDS: StepBoardWords = {
  title: B.title,
  views: B.view,
  view: B.views,
  steps: B.step,
  empty: 'Nothing here',
  more: B.more,
  columns: { job: B.columns.job, step: B.columns.step, update: 'Update' },
  pane: { close: 'Close' },
};
import type {
  MachineTemplateProps,
  AddMachineTemplateProps,
  MachinesTemplateProps,
  RunnerTemplateProps,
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

/** Runner: the jobs of one runner and of its machine, each in its step (the shared Step board), then the machine's
 * health, kept under a fold. */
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
      <PageHeader title={MACHINES_WORDS.runner.title} lead={MACHINES_WORDS.runner.lead} />
      {boards.runner ? (
        <StepBoard
          id="current-runner-board"
          words={STEP_WORDS}
          jobs={jobsOf([boards.runner])}
          storeKey="current-runner-view"
        />
      ) : null}
      <StepBoard
        id="current-machine-board"
        words={STEP_WORDS}
        jobs={jobsOf(boards.machine)}
        storeKey="current-machine-view"
      />
      <Disclosure summary={MACHINES_WORDS.runner.health}>{slots.content}</Disclosure>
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
