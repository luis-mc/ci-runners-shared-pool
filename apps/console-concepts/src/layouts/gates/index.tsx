// Gate Board (LOOK78): a control-room board. Every job is a card standing in the step that holds it, every machine is
// a fixed block at the right, and a connection is read from a shared tag and from position, never from a free line.
// The frame: a navigation rail at the left, a status bar, the route strip, the page, a command line at the foot.
// Design sheet: design/gates.md. Words come from data.ts and pages.ts; colours only from the --t-* variables.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './style.css';
import type { NavAreaItem, NavSubItem } from '../../screens.ts';
import { SCREEN_BODIES } from './screens.tsx';
import { Strip, WithTrace, type P } from './trace.tsx';
import { SlotsContext } from './ui.tsx';

const STRIP_SCREENS = ['overview', 'pool', 'run', 'runner'];

function NavEntry({
  item,
  sub,
  notBuilt,
  onGo,
}: {
  item: NavAreaItem | NavSubItem;
  sub?: boolean;
  notBuilt: string;
  onGo: () => void;
}) {
  const cls = sub ? 'gb-nav__sub' : 'gb-nav__area';
  if (item.href === null)
    return (
      <span className={cls} aria-disabled="true" title={notBuilt}>
        {item.label}
      </span>
    );
  return (
    <Link
      className={cls}
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
      onClick={onGo}
    >
      {sub && item.current ? <span aria-hidden="true">▸ </span> : null}
      {item.label}
    </Link>
  );
}

function Palette({ p, onClose }: { p: P; onClose: () => void }) {
  const { ui, nav } = p;
  const go = useNavigate();
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const rows = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="gb-scrim" onMouseDown={onClose} role="presentation">
      <div
        className="gb-palette"
        role="dialog"
        aria-modal="true"
        aria-label={ui.shell.commandsTitle}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          ref={input}
          className="gb-input"
          type="search"
          aria-label={ui.shell.commandsSearch}
          placeholder={ui.shell.commandsSearch}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {rows.length === 0 ? (
          <p className="gb-palette__empty">{ui.shell.commandsEmpty}</p>
        ) : (
          <ul className="gb-palette__list">
            {rows.map((c) => (
              <li key={c.id}>
                {c.href === null ? (
                  <span className="gb-palette__row" aria-disabled="true">
                    <span>{c.label}</span>
                    <span className="gb-palette__hint">{ui.shell.notBuilt}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="gb-palette__row"
                    onClick={() => {
                      onClose();
                      go(c.href as string);
                    }}
                  >
                    <span>{c.label}</span>
                    <span className="gb-palette__hint">{c.hint}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Frame(props: P) {
  const { data, ui, nav, screen } = props;
  const sh = ui.shell;
  const head = data.pages[screen];
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [primary, setPrimary] = useState<HTMLElement | null>(null);
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  const slots = useMemo(() => ({ primary, foot }), [primary, foot]);
  const Body = SCREEN_BODIES[screen];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => setMenu(false), [screen]);

  const crumbs = nav.trail.length > 0 ? nav.trail : [{ label: head.title, href: null }];
  const copy = () => {
    try {
      void navigator.clipboard?.writeText(head.cli ?? '');
    } catch {
      /* the command stays selectable */
    }
  };
  const close = () => setMenu(false);
  const statusWord = nav.header.status;

  return (
    <div className="gb" data-screen={screen} data-menu={menu ? 'open' : 'closed'}>
      <nav className="gb-nav" aria-label={sh.areas} id="gb-nav">
        <div className="gb-nav__top">
          <p className="gb-nav__brand">
            <span className="gb-nav__mark" aria-hidden="true">
              ▦
            </span>{' '}
            {nav.header.product}
          </p>
          <button type="button" className="gb-btn gb-nav__close" onClick={close}>
            {sh.menuClose}
          </button>
        </div>
        <p className="gb-nav__status" role="status">
          <span aria-hidden="true">◷</span> {statusWord}
        </p>
        <ul className="gb-nav__areas">
          {nav.areas.map((a) => (
            <li key={a.id} data-current={a.current ? 'true' : undefined}>
              <NavEntry item={a} notBuilt={sh.notBuilt} onGo={close} />
              {a.current && a.sub.length > 0 ? (
                <ul className="gb-nav__subs" aria-label={nav.subLabel}>
                  {a.sub.map((s) => (
                    <li key={s.id}>
                      <NavEntry item={s} sub notBuilt={sh.notBuilt} onGo={close} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="gb-nav__foot">
          <p className="gb-nav__user">
            <span aria-hidden="true">◍</span> {nav.header.login}
          </p>
          <button
            type="button"
            className="gb-btn gb-nav__cmd"
            onClick={() => setPalette(true)}
          >
            {sh.commands} <kbd>{sh.paletteHint}</kbd>
          </button>
        </div>
      </nav>
      <button
        type="button"
        className="gb-menu"
        aria-label={sh.menuHere}
        aria-expanded={menu}
        aria-controls="gb-nav"
        onClick={() => setMenu(true)}
      >
        <span aria-hidden="true">☰</span>
      </button>
      {menu ? <div className="gb-nav__scrim" onClick={close} aria-hidden="true" /> : null}

      <div className="gb-col">
        <header className="gb-bar">
          <h1 className="gb-bar__title">
            {crumbs.map((c, i) => (
              <span key={`${c.label}-${i}`}>
                {i > 0 ? <span aria-hidden="true"> › </span> : null}
                {c.href ? <Link to={c.href}>{c.label}</Link> : c.label}
              </span>
            ))}
          </h1>
          {head.lead ? <p className="gb-bar__lead">{head.lead}</p> : null}
          <p className="gb-bar__right">
            <span className="gb-bar__pool" title={statusWord} aria-label={statusWord}>
              <span aria-hidden="true">◷</span>
              <span className="gb-bar__pooltext"> {statusWord}</span>
            </span>
            <span className="gb-bar__live" title={nav.header.live}>
              <span className="gb-pulse" aria-hidden="true">
                ●
              </span>
              <span className="gb-bar__livetext"> {nav.header.live}</span>
            </span>
          </p>
        </header>
        <WithTrace props={props}>
          <SlotsContext.Provider value={slots}>
            {STRIP_SCREENS.includes(screen) ? <Strip /> : null}
            <main id="screen" className="gb-page" tabIndex={-1}>
              <Body {...props} />
            </main>
          </SlotsContext.Provider>
        </WithTrace>
        <footer className="gb-foot">
          <div ref={setPrimary} className="gb-foot__primary" />
          <div ref={setFoot} className="gb-foot__slot" />
          <div className="gb-cmd">
            {head.cli ? (
              <p className="gb-cmd__line">
                <span className="gb-cmd__prompt" aria-hidden="true">
                  ❯
                </span>{' '}
                <code>{head.cli}</code>{' '}
                <button type="button" className="gb-btn gb-cmd__copy" onClick={copy}>
                  {ui.actions.copy}
                </button>
              </p>
            ) : (
              <span />
            )}
            <ul className="gb-cmd__keys" aria-label={sh.keys}>
              {nav.keys.map((k) => (
                <li key={k.key}>
                  <kbd>{k.key}</kbd> {k.label}
                </li>
              ))}
            </ul>
            <p className="gb-cmd__asof">
              {ui.asOfLabel} <time>{data.asOf}</time>
            </p>
          </div>
        </footer>
      </div>
      {palette ? <Palette p={props} onClose={() => setPalette(false)} /> : null}
    </div>
  );
}

export default function GateBoard(props: P) {
  return <Frame {...props} />;
}
