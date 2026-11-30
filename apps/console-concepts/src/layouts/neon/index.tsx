// Neon (round three b, LOOK80, design/neon.md): a night street of signs. Violet-black, and every live thing is a lit
// tube with its own colour and halo; what runs right now breathes. One horizon line under the header is the signature.
// Every word comes from `ui` and the page data (src/data.ts, src/pages.ts); every colour from the --t-* variables.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './style.css';
import './screens.css';
import './end.css';
import type { AppScreenId, NavAreaItem, NavSubItem } from '../../screens.ts';
import { usePrefs } from '../../kit/theme.tsx';
import { Btn, CmdChip, StateChip, type P } from './parts.tsx';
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

const BODIES: Record<AppScreenId, (p: P & { once: boolean }) => ReactNode> = {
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

/** Screens whose one tube button acts on the page: at the right of the title line, in flow above the key hints on a phone. */
const TUBE_PRIMARY: readonly AppScreenId[] = ['machines', 'suggestions'];

// The tube text needs each of its three stops at 4.5 to 1 on the surface under it; a theme that fails falls back to
// flat text (design/neon.md, section 7). The three variables are read once at start and again when the theme changes.
const lum = (hex: string): number | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m || !m[1]) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (ch[0] ?? 0) + 0.7152 * (ch[1] ?? 0) + 0.0722 * (ch[2] ?? 0);
};
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
function tubeReads(el: HTMLElement): boolean {
  const cs = getComputedStyle(el);
  const v = (k: string) => lum(cs.getPropertyValue(`--t-${k}`));
  const stops = [v('accent'), v('info'), v('note')];
  const grounds = [v('bg-0'), v('bg-1')];
  if (stops.some((x) => x === null) || grounds.some((x) => x === null)) return true;
  return stops.every((s) => grounds.every((g) => ratio(s ?? 0, g ?? 0) >= 4.5));
}

// The sentence strikes and the tiles light up once per page load, not each time a person comes back to the screen.
let struck = false;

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
                  <kbd>{c.hint}</kbd>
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
  const prefs = usePrefs();
  const [menu, setMenu] = useState(false);
  const [pal, setPal] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const Body = BODIES[screen];
  const head = data.pages[screen];
  const h = nav.header;
  const sh = ui.shell;
  const summary = data.summary;
  const allOn = summary.machinesOnline === summary.machinesTotal;
  const cmd = head.cli;
  const areaHrefs = useMemo(() => nav.areas.map((a) => a.href), [nav.areas]);
  // The first draw of this page load strikes; later visits to a screen come up lit.
  const [once] = useState(() => {
    const first = !struck;
    struck = true;
    return first;
  });

  useEffect(() => {
    setMenu(false);
    setPal(false);
  }, [screen]);

  useEffect(() => {
    const root = frame.current?.closest<HTMLElement>('.c06');
    if (!root || !frame.current) return;
    const id = requestAnimationFrame(() => {
      if (frame.current)
        root.dataset['tube'] = tubeReads(frame.current) ? 'tube' : 'flat';
    });
    return () => cancelAnimationFrame(id);
  }, [prefs.theme, p.mode]);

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
  const tube = TUBE_PRIMARY.includes(screen);
  const onOverview = screen === 'overview';
  const crumbs = nav.trail.slice(0, -1);
  const title =
    nav.trail.length > 0 ? nav.trail[nav.trail.length - 1]?.label : head.title;

  return (
    <div
      ref={frame}
      className="nn-frame"
      data-screen={screen}
      data-once={once ? 'true' : undefined}
      data-pal={pal ? 'true' : undefined}
    >
      <header className="nn-header">
        <span className="nn-logo">
          <span className="nn-tubeglyph" aria-hidden="true">
            ◆
          </span>
          <span className="nn-logo__name nn-tube">{h.product}</span>
        </span>
        <span className="nn-chips">
          {onOverview ? null : (
            <StateChip role={allOn ? 'ok' : 'waiting'} glyph={allOn ? '✓' : '◷'}>
              {h.status}
            </StateChip>
          )}
          {onOverview ? null : (
            <StateChip role="note" glyph="●" live>
              {h.live}
            </StateChip>
          )}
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
            <span>{sh.commands}</span>
            <kbd>{sh.paletteHint}</kbd>
          </button>
          <button type="button" className="nn-pill nn-pill--user" aria-label={h.login}>
            <span aria-hidden="true">◍</span>
            <span>{h.login}</span>
          </button>
        </span>
      </header>
      <div className="nn-horizon" aria-hidden="true" />

      <div className="nn-menubar">
        <button
          type="button"
          className="nn-key nn-menubtn"
          aria-expanded={menu}
          aria-controls="nn-sheet"
          onClick={() => setMenu((o) => !o)}
        >
          <span>
            <span aria-hidden="true">☰ </span>
            {menu ? sh.menuClose : `${sh.menuHere}: ${ui.screens[screen]}`}
          </span>
          <span aria-hidden="true">{menu ? '▴' : '▾'}</span>
        </button>
      </div>
      {menu ? (
        <div id="nn-sheet" className="nn-sheet" role="group" aria-label={sh.areas}>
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
          {crumbs.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="nn-trail">
              <ol>
                {crumbs.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {c.href ? <Link to={c.href}>{c.label}</Link> : <span>{c.label}</span>}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <div className="nn-titleline__row">
            <h1 className="nn-title nn-tube">{title}</h1>
            <CmdChip cli={cmd} label={sh.cli} />
            {screen === 'add-machine' ? (
              <span className="nn-titleline__side">
                <Link className="nn-btn nn-btn--text" to={p.href('machines')}>
                  <span aria-hidden="true">‹</span> {ui.actions.back}
                </Link>
              </span>
            ) : null}
            {primary && !tube ? (
              <span className="nn-titleline__side">{primary}</span>
            ) : null}
            {primary && tube ? (
              <div className="nn-titleline__primary">{primary}</div>
            ) : null}
          </div>
          {head.lead ? <p className="nn-lead">{head.lead}</p> : null}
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
          <Body {...p} once={once} />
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
