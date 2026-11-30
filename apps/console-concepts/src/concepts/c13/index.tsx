// Concept 13 Switchboard (LOOK77): a patch bay for the pool. The frame is a switchboard plate (the real menu as key
// switches), the map is a patch bay (repositories plug in on top, labels are the sockets, the seven gates are a
// fixed row, machines are panels), and every screen shows the piece of the bay that is its subject.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { CtxC13 } from './ctx.ts';
import type { Ctx, FoldBy, MapMode } from './ctx.ts';
import { makeBigView, makeView } from './model.ts';
import { BODIES, Cli } from './screens.tsx';

const STORE = 'crsp.console-concepts.c13.view';
const PHONE = '(max-width: 719px)';

function readMode(phone: boolean): MapMode {
  try {
    const v = window.localStorage.getItem(STORE);
    if (v === 'map' || v === 'tree' || v === 'table') return v;
  } catch {
    // Storage may be blocked: the default applies.
  }
  return phone ? 'tree' : 'map';
}

function usePhone(): boolean {
  const [phone, setPhone] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(PHONE).matches,
  );
  useEffect(() => {
    const q = window.matchMedia(PHONE);
    const on = () => setPhone(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return phone;
}

function NavEntry({ item, cls }: { item: NavAreaItem | NavSubItem; cls: string }) {
  if (item.href === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={item.href} aria-current={item.current ? 'page' : undefined}>
      {item.label}
    </Link>
  );
}

/** The command palette (Ctrl+K): the real commands, and a jump to any node by its name. */
function Palette({ p, close }: { p: ConceptProps; close: () => void }) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const sh = p.ui.shell;
  useEffect(() => input.current?.focus(), []);
  const text = q.trim().toLowerCase();
  const list = p.nav.commands.filter((c) => c.label.toLowerCase().includes(text));
  return (
    <div
      className="c13-palette"
      role="dialog"
      aria-modal="true"
      aria-label={sh.commandsTitle}
    >
      <div className="c13-palette__box">
        <label>
          <span className="kit-sr">{sh.commandsSearch}</span>
          <span className="c13-find__box">
            <span aria-hidden="true">❯</span>
            <input
              ref={input}
              value={q}
              placeholder={sh.commandsSearch}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') close();
              }}
            />
          </span>
        </label>
        {list.length === 0 ? (
          <p className="c13-dim">{sh.commandsEmpty}</p>
        ) : (
          <ul>
            {list.map((c) => (
              <li key={c.id}>
                {c.href ? (
                  <Link to={c.href} onClick={close}>
                    {c.label}
                  </Link>
                ) : (
                  <span aria-disabled="true">{c.label}</span>
                )}
                <small>{c.hint}</small>
                <code>{c.realPath}</code>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="c13-btn" onClick={close}>
          {p.ui.graph.pane.close}
        </button>
      </div>
    </div>
  );
}

export default function Concept(p: ConceptProps) {
  const { nav, ui, data, screen, href } = p;
  const phone = usePhone();
  const clock = p.useGraphClock(p.graph);
  const [mode, setModeState] = useState<MapMode>(() => readMode(phone));
  const [sel, setSel] = useState<string | null>(null);
  const [folded, setFolded] = useState(false);
  const [foldBy, setFoldBy] = useState<FoldBy>('system');
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const small = useMemo(() => makeView(p.graph, clock.live), [p.graph, clock.live]);
  const big = useMemo(() => makeBigView(p.graph), [p.graph]);

  const setMode = useCallback((m: MapMode) => {
    setModeState(m);
    try {
      window.localStorage.setItem(STORE, m);
    } catch {
      // The choice still applies for this visit.
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        setPalette(false);
        setSel(null);
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('[data-find="yes"]')?.focus();
      } else if (e.key === 'j' || e.key === 'k') {
        const items = [
          ...document.querySelectorAll<HTMLElement>(
            '.c13-stage [data-node], .c13-stage [data-row]',
          ),
        ];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const to =
          items[Math.max(0, Math.min(items.length - 1, at + (e.key === 'j' ? 1 : -1)))];
        to?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ctx: Ctx = {
    p,
    clock,
    small,
    big,
    folded,
    setFolded,
    foldBy,
    setFoldBy,
    view: folded ? big : small,
    mode,
    setMode,
    sel,
    select: setSel,
    phone,
  };

  const Body = BODIES[screen];
  const head = data.pages[screen];
  const h = nav.header;
  const sh = ui.shell;
  return (
    <CtxC13.Provider value={ctx}>
      <div
        className="c13-frame"
        data-screen={screen}
        data-paused={clock.paused ? 'yes' : 'no'}
      >
        <header className="c13-plate-head">
          <div className="c13-plate-head__in">
            <span className="c13-brand">
              <span className="c13-brand__lamp" aria-hidden="true" />
              {h.product}
            </span>
            <span className="c13-state">
              <span data-tone="ok">
                <span aria-hidden="true">✓</span> {h.status}
              </span>
              <span data-tone={clock.paused ? 'warn' : 'ok'}>
                <span aria-hidden="true">{clock.paused ? '■' : '●'}</span>{' '}
                {clock.paused ? ui.graph.live.paused : h.live}
              </span>
            </span>
            <span className="c13-userbar">
              <button
                type="button"
                className="c13-btn"
                aria-expanded={palette}
                onClick={() => setPalette((o) => !o)}
              >
                {sh.commands} <kbd>{sh.paletteHint}</kbd>
              </button>
              <button type="button" className="c13-btn">
                {h.login}
              </button>
            </span>
          </div>
          <div className="c13-menu">
            <button
              type="button"
              className="c13-btn c13-menu__toggle"
              aria-expanded={menu}
              aria-controls="c13-areas"
              onClick={() => setMenu((o) => !o)}
            >
              {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
            </button>
            <nav
              id="c13-areas"
              className="c13-areas"
              aria-label={sh.areas}
              data-open={menu ? 'yes' : 'no'}
            >
              <ul>
                {nav.areas.map((a, i) => (
                  <li key={a.id}>
                    <NavEntry item={a} cls="c13-switch" />
                    <span className="c13-switch__no" aria-hidden="true">
                      {i + 1}
                    </span>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </header>
        <main id="screen" className="c13-main" tabIndex={-1}>
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="c13-trail">
              <ol>
                {nav.trail.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {c.href ? (
                      <Link to={c.href}>{c.label}</Link>
                    ) : (
                      <span
                        aria-current={i === nav.trail.length - 1 ? 'page' : undefined}
                      >
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <div className="c13-titlebar">
            <h1>{head.title}</h1>
            {head.lead ? <p className="c13-lead">{head.lead}</p> : null}
            <Cli cli={head.cli} label={sh.cli} />
          </div>
          {nav.sub.length > 0 ? (
            <nav className="c13-subs" aria-label={nav.subLabel}>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <NavEntry item={x} cls="c13-plug-label" />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          <Body />
        </main>
        <footer className="c13-foot">
          <p>
            {ui.asOfLabel} {data.asOf}
          </p>
          <ul className="c13-keys" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> {k.label}
              </li>
            ))}
            <li>
              <kbd>{sh.paletteHint}</kbd> {sh.commands}
            </li>
          </ul>
        </footer>
        {palette ? <Palette p={p} close={() => setPalette(false)} /> : null}
      </div>
    </CtxC13.Provider>
  );
}
