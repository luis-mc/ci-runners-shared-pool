// CRSP724 WP0: the last-10 marks of a list row (prototype LOOK205): one dot per recent result, newest last, drawn by the
// shared StateStrip's glyph set so colour never stands alone (UX-58). A page passes the results; the part draws them.
import { Status, Text } from '@crsp/ui';
import type { RunState } from './model/types';
import { runStatus } from './states';

export function LastResults({
  results,
  label = 'Last results',
}: {
  results: readonly RunState[];
  label?: string;
}) {
  if (results.length === 0) return null;
  return (
    <Text>
      <span role="img" aria-label={`${label}: ${results.join(', ')}`}>
        {results.slice(-10).map((r, i) => {
          const s = runStatus(r);
          return <Status key={i} kind={s.kind} word={s.word} iconOnly />;
        })}
      </span>
    </Text>
  );
}
