// Concept 12, Gate Board (LOOK77): the pool as a map whose columns are the seven gates a job passes. Look and layout:
// the real top menu and sub-page row stay; Overview and Pool lead with the map; every other screen shows the local
// piece of the map for its subject.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import type { ConceptProps, NavAreaItem, NavSubItem, ScreenId } from '../../screens.ts';
import type { MapContext } from './Board.tsx';
import { findNode, shapeOf, type Pick } from './model.ts';
import { SCREEN_VIEWS, type ScreenCtx } from './Screens.tsx';
import { useView } from './Stage.tsx';

function NavEntry({ item }: { item: NavAreaItem | NavSubItem }) {
  if (item.href === null)
    return (
      <span className="c12-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="c12-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}

export default function GateBoard(props: ConceptProps) {
  const { data, ui, screen, nav, graph, go } = props;
  const clock = props.useGraphClock(graph);
  const shape = useMemo(() => shapeOf(graph), [graph]);
  const [pick, setPick] = useState<Pick | null>(null);
  const [view, setView] = useView();
  const [folded, setFolded] = useState(false);
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const sh = ui.shell;
  const g = ui.graph;
  const head = data.pages[screen];

  const c: MapContext = {
    graph,
    shape,
    live: clock.live,
    clock,
    ui,
    data,
    pick,
    setPick,
  };
  const poolCards = useMemo(
    () =>
      new Map(
        data.machinesList.rows.map((r): [string, string] => [
          r.id,
          `${r.poolCpu.text} · ${r.poolMemory.text}`,
        ]),
      ),
    [data],
  );

  const showScreen: ScreenId[] = ['overview', 'pool'];
  const show = (p: Pick) => {
    setPick(p);
    if (!showScreen.includes(screen)) go('pool');
  };
  const open = (s: ScreenId) => go(s);

  // The command line: a node name (`machine build-linux-02`) jumps to it.
  const kinds = g.nodeKind as Record<string, string>;
  const found = text.trim() ? findNode(shape, text, kinds) : null;
  const q = text.trim().toLowerCase();
  const cmds = nav.commands.filter((x) => !q || x.label.toLowerCase().includes(q));
  const submit = () => {
    if (found) {
      show(found);
      setText('');
      setPalette(false);
      input.current?.blur();
    }
  };

  // Keys: / search, Ctrl+K palette, p pause, v view, j k move through the queue.
  useEffect(() => {
    const order = [...clock.live.queue, ...shape.machines.map((m) => m.id)];
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.matches('input, textarea, select, [contenteditable]');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
        input.current?.focus();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === '?') setPalette((o) => !o);
      else if (e.key === 'p') clock.toggle();
      else if (e.key === 'v')
        setView(view === 'map' ? 'tree' : view === 'tree' ? 'table' : 'map');
      else if (e.key === 'j' || e.key === 'k') {
        const i = pick ? order.indexOf(pick.id) : -1;
        const n = order[(i + (e.key === 'j' ? 1 : -1) + order.length) % order.length];
        if (n) {
          const kind = shape.byId.get(n)?.kind === 'machine' ? 'machine' : 'job';
          show({ kind, id: n });
        }
      } else if (e.key === 'Enter' && el === document.body && pick) {
        const to: Partial<Record<Pick['kind'], ScreenId>> = {
          job: 'jobs',
          machine: 'machine',
          repository: 'repositories',
          slot: 'machine',
        };
        const s = to[pick.kind];
        if (s) go(s);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const x: ScreenCtx = {
    p: props,
    c,
    view,
    setView,
    folded,
    setFolded,
    poolCards,
    show,
    open,
  };
  const Body = SCREEN_VIEWS[screen];
  const mapScreen = screen === 'overview' || screen === 'pool';

  return (
    <div
      className="c12-frame"
      data-screen={screen}
      data-paused={clock.paused ? 'true' : undefined}
    >
      <header className="c12-header">
        <p className="c12-brand">
          <span aria-hidden="true">▌</span> {nav.header.product}
        </p>
        <p className="c12-status">
          <span data-tone="ok">
            <span aria-hidden="true">✓</span> {nav.header.status}
          </span>
          <span data-tone={clock.paused ? 'warn' : 'info'}>
            <span aria-hidden="true">{clock.paused ? '■' : '●'}</span>{' '}
            {clock.paused ? g.live.paused : nav.header.live}
          </span>
        </p>
        <div className="c12-cmd">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label className="c12-cmd__line">
              <span className="kit-sr">{g.search.label}</span>
              <span className="c12-cmd__prompt" aria-hidden="true">
                {ui.product} {nav.place.realPath} ❯
              </span>
              <input
                ref={input}
                type="text"
                value={text}
                autoComplete="off"
                spellCheck={false}
                placeholder={g.search.placeholder}
                aria-controls="c12-palette"
                aria-expanded={palette}
                onFocus={() => setPalette(true)}
                onChange={(e) => {
                  setText(e.target.value);
                  setPalette(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setPalette(false);
                    setText('');
                    input.current?.blur();
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="c12-btn c12-cmd__btn"
              aria-expanded={palette}
              aria-controls="c12-palette"
              onClick={() => setPalette((o) => !o)}
            >
              {sh.commands} <kbd>{sh.paletteHint}</kbd>
            </button>
          </form>
          {palette ? (
            <nav id="c12-palette" className="c12-palette" aria-label={sh.commandsTitle}>
              <p className="c12-dim">{sh.commandsSearch}</p>
              {text.trim() ? (
                found ? (
                  <button type="button" className="c12-palette__node" onClick={submit}>
                    <span aria-hidden="true">↵</span> {kinds[found.kind] ?? g.gateWord}{' '}
                    <strong>{shape.byId.get(found.id)?.name}</strong>
                  </button>
                ) : (
                  <p data-tone="warn">
                    <span aria-hidden="true">◷</span> {g.search.none}
                  </p>
                )
              ) : null}
              <ul>
                {cmds.map((cm) => (
                  <li key={cm.id}>
                    {cm.href ? (
                      <Link to={cm.href} onClick={() => setPalette(false)}>
                        {cm.label}
                      </Link>
                    ) : (
                      <span aria-disabled="true">{cm.label}</span>
                    )}{' '}
                    <small className="c12-dim">{cm.hint}</small>{' '}
                    <code>{cm.realPath}</code>
                  </li>
                ))}
              </ul>
              {cmds.length === 0 && !found ? <p>{sh.commandsEmpty}</p> : null}
            </nav>
          ) : null}
        </div>
        <button type="button" className="c12-btn c12-user">
          {nav.header.login} <span className="c12-dim">{nav.header.role}</span>
        </button>
      </header>

      <div className="c12-menu">
        <button
          type="button"
          className="c12-btn c12-menu__toggle"
          aria-expanded={menu}
          aria-controls="c12-areas"
          onClick={() => setMenu((o) => !o)}
        >
          {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <div
          id="c12-areas"
          className="c12-menu__panel"
          data-open={menu ? 'true' : 'false'}
        >
          <nav className="c12-nav" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  <NavEntry item={a} />
                  <span className="c12-nav__no" aria-hidden="true">
                    {i + 1}
                  </span>
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav className="c12-nav c12-nav--sub" aria-label={nav.subLabel}>
              <ul>
                {nav.sub.map((s) => (
                  <li key={s.id}>
                    <NavEntry item={s} />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>

      <main
        id="screen"
        tabIndex={-1}
        className="c12-main"
        data-map={mapScreen ? 'true' : undefined}
      >
        <div className="c12-titlebar">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere}>
              <ol className="c12-crumbs">
                {nav.trail.map((cr, i) => (
                  <li key={`${cr.label}-${i}`}>
                    {cr.href ? (
                      <Link to={cr.href}>{cr.label}</Link>
                    ) : (
                      <span
                        aria-current={i === nav.trail.length - 1 ? 'page' : undefined}
                      >
                        {cr.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <h1 className="c12-h1">{head.title}</h1>
          {head.lead ? <p className="c12-lead">{head.lead}</p> : null}
          {head.cli ? (
            <p className="c12-cli c12-cli--page" title={sh.cli}>
              <span aria-hidden="true">$</span> <code>{head.cli}</code>
              <span className="c12-caret" aria-hidden="true">
                ▌
              </span>
            </p>
          ) : null}
        </div>
        <Body x={x} />
      </main>

      <footer className="c12-footer">
        <p className="c12-dim">
          {ui.asOfLabel} {data.asOf}
        </p>
        <ul className="c12-keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
          <li>
            <kbd>p</kbd> {clock.paused ? g.live.resume : g.live.pause}
          </li>
          <li>
            <kbd>v</kbd> {g.view.label}
          </li>
        </ul>
        {clock.paused ? (
          <p className="c12-paused-foot" data-tone="warn">
            <span aria-hidden="true">■</span> {g.live.paused}
            {clock.held > 0 ? ` · ${clock.held} ${g.live.held}` : ''}
          </p>
        ) : null}
      </footer>
    </div>
  );
}
