// Concept 10, Mission Control (round two, free range): a control room. One status sentence across the top says
// the state of the pool and the one thing to do; under it a wall of telemetry. The seven areas live in a rail
// of numbered keys (a console strip) with the sub-pages of the current area under it; on a tablet the rail
// becomes a band, on a phone one Menu button. All words come from the data (src/data.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import type { Tone } from '../../data.ts';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { Cli, Lamp, Seg } from './parts.tsx';
import { BODIES } from './screens.tsx';

const SEVERITY_ORDER = { problem: 0, 'needs-you': 1, note: 2 } as const;

/** One menu entry: a link when the prototype has the page, an inert item when it does not. */
function NavEntry({ item, index }: { item: NavAreaItem | NavSubItem; index?: number }) {
  const body = (
    <>
      {index === undefined ? null : (
        <span className="c10-key" aria-hidden="true">
          {index}
        </span>
      )}
      <span>{item.label}</span>
    </>
  );
  if (item.href === null)
    return (
      <span className="c10-nav__item" aria-disabled="true">
        {body}
      </span>
    );
  return (
    <Link
      className="c10-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {body}
    </Link>
  );
}

export default function C10(props: LayoutProps) {
  const { data, ui, screen, href, nav } = props;
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const Body = BODIES[screen];
  const sh = ui.shell;
  const head = data.pages[screen];
  const [date, time] = data.asOf.split(' ');

  // The menu and the palette close when the page changes.
  useEffect(() => {
    setMenu(false);
    setPalette(false);
  }, [screen]);

  useEffect(() => {
    if (palette) field.current?.focus();
  }, [palette]);

  // Keyboard first: Ctrl+K and / open the palette, Escape closes it, j and k walk the rows of the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        setPalette((o) => {
          if (o) opener.current?.focus();
          return false;
        });
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        setPalette(true);
      }
      if (e.key === 'j' || e.key === 'k') {
        const rows = Array.from(
          document.querySelectorAll<HTMLElement>('.c10 main [data-row]'),
        );
        const cur = rows.findIndex((r) => r.contains(document.activeElement));
        const next = e.key === 'j' ? cur + 1 : cur - 1;
        const row = rows[Math.max(0, Math.min(rows.length - 1, next))];
        row?.querySelector<HTMLElement>('a, button, input, summary')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shown = useMemo(
    () =>
      nav.commands.filter((c) =>
        c.label.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [nav.commands, query],
  );

  const items = [...data.needsYou];
  const worst = data.findings
    .map((f) => f.severity)
    .sort((a, b) => SEVERITY_ORDER[a] - SEVERITY_ORDER[b])[0];
  const missionTone: Tone =
    worst === 'problem' ? 'problem' : items.length > 0 ? 'warn' : 'ok';
  const missionWord =
    worst === 'problem' ? ui.severity.problem : items.length > 0 ? sh.needsYou : null;
  const first = items[0];
  const rest = items.slice(1);
  const big = screen === 'overview';

  return (
    <div className="c10-frame" data-screen={screen} data-menu={menu}>
      <aside className="c10-rail">
        <div className="c10-rail__top">
          <p className="c10-brand">
            <span aria-hidden="true">◈</span> {nav.header.product}
          </p>
          <button
            type="button"
            className="c10-menubtn"
            aria-expanded={menu}
            aria-controls="c10-nav"
            onClick={() => setMenu((o) => !o)}
          >
            {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
          </button>
        </div>
        <div className="c10-clock" aria-label={data.asOf}>
          <Seg value={time ?? ''} size="m" />
          <span className="c10-clock__date">{date}</span>
        </div>
        <p className="c10-rail__state">
          <Lamp
            tone={
              data.summary.machinesOnline === data.summary.machinesTotal ? 'ok' : 'warn'
            }
          >
            {nav.header.status}
          </Lamp>
          <Lamp tone="ok" pulse>
            {nav.header.live}
          </Lamp>
        </p>
        <div id="c10-nav" className="c10-nav" data-open={menu}>
          <nav aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  <NavEntry item={a} index={i + 1} />
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav className="c10-nav__sub" aria-label={nav.subLabel}>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <NavEntry item={x} />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </aside>

      <div className="c10-main-col">
        <header className="c10-bar">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="c10-trail">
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
          ) : (
            <span className="c10-trail" />
          )}
          <span className="c10-bar__right">
            <button
              ref={opener}
              type="button"
              className="c10-btn"
              aria-expanded={palette}
              aria-controls="c10-palette"
              onClick={() => setPalette((o) => !o)}
            >
              {sh.commands} <kbd>{sh.paletteHint}</kbd>
            </button>
            <button type="button" className="c10-btn c10-user">
              {nav.header.login}
            </button>
          </span>
        </header>

        {palette ? (
          <div
            id="c10-palette"
            className="c10-palette"
            role="dialog"
            aria-label={sh.commandsTitle}
          >
            <label>
              <span className="kit-sr">{sh.commandsSearch}</span>
              <span aria-hidden="true">❯</span>
              <input
                ref={field}
                type="search"
                value={query}
                placeholder={sh.commandsSearch}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {shown.length === 0 ? (
              <p>{sh.commandsEmpty}</p>
            ) : (
              <ul>
                {shown.map((c) => (
                  <li key={c.id}>
                    {c.href ? (
                      <Link to={c.href}>{c.label}</Link>
                    ) : (
                      <span aria-disabled="true">{c.label}</span>
                    )}
                    <small>{c.hint}</small>
                    <code>{c.realPath}</code>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        <main id="screen" tabIndex={-1} className="c10-page">
          <section
            className="c10-caution"
            data-tone={missionTone}
            data-big={big}
            aria-labelledby="c10-caution"
          >
            <div className="c10-caution__lamp">
              <Lamp tone={missionTone} pulse={missionTone !== 'ok'} big>
                {missionWord ?? nav.header.status}
              </Lamp>
              {items.length > 0 ? <Seg value={String(items.length)} size="m" /> : null}
            </div>
            <div className="c10-caution__text">
              <h2 id="c10-caution" className="c10-caution__title">
                {first ? first.text : ui.empty.needsYou}
              </h2>
              {rest.map((r) => (
                <p key={r.id} className="c10-caution__more">
                  <span aria-hidden="true">▸</span> {r.text}{' '}
                  <Link to={href(r.screen)}>{r.action}</Link>
                </p>
              ))}
            </div>
            {first ? (
              <Link
                className="c10-btn c10-caution__act"
                data-primary
                to={href(first.screen)}
              >
                {first.action}
              </Link>
            ) : null}
          </section>

          <div className="c10-title">
            <h1>{head.title}</h1>
            {head.lead ? <p>{head.lead}</p> : null}
            <Cli cli={head.cli} label={sh.cli} />
          </div>

          <Body
            data={data}
            ui={ui}
            href={href}
            go={props.go}
            wizardHref={props.wizardHref}
            wizardState={props.wizardState}
            graph={props.graph}
            useGraphClock={props.useGraphClock}
          />
        </main>

        <footer className="c10-foot">
          <ul aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> {k.label}
              </li>
            ))}
            <li>
              <kbd>{sh.paletteHint}</kbd> {sh.commands}
            </li>
          </ul>
          <p>
            {ui.asOfLabel} {data.asOf}
          </p>
        </footer>
      </div>
    </div>
  );
}
