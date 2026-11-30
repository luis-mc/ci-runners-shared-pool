// Neon (LOOK78, design/neon.md): a night-city terminal. Deep violet-black, soft rounded cards, flat pink buttons, and
// light that glows only where something is alive right now. One horizon line under the header is the signature.
// Every word comes from `ui` and the page data (src/data.ts, src/pages.ts); every colour from the --t-* variables.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './style.css';
import type { AppScreenId, NavAreaItem, NavSubItem } from '../../screens.ts';
import { Btn, type P } from './parts.tsx';
import { Run, Runner } from './boards.tsx';
import {
  JobsScreen,
  MachineScreen,
  Machines,
  Overview,
  PoolScreen,
  RepositoriesScreen,
  SuggestionsScreen,
  primaryOf,
} from './screens.tsx';
import { Ux } from './ux.tsx';
import { AddMachine } from './wizard.tsx';

const BODIES: Record<AppScreenId, (p: P) => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
  ux: Ux,
  run: Run,
  runner: Runner,
};

/** Screens whose primary button acts on the page and sits at the right of the title line. */
const FIXED_PRIMARY: readonly AppScreenId[] = ['machines', 'suggestions'];

function NavEntry({
  item,
  cls,
  children,
}: {
  item: NavAreaItem | NavSubItem;
  cls: string;
  children?: ReactNode;
}) {
  if (item.href === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
        {children}
      </span>
    );
  return (
    <Link className={cls} to={item.href} aria-current={item.current ? 'page' : undefined}>
      {item.label}
      {children}
    </Link>
  );
}

