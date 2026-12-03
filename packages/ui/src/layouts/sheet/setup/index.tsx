// LOOK108: the Sheet bodies of Add a machine, Pool setup (repositories) and Suggestions, in the prototype's
// arrangement. The console's own parts are placed; a template never redraws a step of the wizard.
import type {
  AddMachineTemplateProps,
  RepositoriesTemplateProps,
  SuggestionsTemplateProps,
} from '../../registry';

/**
 * Add a machine: the Setup sections row sits above the sheet (the frame's section slot), then the page as the console
 * draws it. DELIBERATE (U.md 1): the prototype's Shown as, Steps, Command and Live progress boxes are not ported; the
 * shared wizard part keeps the steps, the locks, Stop and the busy state.
 */
export function SheetAddMachine({ slots, children }: AddMachineTemplateProps) {
  return (
    <>
      {slots.sections}
      {children}
    </>
  );
}

/**
 * Pool setup: the prototype's order in one column, each group a band of the sheet. The tiles, notes, groups, bar and
 * App box are the console's own parts. DELIBERATE (U.md 1): Needs-you rows start ticked ("2 selected"), the prototype
 * shows 0 selected; Pool per organization stays below the App box (the prototype has no such box).
 */
export function SheetRepositories({ slots, data, children }: RepositoriesTemplateProps) {
  // While the list has not arrived (or has failed) the console's own page carries the loading and failed state.
  if (!data) return <>{children}</>;
  return (
    <div className="sh-page" data-screen="repositories">
      {slots.notices}
      {slots.health}
      {slots.listNotes}
      {slots.needsYou}
      {slots.using}
      {slots.notUsing}
      {slots.actionBar}
      {slots.githubApp}
      {slots.runsOnPr}
      {slots.more}
    </div>
  );
}

/**
 * Suggestions: the console's page inside the sheet's own cell rules (views and projects as rows of outlined buttons,
 * the list as a band with a compact table). DELIBERATE (U.md 1): the confidence stays a bar and a word; the prototype's
 * "a guess" cannot occur because the API has no confidence field.
 */
export function SheetSuggestions({ slots, data, children }: SuggestionsTemplateProps) {
  if (!data) return <>{children}</>;
  return (
    <div className="sh-page" data-screen="suggestions">
      {slots.page ?? children}
    </div>
  );
}
