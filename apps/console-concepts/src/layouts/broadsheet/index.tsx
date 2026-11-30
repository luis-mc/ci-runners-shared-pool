// Broadsheet (LOOK79): the pool as a newspaper. Design sheet: design/broadsheet.md. The frame is here: folio line,
// masthead, section index, sub-section row, the page, the wire desk. Screens are in overview.tsx, pool.tsx and wizard.tsx.
import './style.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMode } from '../../kit/theme.tsx';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import type { AppScreenId } from '../../screens.ts';
import { MachineScreen, Machines, Overview } from './overview.tsx';
import {
  JobsScreen,
  PoolScreen,
  RepositoriesScreen,
  SuggestionsScreen,
} from './pool.tsx';
import { AddMachine, RunScreen, RunnerScreen, UxScreen } from './wizard.tsx';
import { useCols } from './common.tsx';

const BODIES: Record<AppScreenId, (p: LayoutProps) => React.ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
  ux: UxScreen,
  run: RunScreen,
  runner: RunnerScreen,
};

function Entry({ item }: { item: NavAreaItem | NavSubItem }) {
  if (item.href === null)
    return (
      <span aria-disabled="true" tabIndex={-1}>
        {item.label}
      </span>
    );
  return (
    <Link to={item.href} aria-current={item.current ? 'page' : undefined}>
      {item.label}
    </Link>
  );
}

