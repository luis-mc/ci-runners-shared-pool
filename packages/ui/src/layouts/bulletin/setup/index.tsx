// CRSP511: the Bulletin Repositories, Suggestions, Add a machine and Look bodies, in the approved prototype's
// arrangement. The console's own parts are placed; a template never redraws a step of the wizard or a choice of Look.
import { ActionBarSlotContext } from '../../../components/ActionBar';
import type {
  AddMachineTemplateProps,
  LookTemplateProps,
  RepositoriesTemplateProps,
  SuggestionsTemplateProps,
} from '../../registry';

/** The Pool setup body: the tiles, the notes, the three groups in a grid, the action bar, the App beside the switch. */
export function BulletinRepositories({
  slots,
  data,
  children,
}: RepositoriesTemplateProps) {
  // While the list has not arrived (or has failed) the console's own page carries the loading and failed state.
  if (!data) return <>{children}</>;
  return (
    <div className="bulletin-page">
      {slots.notices}
      {slots.health}
      {slots.listNotes}
      <div className="bulletin-grid" data-columns="3">
        {slots.needsYou ? <div data-tone="yellow">{slots.needsYou}</div> : null}
        <div data-tone="green">{slots.using}</div>
        <div data-tone="grey">{slots.notUsing}</div>
      </div>
      {/* the prototype's one bar sits in the page under the three boxes, not at the window foot: draw it in place */}
      <ActionBarSlotContext.Provider value={null}>
        {slots.actionBar}
      </ActionBarSlotContext.Provider>
      <div className="bulletin-grid">
        {slots.githubApp ? <div data-tone="magenta">{slots.githubApp}</div> : null}
        {slots.runsOnPr ? <div data-tone="cyan">{slots.runsOnPr}</div> : null}
      </div>
      {slots.more}
    </div>
  );
}
export function BulletinSuggestions({ children }: SuggestionsTemplateProps) {
  return <>{children}</>;
}
export function BulletinAddMachine({ children }: AddMachineTemplateProps) {
  return <>{children}</>;
}
export function BulletinLook({ children }: LookTemplateProps) {
  return <>{children}</>;
}
