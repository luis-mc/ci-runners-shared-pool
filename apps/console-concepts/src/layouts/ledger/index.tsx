// Ledger: the pool printed on a thermal receipt roll. Two materials, the counter and the paper; a slip is a section
// and a stamp is its worst state. Design: design/ledger.md. Every colour comes from the --t-* variables.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LayoutProps } from '../../screens.ts';
import './style.css';
import { Btn, Ctx, Rule, type LedgerCtx, type Pin } from './paper.tsx';
import { AddMachine } from './wizard.tsx';
import { JobsScreen, PoolScreen, RunScreen, RunnerScreen } from './pool.tsx';
import {
  MachineScreen,
  Machines,
  Overview,
  Repositories,
  Suggestions,
} from './screens.tsx';
import { Ux } from './ux.tsx';

const BODIES: Record<LayoutProps['screen'], () => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: Repositories,
  suggestions: Suggestions,
  'add-machine': AddMachine,
  ux: Ux,
  run: RunScreen,
  runner: RunnerScreen,
};

export default function Layout(props: LayoutProps) {
  const { data, ui, nav, screen, href } = props;
  const sh = ui.shell;
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [cmd, setCmd] = useState('');
  const [pinned, pin] = useState<Pin | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const Body = BODIES[screen];
  const ctx = useMemo<LedgerCtx>(
    () => ({ props, time: data.asOf.slice(-5), pinned, pin }),
    [props, data.asOf, pinned],
  );

  // A new screen starts with nothing pinned and the sheets closed.
  useEffect(() => {
    pin(null);
    setMenu(false);
    setPalette(false);
  }, [screen]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = /^(input|textarea|select)$/i.test((e.target as HTMLElement).tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === 'Escape') {
        setPalette(false);
        setMenu(false);
        pin(null);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const q = cmd.trim().toLowerCase();
  const found = nav.commands.filter((c) => !q || c.label.toLowerCase().includes(q));
  const machine = q ? data.machines.find((m) => m.name.toLowerCase() === q) : undefined;
  const needs = data.needsYou.length;
  const cli = data.pages[screen].cli;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (machine) {
      props.go('machine');
      setCmd('');
      return;
    }
    const hit = found.find((c) => c.href);
    if (hit?.href && q) {
      props.go(
        (Object.keys(data.nav.places) as LayoutProps['screen'][]).find(
          (s) => href(s) === hit.href,
        ) ?? 'overview',
      );
      setCmd('');
      setPalette(false);
    } else setPalette(true);
  };

  const Cap = ({ a, i }: { a: (typeof nav.areas)[number]; i: number }) => {
    const body = (
      <>
        <small aria-hidden="true">{i + 1}</small> {a.label}
      </>
    );
    return a.href ? (
      <Link
        className="lg-cap"
        to={a.href}
        aria-current={a.current ? 'page' : undefined}
        onClick={() => setMenu(false)}
      >
        {body}
      </Link>
    ) : (
      <span className="lg-cap" aria-disabled="true" title={sh.notBuilt}>
        {body}
      </span>
    );
  };

  return (
    <Ctx.Provider value={ctx}>
      <div className="ledger" data-screen={screen} data-spike={pinned ? '' : undefined}>
        <header className="lg-head">
          <span className="lg-head__product">
            <span className="lg-long">{nav.header.product}</span>
            <span className="lg-short">{ui.product}</span>
          </span>
          <span className="lg-head__state">
            <span aria-hidden="true">◷</span> {nav.header.status}
          </span>
          <span className="lg-head__live">
            <span aria-hidden="true">●</span>{' '}
            <span className="lg-long">{nav.header.live}</span>
          </span>
          <button
            type="button"
            className="lg-head__cmd"
            aria-expanded={palette}
            aria-controls="lg-palette"
            onClick={() => setPalette((o) => !o)}
          >
            {sh.commands} <kbd>{sh.paletteHint}</kbd>
          </button>
          <span className="lg-head__user">
            <span className="lg-long">{nav.header.login}</span>
            <span className="lg-short" aria-label={nav.header.login}>
              {nav.header.login.slice(0, 1)}
            </span>
          </span>
        </header>
        <nav className="lg-keyrow" aria-label={sh.areas}>
          {nav.areas.map((a, i) => (
            <Cap key={a.id} a={a} i={i} />
          ))}
        </nav>
        {nav.sub.length > 0 ? (
          <nav className="lg-tabrow" aria-label={nav.subLabel}>
            {nav.sub.map((x) =>
              x.href ? (
                <Link
                  key={x.id}
                  className="lg-itab"
                  to={x.href}
                  aria-current={x.current ? 'page' : undefined}
                >
                  {x.label}
                </Link>
              ) : (
                <span
                  key={x.id}
                  className="lg-itab"
                  aria-disabled="true"
                  title={sh.notBuilt}
                >
                  {x.label}
                </span>
              ),
            )}
          </nav>
        ) : null}

        {palette ? (
          <section
            id="lg-palette"
            className="lg-sheet lg-sheet--palette"
            aria-label={sh.commandsTitle}
          >
            <p className="lg-detail">{sh.commandsSearch}</p>
            {found.length === 0 ? (
              <p>{sh.commandsEmpty}</p>
            ) : (
              <ul className="lg-items">
                {found.map((c) => (
                  <li key={c.id} className="lg-item" data-dim={c.href ? undefined : ''}>
                    {c.href ? (
                      <Link
                        className="lg-item__t"
                        to={c.href}
                        onClick={() => setPalette(false)}
                      >
                        <span className="lg-row">
                          <span className="lg-row__name">{c.label}</span>
                          <i className="lg-lead" aria-hidden="true" />
                          <span className="lg-row__val">{c.hint}</span>
                        </span>
                      </Link>
                    ) : (
                      <span
                        className="lg-item__t"
                        aria-disabled="true"
                        title={sh.notBuilt}
                      >
                        <span className="lg-row">
                          <span className="lg-row__name">{c.label}</span>
                          <i className="lg-lead" aria-hidden="true" />
                          <span className="lg-row__val">{c.hint}</span>
                        </span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {menu ? (
          <section className="lg-sheet lg-sheet--menu" aria-label={sh.areas}>
            <Btn onClick={() => setMenu(false)}>{sh.menuClose}</Btn>
            <Rule />
            <ul className="lg-menu">
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  <Cap a={a} i={i} />
                  {a.sub.length > 0 ? (
                    <ul>
                      {a.sub.map((x) => (
                        <li key={x.id}>
                          {x.href ? (
                            <Link
                              to={x.href}
                              aria-current={x.current ? 'page' : undefined}
                              onClick={() => setMenu(false)}
                            >
                              {x.label}
                            </Link>
                          ) : (
                            <span aria-disabled="true" title={sh.notBuilt}>
                              {x.label}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            <Rule />
            <ul className="lg-menu">
              {nav.commands
                .filter((c) => c.hint !== nav.commands[0]?.hint)
                .map((c) => (
                  <li key={c.id}>
                    {c.href ? (
                      <Link className="lg-cap" to={c.href} onClick={() => setMenu(false)}>
                        {c.label}
                      </Link>
                    ) : (
                      <span className="lg-cap" aria-disabled="true" title={sh.notBuilt}>
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ) : null}

        <main id="screen" tabIndex={-1} className="lg-counter">
          <Body />
          <div className="lg-end" aria-hidden="true" />
        </main>

        {pinned ? (
          <aside className="lg-spike" aria-label={ui.graph.pane.title}>
            <span className="lg-spike__pin" aria-hidden="true">
              ●
            </span>
            <h2>{pinned.title}</h2>
            <Rule />
            <dl>
              {pinned.lines.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="lg-actions">
              {pinned.open ? <Btn to={pinned.open.to}>{pinned.open.label}</Btn> : null}
              <Btn onClick={() => pin(null)}>{ui.graph.pane.close}</Btn>
            </div>
          </aside>
        ) : null}

        <footer className="lg-display">
          <button
            type="button"
            className="lg-display__menu"
            aria-expanded={menu}
            onClick={() => setMenu((o) => !o)}
          >
            {sh.menuHere}
          </button>
          <form className="lg-display__cmd" onSubmit={submit}>
            <label>
              <span className="lg-sr">{sh.commandsSearch}</span>
              <span className="lg-prompt" aria-hidden="true">
                {ui.product}&gt;
              </span>
              <input
                ref={input}
                type="text"
                value={cmd}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setCmd(e.target.value)}
                onFocus={() => undefined}
              />
              <span className="lg-caret" aria-hidden="true">
                ▌
              </span>
            </label>
          </form>
          {cli ? (
            <code className="lg-display__cli" title={sh.cli}>
              {cli}
            </code>
          ) : null}
          <ul className="lg-display__keys" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> {k.label}
              </li>
            ))}
          </ul>
          <Link className="lg-display__needs" to={href('overview')}>
            <span aria-hidden="true">◷</span> {sh.needsYou} {needs}
          </Link>
        </footer>
      </div>
    </Ctx.Provider>
  );
}
