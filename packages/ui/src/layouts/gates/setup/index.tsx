// LOOK98: the Gate Board Pool setup body in the approved prototype's arrangement: the tiles, the notes, the three
// groups side by side, the App beside the switch. The console's own parts are placed; nothing is redrawn or dropped
// (the prototype's bar at the window foot is the shared action bar, which the frame already places there).
import type { RepositoriesTemplateProps } from '../../registry';

export function GatesRepositories({ slots, data, children }: RepositoriesTemplateProps) {
  // While the list has not arrived (or has failed) the console's own page carries the loading and failed state.
  if (!data) return <>{children}</>;
  return (
    <div className="gates-setup">
      {slots.notices}
      {slots.health}
      {slots.listNotes}
      <div className="gates-setup__groups">
        {slots.needsYou}
        {slots.using}
        {slots.notUsing}
      </div>
      {slots.actionBar}
      <div className="gates-setup__pair">
        {slots.githubApp}
        {slots.runsOnPr}
      </div>
      {slots.more}
    </div>
  );
}
