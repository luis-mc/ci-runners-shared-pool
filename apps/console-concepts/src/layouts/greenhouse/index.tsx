// Greenhouse: the pool as a greenhouse bench. Every machine is a planter, every runner a plant, a job is the plant
// growing and blooming, waiting work is a seed in a tray, and each plant carries a tag with the real state word.
// The picture never speaks: every word comes from data.ts. See design/greenhouse.md.
import '@fontsource-variable/jetbrains-mono';
import './greenhouse.css';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { DetailPane, DetailProvider, useDetail } from './detail.tsx';
import {
  Jobs,
  MachineScreen,
  Machines,
  Overview,
  PoolScreen,
  Repositories,
  RunScreen,
  RunnerScreen,
  Suggestions,
} from './screens.tsx';
import { AddMachine } from './wizard.tsx';
import { Ux } from './ux.tsx';

const BODIES: Record<LayoutProps['screen'], (p: LayoutProps) => ReactElement> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: Jobs,
  repositories: Repositories,
  suggestions: Suggestions,
  'add-machine': AddMachine,
  ux: Ux,
  run: RunScreen,
  runner: RunnerScreen,
};

/** Screens that draw their own head (the name of the machine, the run key, the runner). */
const OWN_HEAD = new Set<LayoutProps['screen']>(['machine', 'run', 'runner']);
/** Screens of the Pool class: the detail pane is always open at 1920 px. */
const POOL_SCREENS = new Set<LayoutProps['screen']>(['pool', 'jobs', 'run', 'runner']);

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
};

/** A menu entry: a link when the prototype has the page, an inert word (aria-disabled) when it does not. */
function Entry({
  item,
  className,
  title,
  children,
}: {
  item: NavAreaItem | NavSubItem;
  className: string;
  title: string;
  children: React.ReactNode;
}) {
  if (item.href === null)
    return (
      <span className={className} aria-disabled="true" title={title}>
        {children}
      </span>
    );
  return (
    <Link
      className={className}
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {children}
    </Link>
  );
}

