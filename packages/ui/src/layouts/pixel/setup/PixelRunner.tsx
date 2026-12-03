// The Pixel arrangement of a runner page (CRSP581): the way back, a working bot, then the console's own title, health,
// stats and timeline sections (the slot holds the page's one title). The step board of this machine's jobs belongs to
// the Pixel boards (CRSP567), not here.
import { Page } from '../../../components/layout';
import type { RunnerTemplateProps } from '../../registry';
import { Bot } from '../Sprite';

export function PixelRunner({ slots }: RunnerTemplateProps) {
  return (
    <Page>
      {slots.crumbs}
      <div className="px-setup">
        <span className="px-botrow">
          <Bot pose="work" size={4} />
        </span>
        {slots.content}
      </div>
    </Page>
  );
}
