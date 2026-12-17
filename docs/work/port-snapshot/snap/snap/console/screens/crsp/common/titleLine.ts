// CRSP770 (prototype LOOK222 `parts.tsx` `fact`, `freshLive`): the title line of the Repositories, Runs and Jobs pages:
// the counts right of the title (a tone only on a count that means a state) and the live mark with the time of the last
// change. `PageHeader` draws them; these build its `facts` and `live` from the page's numbers.
import type { PageLive, SummaryItem } from '@snap/ui';
import { clock } from './format';
import { liveText } from './words';

/** One count fact of a page's title line. */
export function fact(
  count: number,
  word: string | readonly [string, string],
  tone?: SummaryItem['tone'],
): SummaryItem {
  const [one, many] = typeof word === 'string' ? [word, word] : word;
  return { count, word: one, plural: many, tone };
}

/** The live mark at second `t`: the time, and the sentence that says who told crsp. */
export function liveAt(t: number): PageLive {
  const at = clock(t);
  return { at, text: liveText(at) };
}