function Palette({ p, onClose }: { p: P; onClose: () => void }) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const list = p.nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const sh = p.ui.shell;
  return (
    <div className="nn-pal" role="dialog" aria-modal="true" aria-label={sh.commandsTitle}>
      <button
        type="button"
        className="nn-pal__back"
        tabIndex={-1}
        aria-label={sh.menuClose}
        onClick={onClose}
      />
      <div className="nn-pal__box">
        <label className="nn-pal__q">
          <span aria-hidden="true" className="nn-accent">
            ❯
          </span>
          <input
            ref={ref}
            type="search"
            value={q}
            placeholder={sh.commandsSearch}
            aria-label={sh.commandsSearch}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {list.length === 0 ? (
          <p className="nn-dim nn-pal__empty">{sh.commandsEmpty}</p>
        ) : (
          <ul>
            {list.map((c) => {
              const body = (
                <>
                  <span className="nn-pal__l">{c.label}</span>
                  <span className="nn-chip nn-chip--quiet">{c.hint}</span>
                  {c.href ? null : <small className="nn-faint">{sh.notBuilt}</small>}
                </>
              );
              return (
                <li key={c.id}>
                  {c.href ? (
                    <Link to={c.href} onClick={onClose}>
                      {body}
                    </Link>
                  ) : (
                    <span aria-disabled="true" className="nn-pal__off">
                      {body}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function Neon(p: P) {
  const { data, ui, nav, screen } = p;
  const go = useNavigate();
  const [menu, setMenu] = useState(false);
  const [pal, setPal] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const Body = BODIES[screen];
  const head = data.pages[screen];
  const h = nav.header;
  const sh = ui.shell;
  const summary = data.summary;
  const allOn = summary.machinesOnline === summary.machinesTotal;
  const cmd = head.cli;
  const areaHrefs = useMemo(() => nav.areas.map((a) => a.href), [nav.areas]);

  useEffect(() => {
    setMenu(false);
    setPal(false);
  }, [screen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPal((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        setPal(false);
        setMenu(false);
        return;
      }
      if (e.altKey && /^[1-7]$/.test(e.key)) {
        const to = areaHrefs[Number(e.key) - 1];
        if (to) {
          e.preventDefault();
          go(to);
        }
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        const s = document.querySelector<HTMLInputElement>(
          '.c06 main input[type="search"]',
        );
        if (s) {
          e.preventDefault();
          s.focus();
        }
      } else if (e.key === '?') {
        setPal(true);
      } else if (e.key === 'j' || e.key === 'k') {
        const items = Array.from(
          document.querySelectorAll<HTMLElement>('.c06 [data-jk]'),
        );
        if (items.length === 0) return;
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next =
          e.key === 'j' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
        items[next]?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [areaHrefs, go]);

  const primary = primaryOf(p);
  const status = (
    <span className="nn-chip" data-r={allOn ? 'ok' : 'waiting'} data-id="status">
      <span aria-hidden="true">{allOn ? '✓' : '◷'}</span>
      {h.status}
    </span>
  );
  const live = (
    <span className="nn-chip" data-r="note" data-id="live">
      <span className="nn-glyph" data-glow="true" aria-hidden="true">
        ●
      </span>
      {h.live}
    </span>
  );

  return (
    <div className="nn-frame" data-screen={screen}>
      <header className="nn-header">
        <span className="nn-logo">
          <span className="nn-logo__mark" aria-hidden="true">
            ◆
          </span>
          <span className="nn-logo__long">{h.product}</span>
          <span className="nn-logo__short">{ui.product}</span>
        </span>
        <button
          type="button"
          className="nn-menubtn"
          aria-expanded={menu}
          aria-controls="nn-sheet"
          onClick={() => setMenu((o) => !o)}
        >
          {menu ? sh.menuClose : `${sh.menuHere}: ${ui.screens[screen]}`}
          <span aria-hidden="true"> ▾</span>
        </button>
        <span
          className="nn-chips"
          data-hide-status={screen === 'overview' ? 'true' : undefined}
        >
          {screen === 'overview' ? null : status}
          {live}
        </span>
        <span className="nn-header__r">
          <button
            ref={opener}
            type="button"
            className="nn-pill nn-pill--cmd"
            aria-haspopup="dialog"
            aria-label={sh.commands}
            onClick={() => setPal(true)}
          >
            <span className="nn-pill__long">{sh.commands}</span>
            <span className="nn-pill__short" aria-hidden="true">
              ❯
            </span>
            <kbd>{sh.paletteHint}</kbd>
          </button>
          <button type="button" className="nn-pill nn-pill--user" aria-label={h.login}>
            <span aria-hidden="true">◍</span>
            <span className="nn-pill__long">{h.login}</span>
          </button>
        </span>
      </header>
      <div className="nn-horizon" aria-hidden="true" />

      {menu ? (
        <div id="nn-sheet" className="nn-sheet" role="dialog" aria-label={sh.areas}>
          <ul>
            {nav.areas.map((a) => (
              <li key={a.id}>
                <NavEntry item={a} cls="nn-areapill">
                  {null}
                </NavEntry>
                {a.current && a.sub.length > 0 ? (
                  <ul className="nn-sheet__sub" aria-label={nav.subLabel}>
                    {a.sub.map((x) => (
                      <li key={x.id}>
                        <NavEntry item={x} cls="nn-sheet__row" />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
          <Btn onClick={() => setMenu(false)}>{sh.menuClose}</Btn>
        </div>
      ) : null}

      <nav className="nn-areas" aria-label={sh.areas}>
        <ul>
          {nav.areas.map((a, i) => (
            <li key={a.id}>
              <NavEntry item={a} cls="nn-areapill">
                <kbd className="nn-areapill__key" aria-hidden="true">
                  {i + 1}
                </kbd>
              </NavEntry>
            </li>
          ))}
        </ul>
      </nav>

      <main id="screen" tabIndex={-1} className="nn-main">
        <div className="nn-titleline">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="nn-title">
              <ol>
                {nav.trail.map((c, i) => {
                  const last = i === nav.trail.length - 1;
                  return (
                    <li key={`${c.label}-${i}`}>
                      {c.href && !last ? (
                        <Link to={c.href}>{c.label}</Link>
                      ) : last ? (
                        <h1 aria-current="page">{c.label}</h1>
                      ) : (
                        <span>{c.label}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          ) : (
            <h1 className="nn-title">{head.title}</h1>
          )}
          {head.lead ? <p className="nn-lead">{head.lead}</p> : null}
          {primary ? (
            <div
              className="nn-titleline__primary"
              data-fixed={FIXED_PRIMARY.includes(screen) ? 'true' : undefined}
            >
              {primary}
            </div>
          ) : null}
        </div>
        {nav.sub.length > 0 ? (
          <nav className="nn-subs" aria-label={nav.subLabel}>
            <ul>
              {nav.sub.map((x) => (
                <li key={x.id}>
                  <NavEntry item={x} cls="nn-sub" />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <div className="nn-body">
          <Body {...p} />
        </div>
      </main>

      <footer className="nn-dock" aria-label={sh.keys}>
        <ul>
          {nav.keys.map((k) => (
            <li key={k.key} data-k={k.key}>
              <kbd>{k.key}</kbd> <span>{k.label}</span>
            </li>
          ))}
        </ul>
        {cmd ? (
          <span className="nn-dock__cmd">
            <span aria-hidden="true" className="nn-accent">
              ❯
            </span>
            <code title={sh.cli}>{cmd}</code>
            <Btn
              onClick={() => {
                try {
                  void navigator.clipboard?.writeText(cmd);
                } catch {
                  // The clipboard is not available here.
                }
              }}
            >
              {ui.actions.copy}
            </Btn>
          </span>
        ) : null}
      </footer>

      {pal ? (
        <Palette
          p={p}
          onClose={() => {
            setPal(false);
            opener.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}
