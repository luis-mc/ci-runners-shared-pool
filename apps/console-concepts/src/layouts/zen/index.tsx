// Zen: the console as one quiet column of text. What needs you is written out, everything that is well folds to a
// single line, and one warm colour marks the only things worth a look. See design/zen.md.
import '@fontsource-variable/jetbrains-mono';
import './zen.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import {
  AddMachine,
  Repositories,
  RunScreen,
  RunnerScreen,
  Suggestions,
  Ux,
} from './screens2.tsx';
import { Jobs, MachineScreen, Machines, Overview, PoolScreen } from './screens1.tsx';

const BODIES = {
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
} as const;

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
};

/** A menu entry: a link when the prototype has the page, an inert word (aria-disabled) when it does not. */
function Item({
  item,
  className,
}: {
  item: NavAreaItem | NavSubItem;
  className?: string;
}) {
  if (item.href === null)
    return (
      <span className={className} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className={className}
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.current ? (
        <span className="zen-here" aria-hidden="true">
          ›{' '}
        </span>
      ) : null}
      {item.label}
    </Link>
  );
}

export default function Layout(props: LayoutProps) {
  const { nav, ui, data, screen, href } = props;
  const go = useNavigate();
  const [menu, setMenu] = useState(false);
  const [cmd, setCmd] = useState<null | 'commands' | 'keys'>(null);
  const [text, setText] = useState('');
  const [stuck, setStuck] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const Body = BODIES[screen];
  const h = nav.header;

  useEffect(() => {
    setMenu(false);
    setCmd(null);
    setText('');
  }, [screen]);

  // The prompt line shows a hairline only while content scrolls beneath it.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setStuck(!e!.isIntersecting), {
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (cmd) input.current?.focus();
  }, [cmd]);

  // Keys: `/` and Ctrl+K open the command line, `?` lists the keys, `Esc` gives the path back, j and k walk the
  // section lines, → opens and ← closes the line in focus.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCmd(null);
        setMenu(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmd('commands');
        return;
      }
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        setCmd('commands');
      } else if (e.key === '?') {
        e.preventDefault();
        setCmd('keys');
      } else if (e.key === 'j' || e.key === 'k') {
        const lines = [
          ...document.querySelectorAll<HTMLElement>('[data-zen-line]'),
        ].filter((x) => x.offsetParent !== null);
        if (lines.length === 0) return;
        const at = lines.indexOf(document.activeElement as HTMLElement);
        const to =
          e.key === 'j'
            ? Math.min(lines.length - 1, at + 1)
            : Math.max(0, at < 0 ? 0 : at - 1);
        lines[to]?.focus();
        lines[to]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const a = document.activeElement as HTMLElement | null;
        if (a?.matches('button[data-zen-line][aria-expanded]')) {
          const open = a.getAttribute('aria-expanded') === 'true';
          if ((e.key === 'ArrowRight') !== open) a.click();
        }
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const path: ReactNode[] = [];
  const words =
    nav.trail.length > 0
      ? nav.trail
      : nav.sub.filter((s) => s.current).map((s) => ({ label: s.label, href: s.href }));
  const extra =
    screen === 'run' || screen === 'runner'
      ? [{ label: ui.screens[screen], href: null }]
      : [];
  [{ label: nav.area.label, href: nav.area.href }, ...words, ...extra].forEach(
    (c, i, all) => {
      const last = i === all.length - 1;
      path.push(
        c.href && !last ? (
          <Link key={`${c.label}-${i}`} to={c.href} className="zen-path__w">
            {c.label}
          </Link>
        ) : (
          <span
            key={`${c.label}-${i}`}
            className="zen-path__w"
            aria-current={last ? 'page' : undefined}
          >
            {c.label}
          </span>
        ),
      );
    },
  );

  const q = text.trim().toLowerCase();
  const commands = nav.commands.filter((c) => c.label.toLowerCase().includes(q));
  const firstLink = commands.find((c) => c.href);

  const sheet =
    cmd === null ? null : (
      <div className="zen-sheet" role="dialog" aria-label={ui.shell.commandsTitle}>
        <div className="zen-sheet__in">
          <div className="zen-sheet__top">
            <span className="zen-prompt__g" aria-hidden="true">
              ❯
            </span>
            <input
              ref={input}
              type="text"
              value={text}
              aria-label={ui.shell.commandsSearch}
              placeholder={ui.shell.commandsSearch}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && firstLink?.href) go(firstLink.href);
              }}
            />
            <button type="button" className="ztext" onClick={() => setCmd(null)}>
              {ui.shell.menuClose}
            </button>
          </div>
          {cmd === 'keys' ? (
            <ul className="zen-sheet__list" aria-label={ui.shell.keys}>
              {nav.keys.map((k) => (
                <li key={k.key}>
                  <kbd>{k.key}</kbd> <span>{k.label}</span>
                </li>
              ))}
            </ul>
          ) : commands.length === 0 ? (
            <p className="zen-sheet__none">{ui.shell.commandsEmpty}</p>
          ) : (
            <ul className="zen-sheet__list">
              {commands.map((c) => (
                <li key={c.id}>
                  {c.href ? (
                    <Link to={c.href}>
                      {c.label} <small>{c.hint}</small>
                    </Link>
                  ) : (
                    <span aria-disabled="true">
                      {c.label} <small>{c.hint}</small>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );

  const status = (
    <>
      <span className="zen-top__ok">
        <span aria-hidden="true">✓</span>
        <span className="zen-w"> {h.status}</span>
      </span>
      <span className="zen-top__live">
        <span className="zen-dot" aria-hidden="true">
          ●
        </span>
        <span className="zen-w"> {h.live}</span>
      </span>
    </>
  );

  return (
    <div className="zen-app">
      <header className="zen-top">
        <Link to={href('overview')} className="zen-top__brand">
          <span className="zen-top__full">{h.product}</span>
          <span className="zen-top__short">{ui.product}</span>
        </Link>
        <nav className="zen-areas" aria-label={ui.shell.areas}>
          <ul>
            {nav.areas.map((a) => (
              <li key={a.id}>
                <Item item={a} />
              </li>
            ))}
          </ul>
        </nav>
        <div className="zen-top__state">{status}</div>
        <span className="zen-top__user">{h.login}</span>
        <button
          type="button"
          className="zen-top__menu ztext"
          aria-expanded={menu}
          aria-controls="zen-menu"
          onClick={() => setMenu(true)}
        >
          {ui.shell.menuHere}
        </button>
      </header>
      {menu ? (
        <div className="zen-menu" id="zen-menu" role="dialog" aria-label={ui.shell.areas}>
          <div className="zen-menu__in">
            <button
              type="button"
              className="ztext zen-menu__close"
              onClick={() => setMenu(false)}
            >
              {ui.shell.menuClose}
            </button>
            <nav aria-label={ui.shell.areas}>
              <ul className="zen-menu__areas">
                {nav.areas.map((a) => (
                  <li key={a.id}>
                    <Item item={a} />
                    {a.current && a.sub.length > 0 ? (
                      <ul className="zen-menu__sub" aria-label={nav.subLabel}>
                        {a.sub.map((s) => (
                          <li key={s.id}>
                            <Item item={s} />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </nav>
            <p className="zen-menu__state">{status}</p>
            <p className="zen-menu__user">{h.login}</p>
            <ul className="zen-keys" aria-label={ui.shell.keys}>
              {nav.keys.map((k) => (
                <li key={k.key}>
                  <kbd>{k.key}</kbd> {k.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <div className="zen-col" data-screen={screen}>
        {nav.sub.length > 0 ? (
          <nav className="zen-sub" aria-label={nav.subLabel}>
            <ul>
              {nav.sub.map((s) => (
                <li key={s.id}>
                  <Item item={s} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <div ref={sentinel} className="zen-sentinel" aria-hidden="true" />
        <div className="zen-prompt" data-stuck={stuck}>
          <nav className="zen-path" aria-label={ui.shell.youAreHere}>
            <span className="zen-prompt__g" aria-hidden="true">
              ❯
            </span>
            <span className="zen-path__w">{ui.product}</span>
            {path}
          </nav>
          <button
            type="button"
            className="zen-prompt__hit"
            aria-label={ui.shell.commands}
            aria-expanded={cmd !== null}
            onClick={() => setCmd('commands')}
          >
            <span className="zen-caret" aria-hidden="true">
              ▍
            </span>
          </button>
          <button
            type="button"
            className="zen-prompt__key"
            onClick={() => setCmd('commands')}
          >
            <kbd>{ui.shell.paletteHint}</kbd>
          </button>
          {sheet}
        </div>
        <main className="zen-main" key={screen}>
          <Body {...props} />
        </main>
        <footer className="zen-foot">
          <ul className="zen-keys" aria-label={ui.shell.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> {k.label}
              </li>
            ))}
          </ul>
          <p>
            {ui.asOfLabel} {data.asOf}
          </p>
        </footer>
      </div>
    </div>
  );
}
