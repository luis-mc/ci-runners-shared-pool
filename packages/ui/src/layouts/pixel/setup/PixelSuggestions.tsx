// The Pixel arrangement of Analytics, Suggestions (CRSP581): a bot that is done when there is nothing to do and at work
// when there is, above the console's own page (the backlog note, the ranked table, the button, the weekly digest).
import type { SuggestionsTemplateProps } from '../../registry';
import { Bot } from '../Sprite';

export function PixelSuggestions({ data, slots, children }: SuggestionsTemplateProps) {
  const page = slots.page ?? children;
  if (!data) return <>{page}</>;
  return (
    <div className="px-setup">
      <span className="px-botrow">
        <Bot pose={data.rows.length === 0 ? 'done' : 'work'} size={4} />
      </span>
      {page}
    </div>
  );
}
