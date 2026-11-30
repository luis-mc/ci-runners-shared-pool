// The detail pane of Greenhouse: one place that holds the thing the person chose (a seed cell, a job row).
// A tray on --t-bg-2 at the right from 1600 px; a bottom sheet below that; a full sheet on a phone.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LayoutProps } from '../../screens.ts';
import { Tag, type Role } from './parts.tsx';

export interface DetailItem {
  title: string;
  tag?: { role: Role; glyph: string; word: string };
  rows: readonly (readonly [string, string])[];
  /** Where `Open` goes, when the chosen thing has a page. */
  href?: string | undefined;
}

interface DetailValue {
  item: DetailItem | null;
  show: (item: DetailItem) => void;
  hide: () => void;
}

const Ctx = createContext<DetailValue>({ item: null, show: () => {}, hide: () => {} });
export const useDetail = (): DetailValue => useContext(Ctx);

export function DetailProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<DetailItem | null>(null);
  const value = useMemo<DetailValue>(
    () => ({ item, show: setItem, hide: () => setItem(null) }),
    [item],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The pane. `always` keeps it open (1920 px, Pool screens) with the empty word when nothing is chosen. */
export function DetailPane({ ui, always }: { ui: LayoutProps['ui']; always: boolean }) {
  const { item, hide } = useDetail();
  const p = ui.graph.pane;
  const open = item !== null;
  return (
    <aside
      className="gh-pane"
      aria-labelledby="gh-pane-h"
      data-open={open ? 'true' : 'false'}
      data-always={always ? 'true' : 'false'}
    >
      <header className="gh-pane__head">
        <h2 id="gh-pane-h">{p.title}</h2>
        {item?.href ? (
          <Link className="gh-btn" to={item.href}>
            {p.open}
          </Link>
        ) : null}
        <button type="button" className="gh-btn" onClick={hide}>
          {p.close}
        </button>
      </header>
      {item ? (
        <div className="gh-pane__body">
          <p className="gh-pane__name">{item.title}</p>
          {item.tag ? (
            <p>
              <Tag role={item.tag.role} glyph={item.tag.glyph}>
                {item.tag.word}
              </Tag>
            </p>
          ) : null}
          <dl className="gh-lines">
            {item.rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="gh-pane__body gh-quiet">{p.pick}</p>
      )}
    </aside>
  );
}