export default function Broadsheet(props: LayoutProps) {
  const { data, ui, screen, nav } = props;
  const sh = ui.shell;
  const h = nav.header;
  const full = screen === 'overview';
  const cols = useCols();
  const goTo = useNavigate();
  const { mode, toggle } = useMode();
  const [menu, setMenu] = useState(false);
  const [pal, setPal] = useState(false);
  const [keys, setKeys] = useState(false);
  const [q, setQ] = useState('');
  const wireInput = useRef<HTMLInputElement>(null);
  const palInput = useRef<HTMLInputElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const Body = BODIES[screen];
  const head = data.pages[screen];
  const needs = data.needsYou.length;

  useEffect(() => {
    setMenu(false);
    setPal(false);
    setKeys(false);
    setQ('');
  }, [screen]);

  const openPalette = useCallback(() => {
    setPal(true);
    window.setTimeout(
      () => (wireInput.current?.offsetParent ? wireInput : palInput).current?.focus(),
      0,
    );
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        openPalette();
      } else if (e.key === 'Escape') {
        setPal(false);
        setKeys(false);
      } else if (e.key === '?' && !typing) setKeys((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPalette]);

  // The menu sheet: focus goes in, Tab stays inside, Escape and Close give focus back to the Menu button.
  useEffect(() => {
    if (!menu) return;
    const el = sheet.current;
    el?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false);
        menuBtn.current?.focus();
      }
      if (e.key !== 'Tab' || !el) return;
      const f = [...el.querySelectorAll<HTMLElement>('a[href],button')];
      const first = f[0];
      const last = f[f.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menu]);

  const matches = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const ears = (
    <>
      <div className="bs-ear bs-ear--box bs-ear--left">
        <span>
          <span aria-hidden="true">
            {data.summary.machinesOnline === data.summary.machinesTotal ? '✓' : '✕'}{' '}
          </span>
          {h.status}
        </span>
        <span>
          <span aria-hidden="true">● </span>
          {h.live}
        </span>
      </div>
      <div className="bs-ear bs-ear--box bs-ear--right">
        <span>
          {h.login} {h.role}
        </span>
        <Link to={props.href('overview')}>
          <span aria-hidden="true">◷ </span>
          {sh.needsYou} {needs}
        </Link>
      </div>
    </>
  );
  const crumbs = null;
  return (
    <div className="bs-frame">
      <div className="bs-folio">
        <span>{nav.place.words}</span>
        <span className="bs-folio__mid">
          {ui.asOfLabel} {data.asOf}
        </span>
        <span className="bs-folio__right">
          <code>{nav.place.realPath}</code>
          <button
            type="button"
            className="bs-modebtn"
            onClick={toggle}
            aria-label={`${ui.review.modeLabel}: ${mode === 'dark' ? ui.review.light : ui.review.dark}`}
          >
            {mode === 'dark' ? '◑' : '◐'}
          </button>
        </span>
      </div>

      <header className="bs-mast" data-full={full}>
        <div className="bs-double" aria-hidden="true" />
        <div className="bs-mast__row">
          <p className="bs-mast__name">{h.product}</p>
          <div className="bs-ears">{ears}</div>
        </div>
        <div className={full ? 'bs-double' : 'bs-double'} aria-hidden="true" />
      </header>

      <div className="bs-phonebar">
        <button
          ref={menuBtn}
          type="button"
          className="bs-menubtn"
          aria-expanded={menu}
          aria-haspopup="dialog"
          onClick={() => setMenu(true)}
        >
          <span>
            {sh.menuHere}: {nav.area.label}
          </span>
          <span aria-hidden="true">▾</span>
        </button>
        <button
          type="button"
          className="bs-promptbtn"
          aria-label={sh.commands}
          aria-expanded={pal}
          onClick={() => (pal ? setPal(false) : openPalette())}
        >
          ❯
        </button>
        <button
          type="button"
          className="bs-promptbtn"
          aria-label={sh.keys}
          aria-expanded={keys}
          onClick={() => setKeys((v) => !v)}
        >
          ?
        </button>
      </div>

      <nav className="bs-index" aria-label={sh.areas}>
        <ul>
          {nav.areas.map((a) => (
            <li key={a.id}>
              <Entry item={a} />
            </li>
          ))}
        </ul>
      </nav>
      {nav.sub.length > 0 ? (
        <nav className="bs-sub" aria-label={nav.subLabel}>
          <ul>
            {nav.sub.map((x) => (
              <li key={x.id}>
                <Entry item={x} />
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {menu ? (
        <div
          className="bs-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={sh.menuHere}
          ref={sheet}
        >
          <button
            type="button"
            className="bs-sheet__close"
            onClick={() => {
              setMenu(false);
              menuBtn.current?.focus();
            }}
          >
            {sh.menuClose}
          </button>
          <ol className="bs-toc">
            {nav.areas.map((a, i) => (
              <li key={a.id}>
                {a.href === null ? (
                  <span aria-disabled="true">
                    <span>{a.label}</span>
                    <span className="bs-lead__dots" aria-hidden="true" />
                    <span>{i + 1}</span>
                  </span>
                ) : (
                  <Link to={a.href} aria-current={a.current ? 'page' : undefined}>
                    <span>{a.label}</span>
                    <span className="bs-lead__dots" aria-hidden="true" />
                    <span>{i + 1}</span>
                  </Link>
                )}
                {a.current && a.sub.length > 0 ? (
                  <ul className="bs-toc__sub" aria-label={nav.subLabel}>
                    {a.sub.map((x) => (
                      <li key={x.id}>
                        {x.href === null ? (
                          <span aria-disabled="true">{x.label}</span>
                        ) : (
                          <Link to={x.href} aria-current={x.current ? 'page' : undefined}>
                            {x.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <main id="screen" tabIndex={-1} className="bs-main">
        <h1 className="bs-sr">{head.title}</h1>
        {crumbs}
        <Body {...props} />
      </main>
      <div className="bs-menu-end" aria-hidden="true" />

      {pal ? (
        <div className="bs-pal" role="dialog" aria-label={sh.commandsTitle}>
          <h2>{sh.commandsTitle}</h2>
          {cols < 3 ? (
            <div className="bs-pal__in">
              <input
                ref={palInput}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={sh.commandsSearch}
                aria-label={sh.commandsSearch}
              />
            </div>
          ) : null}
          {matches.length === 0 ? (
            <p className="bs-pal__p">{sh.commandsEmpty}</p>
          ) : (
            <ul>
              {matches.map((c) => (
                <li key={c.id}>
                  {c.href ? (
                    <Link to={c.href} onClick={() => setPal(false)}>
                      <span>{c.label}</span>
                      <small>{c.hint}</small>
                    </Link>
                  ) : (
                    <span aria-disabled="true">
                      <span>{c.label}</span>
                      <small>{c.hint}</small>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      {keys && cols < 3 ? (
        <div className="bs-keyspop" role="dialog" aria-label={sh.keys}>
          <ul>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <b>{k.key}</b> {k.label}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="bs-wire">
        <div className="bs-wire__in">
          <div className="bs-prompt">
            <span>
              {ui.product} ❯{' '}
              <span className="bs-caret" aria-hidden="true">
                ▌
              </span>
            </span>
            <input
              ref={wireInput}
              type="search"
              value={q}
              placeholder={sh.commandsSearch}
              aria-label={sh.commandsSearch}
              onFocus={() => setPal(true)}
              onChange={(e) => {
                setQ(e.target.value);
                setPal(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const first = matches.find((m) => m.href);
                  if (first?.href) {
                    goTo(first.href);
                    setPal(false);
                    setQ('');
                  }
                }
              }}
            />
          </div>
          <ul className="bs-keys" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key} tabIndex={0} title={k.label}>
                <b>{k.key}</b> <span className="bs-keys__l">{k.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
