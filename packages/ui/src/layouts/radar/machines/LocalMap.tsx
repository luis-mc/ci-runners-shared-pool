// The local piece of the pool map that the pages of one subject carry (CRSP508, D162): the same orbit map as the
// Overview, drawn from the same live data, beside the list or the form. Nothing is chosen at first.
import { useMemo, useState } from 'react';
import type { OverviewScreenData } from '../../registry';
import { OrbitMap } from '../OrbitMap';
import { buildOrbit, layoutOrbit } from '../orbitData';
import { WORDS } from '../overviewWords';

export function LocalMap({
  pool,
  label,
  selected = null,
}: {
  pool: OverviewScreenData | undefined;
  /** The name of the piece for a screen reader. */
  label: string;
  /** A node the page is about, chosen from the start. */
  selected?: string | null;
}) {
  const model = useMemo(() => (pool ? buildOrbit(pool) : undefined), [pool]);
  const layout = useMemo(() => (model ? layoutOrbit(model) : undefined), [model]);
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  if (!model || !layout) return null;
  return (
    <section className="rdr-local" aria-label={label}>
      <div className="rdr-ws" data-view="map">
        <div className="rdr-stage">
          <OrbitMap
            model={model}
            layout={layout}
            sel={picked === undefined ? selected : picked}
            onSelect={setPicked}
            gate={null}
            centre={`${model.machines.length} ${WORDS.facts.machines.toLowerCase()}`}
            product="crsp"
          />
        </div>
      </div>
    </section>
  );
}