function Frame(props: LayoutProps) {
  const { data, ui, nav, screen } = props;
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const rootRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const detail = useDetail();
  const Body = BODIES[screen];

  // The review bar floats over the foot of the window; the ground bar rides above it.
  useEffect(() => {
    const root = rootRef.current;
    const bar = document.querySelector<HTMLElement>('.shell-bar');
    if (!root || !bar) return;
    const set = () => {
      const r = bar.getBoundingClientRect();
      root.style.setProperty(
        '--gh-review',
        `${Math.max(0, window.innerHeight - r.top)}px`,
      );
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    window.addEventListener('resize', set);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', set);
    };
  }, []);

  useEffect(() => {
    setMenu(false);
    setPalette(false);
    setQuery('');
    detail.hide();
  }, [screen, props.wizardState]);

  const openPalette = useCallback(() => setPalette(true), []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPalette(false);
        setMenu(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.key === '/' && !typing(e.target) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const crumbs =
    nav.trail.length > 0
      ? nav.trail
      : [
          { label: nav.area.label, href: nav.area.href },
          ...nav.sub
            .filter((s) => s.current)
            .map((s) => ({ label: s.label, href: null as string | null })),
        ];
  const here = crumbs[crumbs.length - 1]?.label ?? nav.area.label;
  const needs = data.needsYou.length;
  const q = query.trim().toLowerCase();
  const commands = nav.commands.filter((c) => !q || c.label.toLowerCase().includes(q));
  const cli = head.cli;
  const pooly = POOL_SCREENS.has(screen);

  const copy = () => {
    if (!cli) return;
    try {
      void navigator.clipboard?.writeText(cli);
    } catch {
      /* the clipboard may be blocked in a preview */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div
      ref={rootRef}
      className="gh-frame"
      data-detail={detail.item ? 'open' : 'closed'}
      data-pool={pooly ? 'true' : 'false'}
    >
      <header className="gh-top">
        <span className="gh-top__product">
          <span className="gh-top__long">{h.product}</span>
          <span className="gh-top__short">{ui.product}</span>
        </span>
        <span className="gh-top__status">{h.status}</span>
        <span className="gh-top__live">
          <span aria-hidden="true">●</span>
          <span className="gh-top__livewords"> {h.live}</span>
        </span>
        <button
          type="button"
          className="gh-btn gh-top__cmd"
          aria-expanded={palette}
          aria-controls="gh-palette"
          onClick={() => setPalette((o) => !o)}
        >
          {sh.commands} <kbd className="gh-key">{sh.paletteHint}</kbd>
        </button>
        <span className="gh-top__user">
          <span className="gh-top__login">{h.login}</span>
          <span className="gh-top__initial" aria-hidden="true">
            {h.login.slice(0, 1)}
          </span>
        </span>
      </header>

      <nav
        id="gh-trellis"
        className="gh-trellis"
        aria-label={sh.areas}
        data-open={menu ? 'true' : 'false'}
      >
        <ul className="gh-areas">
          {nav.areas.map((a) => (
            <li
              key={a.id}
              className="gh-area"
              data-current={a.current ? 'true' : 'false'}
            >
              <Entry item={a} className="gh-node" title={sh.notBuilt}>
                <span className="gh-node__dot" aria-hidden="true">
                  {a.current ? '●' : '○'}
                </span>
                {a.label}
              </Entry>
              {a.sub.length > 0 ? (
                <ul className="gh-twigs" aria-label={a.label}>
                  {a.sub.map((s, i) => (
                    <li key={s.id}>
                      <Entry item={s} className="gh-twig" title={sh.notBuilt}>
                        <span className="gh-twig__mark" aria-hidden="true">
                          {i === a.sub.length - 1 ? '└─' : '├─'}
                        </span>
                        <span className="gh-twig__leaf" aria-hidden="true">
                          {s.current ? '▸' : ' '}
                        </span>
                        {s.label}
                      </Entry>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </nav>

      <main id="screen" tabIndex={-1} className="gh-main">
        {/* The prompt is the breadcrumb and the command line: pressing it opens the palette in place. */}
        <div
          className="gh-prompt"
          onClick={(e) => {
            if (!(e.target as HTMLElement).closest('a')) openPalette();
          }}
        >
          <span className="gh-prompt__crsp">{ui.product}</span>
          <span className="gh-prompt__arrow" aria-hidden="true">
            ❯
          </span>
          <nav aria-label={sh.youAreHere}>
            <ol>
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`}>
                  {c.href ? (
                    <Link to={c.href}>{c.label}</Link>
                  ) : (
                    <span aria-current={i === crumbs.length - 1 ? 'page' : undefined}>
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <button
            type="button"
            className="gh-prompt__caret"
            aria-expanded={palette}
            aria-controls="gh-palette"
            aria-label={sh.commandsTitle}
            onClick={openPalette}
          >
            ▌
          </button>
        </div>
        {palette ? (
          <div
            id="gh-palette"
            className="gh-palette"
            role="dialog"
            aria-label={sh.commandsTitle}
          >
            <input
              className="gh-input"
              type="search"
              autoFocus
              value={query}
              placeholder={sh.commandsSearch}
              aria-label={sh.commandsSearch}
              onChange={(e) => setQuery(e.target.value)}
            />
            {commands.length === 0 ? (
              <p className="gh-quiet">{sh.commandsEmpty}</p>
            ) : (
              <ul>
                {commands.map((c) => (
                  <li key={c.id}>
                    {c.href ? (
                      <Link to={c.href} onClick={() => setPalette(false)}>
                        {c.label}
                      </Link>
                    ) : (
                      <span aria-disabled="true" title={sh.notBuilt}>
                        {c.label}
                      </span>
                    )}
                    <small>{c.hint}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
        <div className="gh-page">
          {OWN_HEAD.has(screen) ? null : (
            <>
              <h1 className="gh-title">{head.title}</h1>
              {head.lead ? <p className="gh-lead">{head.lead}</p> : null}
            </>
          )}
          <Body {...props} />
        </div>
      </main>

      <DetailPane ui={ui} always={pooly} />

      <footer className="gh-ground">
        <button
          type="button"
          className="gh-btn gh-ground__menu"
          aria-expanded={menu}
          aria-controls="gh-trellis"
          onClick={() => setMenu((o) => !o)}
        >
          {menu ? sh.menuClose : sh.menuHere}
        </button>
        <ul className="gh-ground__keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd className="gh-key">{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
        <button type="button" className="gh-ground__here" onClick={openPalette}>
          <span aria-hidden="true">❯ </span>
          {here}
        </button>
        {cli ? (
          <span className="gh-ground__cli">
            <code>{cli}</code>
            <button type="button" className="gh-btn" onClick={copy}>
              {ui.actions.copy}
              {copied ? ' ✓' : ''}
            </button>
          </span>
        ) : null}
        <Link
          className="gh-ground__needs"
          to={nav.areas[0]?.href ?? '#'}
          aria-label={`${sh.needsYou} ${needs}`}
        >
          <span aria-hidden="true">◷ </span>
          {needs}
        </Link>
      </footer>
    </div>
  );
}

export default function Layout(props: LayoutProps) {
  return (
    <DetailProvider>
      <Frame {...props} />
    </DetailProvider>
  );
}
