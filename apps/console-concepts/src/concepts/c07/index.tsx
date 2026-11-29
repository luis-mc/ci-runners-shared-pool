// Concept 07 "Monitor" (round two): a system monitor you can click. btop-style frames, block meters with a colour
// ramp, hotkey letters in every menu item and button, a footer key legend, one-screen dashboards.
import './style.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { BODIES } from './screens.tsx';
import { Lamp, Meter, Pips, assignKeys, hot } from './parts.tsx';

function NavEntry({
  item,
  k,
  notBuilt,
}: {
  item: NavAreaItem | NavSubItem;
  k: Map<string, string>;
  notBuilt: string;
}) {
  const h = hot(item.label, k);
  if (item.href === null)
    return (
      <span className="c07-nav__item" aria-disabled="true" title={notBuilt}>
        {h.node}
      </span>
    );
  return (
    <Link
      className="c07-nav__item"
      to={item.href}
      aria-label={item.label}
      aria-current={item.current ? 'page' : undefined}
    >
      {h.node}
    </Link>
  );
}

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');

export default function C07(props: ConceptProps) {
  const { data, ui, screen, href, nav } = props;
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const Body = BODIES[screen];
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const sum = data.summary;

  const areaKeys = useMemo(() => assignKeys(nav.areas.map((a) => a.label)), [nav.areas]);
  const subKeys = useMemo(() => assignKeys(nav.sub.map((a) => a.label)), [nav.sub]);

  // Close the menu and the palette when the screen changes.
  useEffect(() => {
    setMenu(false);
    setPalette(false);
  }, [screen]);

  useEffect(() => {
    if (palette) searchRef.current?.focus();
  }, [palette]);

  // Keys: Ctrl+K palette, a letter opens an area, Shift+letter a sub-page, Alt+letter presses a button,
  // / searches, j and k move between rows, Escape closes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.key === 'Escape') {
        setPalette(false);
        setMenu(false);
        return;
      }
      if (typing(e.target)) return;
      const letter = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : '';
      if (e.altKey && letter && !e.ctrlKey && !e.metaKey) {
        const el = document.querySelector<HTMLElement>(
          `.c07 main [data-hk="${letter}"]:not(:disabled)`,
        );
        if (el) {
          e.preventDefault();
          el.click();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        const el = document.querySelector<HTMLInputElement>(
          '.c07 main input[type="search"]',
        );
        if (el) {
          e.preventDefault();
          el.focus();
        }
        return;
      }
      if (e.key === 'j' || e.key === 'k') {
        const all = Array.from(
          document.querySelectorAll<HTMLElement>('.c07 main [data-nav]'),
        );
        if (all.length === 0) return;
        const at = all.indexOf(document.activeElement as HTMLElement);
        const next =
          e.key === 'j'
            ? Math.min(all.length - 1, at + 1)
            : Math.max(0, at < 0 ? 0 : at - 1);
        all[next]?.focus();
        return;
      }
      if (!letter) return;
      if (e.shiftKey) {
        const item = nav.sub.find((s) => subKeys.get(s.label) === letter);
        if (item?.href) navigate(item.href);
      } else {
        const item = nav.areas.find((a) => areaKeys.get(a.label) === letter);
        if (item?.href) navigate(item.href);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav, areaKeys, subKeys, navigate]);

  const commands = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="c07">
      <a className="kit-skip" href="#screen">
        {ui.review.skip}
      </a>
      <header className="c07-top">
        <div className="c07-top__row">
          <span className="c07-top__prod">
            <span aria-hidden="true">▐</span>
            {ui.product}
            <span aria-hidden="true">▌</span>{' '}
            <span className="c07-top__name">{h.product}</span>
          </span>
          <span className="c07-top__state">
            <Lamp tone={sum.machinesOnline < sum.machinesTotal ? 'warn' : 'ok'}>
              {h.status}
            </Lamp>
            <span className="c07-live">
              <span aria-hidden="true" className="c07-live__dot">
                ●
              </span>{' '}
              {h.live}
            </span>
          </span>
          <span className="c07-top__user">
            <button
              type="button"
              className="c07-btn"
              aria-expanded={palette}
              aria-haspopup="dialog"
              onClick={() => setPalette((o) => !o)}
            >
              {sh.commands} <kbd>{sh.paletteHint}</kbd>
            </button>
            <button type="button" className="c07-btn">
              <span aria-hidden="true">@</span>
              {h.login}
            </button>
          </span>
        </div>
        <ul className="c07-sys" aria-label={ui.sections.pool}>
          <li>
            <span className="c07-dim">{ui.tiles.machinesOnline}</span>
            <Pips n={sum.machinesOnline} max={sum.machinesTotal} />
            <b>
              {sum.machinesOnline} {sh.of} {sum.machinesTotal}
            </b>
          </li>
          <li>
            <span className="c07-dim">{ui.tiles.slotsBusy}</span>
            <Meter
              percent={(sum.slotsBusy / sum.slotsTotal) * 100}
              name={ui.tiles.slotsBusy}
              text={`${sum.slotsBusy} ${sh.of} ${sum.slotsTotal}`}
            />
            <b>
              {sum.slotsBusy} {sh.of} {sum.slotsTotal}
            </b>
          </li>
          <li>
            <span className="c07-dim">{ui.tiles.queue}</span>
            <b className="c07-sys__warn">
              <span aria-hidden="true">◷</span> {sum.queueLength}
            </b>
          </li>
          <li>
            <span className="c07-dim">{ui.tiles.jobsToday}</span>
            <b>{sum.jobsToday}</b>
          </li>
        </ul>
      </header>

      {palette ? (
        <div className="c07-pal" role="dialog" aria-label={sh.commandsTitle}>
          <div className="c07-pal__box">
            <label className="c07-pal__q">
              <span aria-hidden="true">❯</span>
              <input
                ref={searchRef}
                type="text"
                value={query}
                placeholder={sh.commandsSearch}
                aria-label={sh.commandsSearch}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {commands.length === 0 ? (
              <p className="c07-dim">{sh.commandsEmpty}</p>
            ) : (
              <ul className="c07-pal__list">
                {commands.map((c) => (
                  <li key={c.id}>
                    {c.href ? (
                      <Link to={c.href}>
                        <span>{c.label}</span>
                        <small>{c.hint}</small>
                        <code>{c.realPath}</code>
                      </Link>
                    ) : (
                      <span aria-disabled="true" title={sh.notBuilt}>
                        <span>{c.label}</span>
                        <small>{c.hint}</small>
                        <code>{c.realPath}</code>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <button type="button" className="c07-btn" onClick={() => setPalette(false)}>
              {sh.menuClose}
            </button>
          </div>
        </div>
      ) : null}

      <div className="c07-menu">
        <button
          type="button"
          className="c07-btn c07-menu__toggle"
          aria-expanded={menu}
          aria-controls="c07-areas"
          onClick={() => setMenu((o) => !o)}
        >
          {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <div
          id="c07-areas"
          className="c07-menu__panel"
          data-open={menu ? 'true' : 'false'}
        >
          <nav className="c07-nav" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a) => (
                <li key={a.id}>
                  <NavEntry item={a} k={areaKeys} notBuilt={sh.notBuilt} />
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav className="c07-nav c07-nav--sub" aria-label={nav.subLabel}>
              <span aria-hidden="true" className="c07-nav__prompt">
                {nav.area.label} ▸
              </span>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <NavEntry item={x} k={subKeys} notBuilt={sh.notBuilt} />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>

      <main id="screen" tabIndex={-1} className="c07-main" data-screen={screen}>
        <div className="c07-page">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="c07-trail">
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
          <div className="c07-title">
            <h1>
              <span aria-hidden="true">❯</span> {head.title}
            </h1>
            {head.lead ? <p className="c07-dim">{head.lead}</p> : null}
            {head.cli ? (
              <p className="c07-cli c07-cli--page">
                <span aria-hidden="true">$</span> <code>{head.cli}</code>
              </p>
            ) : null}
          </div>
          <Body
            data={data}
            ui={ui}
            href={href}
            wizardHref={props.wizardHref}
            wizardState={props.wizardState}
          />
        </div>
      </main>

      <footer className="c07-foot">
        <ul className="c07-foot__keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
          <li>
            <kbd>{sh.paletteHint}</kbd> {sh.commands}
          </li>
        </ul>
        <p className="c07-foot__asof">
          {ui.asOfLabel} {data.asOf}
        </p>
      </footer>
    </div>
  );
}
