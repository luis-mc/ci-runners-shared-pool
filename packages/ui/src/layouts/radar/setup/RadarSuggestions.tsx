// The Radar arrangement of Analytics, Suggestions (CRSP508, D162: ported from the approved prototype, not redesigned):
// the ranked list on the left and, beside it, the local piece of the pool map: each suggestion puts its rank on the
// repository it acts on, and the row under the pointer lights that repository. The list is the console's own part,
// drawn by the console as a slot; the map reads the same live pool as the Overview through the orbit model.
import { useMemo, useState, type FocusEvent, type MouseEvent } from 'react';
import type { SuggestionsTemplateProps } from '../../registry';
import { OrbitMap } from '../OrbitMap';
import { buildOrbit, layoutOrbit } from '../orbitData';
import { WORDS } from '../overviewWords';
import { SETUP_WORDS as W } from './setupWords';

const noop = () => undefined;

/** The rank in the first cell of the table row an event came from, or undefined. */
function rankOf(target: EventTarget): number | undefined {
  const row = (target as HTMLElement).closest?.('tbody tr');
  const n = Number(row?.querySelector('th, td')?.textContent?.trim());
  return Number.isInteger(n) ? n : undefined;
}

export function RadarSuggestions({ data, slots, children }: SuggestionsTemplateProps) {
  const model = useMemo(() => (data?.pool ? buildOrbit(data.pool) : undefined), [data]);
  const layout = useMemo(() => (model ? layoutOrbit(model) : undefined), [model]);
  const [rank, setRank] = useState<number | undefined>(undefined);
  const repoId = (name: string | undefined) =>
    name ? model?.repos.find((r) => r.name === name)?.id : undefined;
  const marks = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of data?.rows ?? []) {
      const id = model?.repos.find((x) => x.name === r.repository)?.id;
      if (id) m.set(id, m.has(id) ? `${m.get(id)}·${r.rank}` : String(r.rank));
    }
    return m;
  }, [data, model]);
  const point = (e: MouseEvent | FocusEvent) => setRank(rankOf(e.target));
  const lit = repoId(data?.rows.find((r) => r.rank === rank)?.repository) ?? null;
  const page = slots.page ?? children;
  if (!model || !layout) return <>{page}</>;
  return (
    <div className="rdr-split">
      <div
        className="rdr-split__list"
        onMouseOver={point}
        onFocus={point}
        onMouseLeave={() => setRank(undefined)}
      >
        {page}
      </div>
      <div className="rdr-local" role="group" aria-label={W.suggestionMap}>
        <OrbitMap
          model={model}
          layout={layout}
          sel={null}
          onSelect={noop}
          gate={null}
          centre={`${model.machines.length} ${WORDS.facts.machines.toLowerCase()}`}
          product="crsp"
          marks={marks}
          lit={lit}
        />
      </div>
    </div>
  );
}
