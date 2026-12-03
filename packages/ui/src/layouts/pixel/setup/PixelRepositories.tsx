// The Pixel arrangement of Setup, Pool setup (CRSP581): the four health tiles, the notes, the three groups side by side
// at desk widths, the action bar under them, then the App pane and the runs-on pane side by side. Every part is the
// console's own, drawn as a slot; the route reads nothing the console has not already read.
import { ActionBarSlotContext } from '../../../components/ActionBar';
import { Page } from '../../../components/layout';
import { Disclosure } from '../../../components/Rows';
import type { RepositoriesTemplateProps } from '../../registry';
import { SETUP_WORDS as W } from './setupWords';

export function PixelRepositories({ slots }: RepositoriesTemplateProps) {
  return (
    <Page>
      {slots.notices}
      {slots.health}
      {slots.listNotes}
      <div className="px-repos">
        {slots.needsYou}
        {slots.using}
        {slots.notUsing}
      </div>
      {/* The bar sits under the groups, as the prototype draws it, not docked in the frame's slot. */}
      <ActionBarSlotContext.Provider value={null}>
        {slots.actionBar}
      </ActionBarSlotContext.Provider>
      {slots.githubApp || slots.runsOnPr ? (
        <div className="px-pair">
          {slots.githubApp}
          {slots.runsOnPr}
        </div>
      ) : null}
      {slots.more ? <Disclosure summary={W.more}>{slots.more}</Disclosure> : null}
    </Page>
  );
}
