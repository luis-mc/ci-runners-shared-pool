// The "See it" tabs of the home page. Words live in src/site/homeC.ts, styles in home-c.css.
import { useState, type KeyboardEvent } from 'react';
import type { ConceptProps } from './props.ts';
import { homeC } from '../site/homeC.ts';
import { ConsolePreview } from '../kit/ConsolePreview.tsx';
import { SiteLink } from './router.tsx';
import './home-c.css';

type Content = ConceptProps['content'];

function Visual({ id, c }: { id: string; c: Content }) {
  const feat = (fid: string) => c.features.items.find((f) => f.id === fid)!;
  if (id === 'pool') return <ConsolePreview view="overview" tabs={false} compact />;
  if (id === 'insights') return <ConsolePreview view="jobs" tabs={false} compact />;
  if (id === 'where') {
    return (
      <ul className="c06c-places">
        {c.places.items.map((p) => (
          <li key={p.id} data-availability={p.availability}>
            <b>{p.title}</b>
            <code>{p.label}</code>
            <span className="c06c-places__cost">
              {p.id === 'local' ? p.costLine : `${homeC.see.billed} ${p.costLine}`}
            </span>
            <span className="c06c-places__state">
              {p.availability === 'planned' ? c.ui.planned : c.ui.available}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (id === 'yours') {
    const tab = homeC.see.tabs.find((t) => t.id === 'yours')!;
    return (
      <div className="c06c-load">
        {homeC.see.bars.map((b) => (
          <div key={b.label} className="c06c-load__row">
            <span>{b.label}</span>
            <span className="c06c-load__track">
              <span className="c06c-load__fill" data-pct={b.value} />
            </span>
            <b>{b.value}%</b>
          </div>
        ))}
        <p className="c06c-load__extra">{tab.extra}</p>
      </div>
    );
  }
  const cols = [feat('caches'), feat('registry')];
  return (
    <div className="c06c-kv">
      {cols.map((f, i) => (
        <dl key={f.id}>
          <dt>{homeC.see.tabs.find((t) => t.id === 'caches')!.cols![i]}</dt>
          {f.facts.map((x) => (
            <dd key={x}>{x}</dd>
          ))}
        </dl>
      ))}
    </div>
  );
}

export function Explorer({ c, skip = [] }: { c: Content; skip?: string[] }) {
  const [cur, setCur] = useState(0);
  const tabs = homeC.see.tabs.filter((t) => !skip.includes(t.id));
  const go = (n: number) => {
    setCur(n);
    window.requestAnimationFrame(() =>
      document.getElementById(`c06c-tab-${tabs[n]!.id}`)?.focus(),
    );
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const edge = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (!step && edge < 0) return;
    e.preventDefault();
    go(edge >= 0 ? edge : (cur + step + tabs.length) % tabs.length);
  };
  return (
    <div className="c06c-explorer">
      <div
        className="c06c-tabs kit-js"
        role="tablist"
        aria-label={homeC.see.tabsLabel}
        onKeyDown={onKey}
      >
        {tabs.map((x, n) => (
          <button
            key={x.id}
            id={`c06c-tab-${x.id}`}
            type="button"
            role="tab"
            aria-selected={n === cur}
            aria-controls={`c06c-panel-${x.id}`}
            tabIndex={n === cur ? 0 : -1}
            onClick={() => setCur(n)}
          >
            {x.tab}
          </button>
        ))}
      </div>
      {/* Every tab has its panel in the page: script shows the open one, and without script they are read one under the other. */}
      {tabs.map((t, n) => (
        <div
          key={t.id}
          className="c06c-panel"
          id={`c06c-panel-${t.id}`}
          role="tabpanel"
          aria-labelledby={`c06c-tab-${t.id}`}
          data-off={n !== cur || undefined}
        >
          <div className="c06c-panel__text">
            <h3>{t.heading}</h3>
            <p>{t.text}</p>
            <SiteLink href={t.href} className="c06c-link">
              {homeC.see.docs}
            </SiteLink>
          </div>
          <div className="c06c-panel__visual">
            <Visual id={t.id} c={c} />
          </div>
        </div>
      ))}
    </div>
  );
}
