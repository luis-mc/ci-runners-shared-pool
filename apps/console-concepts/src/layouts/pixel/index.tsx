// Pixel: the pool as a small yard built of tiles. Each machine is a row of bays, each runner is a bot standing in its
// bay, and the pose of the bot says the state before the word does. A cartridge screen from the 8-bit years that still
// reads as a tool. See design/pixel.md. Every colour is a --t-* variable; every word comes from data.ts.
import '@fontsource-variable/jetbrains-mono';
import './pixel.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { PartsLive } from '../../parts/index.ts';
import { useLive } from '../../parts/live.tsx';
import { Bot, CliChip, PinContext, PixelText, Plate, Sprite, usePhone } from './kit.tsx';
import {
  AddMachine,
  Jobs,
  MachineScreen,
  Machines,
  Overview,
  PoolScreen,
  Repositories,
  RunScreen,
  RunnerScreen,
  Suggestions,
  Ux,
} from './screens.tsx';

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

/** One entry of a menu: a plate that links, or an inert plate (aria-disabled) when the prototype has no such page. */
function Entry({
  item,
  index,
  note,
}: {
  item: NavAreaItem | NavSubItem;
  index?: number;
  note?: string;
}) {
  const body = (
    <>
      {index === undefined ? null : <kbd className="px-key">{index}</kbd>}
      <span className="px-area__label">
        {item.current && index !== undefined ? (
          <span aria-hidden="true">{'▸ '}</span>
        ) : null}
        {item.label}
      </span>
    </>
  );
  if (item.href === null)
    return (
      <span
        className="px-area px-cut"
        data-inert="true"
        aria-disabled="true"
        title={note}
      >
        {body}
      </span>
    );
  return (
    <Link
      className="px-area px-cut"
      to={item.href}
      data-pressed={item.current ? 'true' : undefined}
      aria-current={item.current ? 'page' : undefined}
    >
      {body}
    </Link>
  );
}

/** The ticker bot of the status line: two work frames once for each live event; paused when the clock is paused. */
function Ticker({ paused }: { paused: string }) {
  const live = useLive();
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (live.fresh.length === 0 || live.reduced) return;
    setPlay(true);
    const id = window.setTimeout(() => setPlay(false), 400);
    return () => window.clearTimeout(id);
  }, [live.fresh, live.reduced]);
  return (
    <span className="px-ticker" data-play={play ? 'true' : undefined}>
      <Bot pose={live.paused ? 'paused' : play ? 'work' : 'idle'} size={16} />
      {live.paused ? <span className="px-ticker__word">{`‖ ${paused}`}</span> : null}
    </span>
  );
}

function Shell(props: LayoutProps) {
  const { nav, ui, data, screen, href } = props;
  const go = useNavigate();
  const phone = usePhone();
  const [menu, setMenu] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pin, setPin] = useState<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const Body = BODIES[screen];
  const needs = data.needsYou;

  useEffect(() => {
    setMenu(false);
    setCmd(false);
    setQuery('');
  }, [screen]);
  useEffect(() => {
    if (cmd) input.current?.focus();
  }, [cmd]);

  // `/` and Ctrl+K open the command line; Esc closes it and the menu.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCmd(false);
        setMenu(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmd(true);
        return;
      }
      if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        setCmd(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return nav.commands.filter(
      (c) =>
        q === '' ||
        c.label.toLowerCase().includes(q) ||
        c.hint.toLowerCase().includes(q) ||
        c.realPath.toLowerCase().includes(q),
    );
  }, [nav.commands, query]);
  const groups = useMemo(() => {
    const out: { hint: string; items: typeof found }[] = [];
    for (const c of found) {
      const g = out.find((x) => x.hint === c.hint);
      if (g) g.items = [...g.items, c];
      else out.push({ hint: c.hint, items: [c] });
    }
    return out;
  }, [found]);

  const choose = (i: number) => {
    const c = found[i];
    if (c?.href) {
      go(c.href);
      setCmd(false);
    }
  };

  const subRow: ReactNode =
    nav.sub.length > 0 ? (
      <ul className="px-sub__list">
        {nav.sub.map((x) => (
          <li key={x.id}>
            {x.href === null ? (
              <span className="px-sub__item" aria-disabled="true">
                {x.label}
              </span>
            ) : (
              <Link
                className="px-sub__item"
                to={x.href}
                aria-current={x.current ? 'page' : undefined}
              >
                {x.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <PinContext.Provider value={pin}>
      <div className="px-app" data-screen={screen}>
        <header className="px-hud">
          <Link className="px-hud__mark" to={href('overview')}>
            <PixelText text={ui.product} scale={3} />
            <span className="px-hud__product">{h.product}</span>
          </Link>
          <span className="px-hud__status">
            <span className="px-lamps" aria-hidden="true">
              {data.machines.map((m) => (
                <Sprite
                  key={m.id}
                  name={m.state === 'offline' ? 'machine-off' : 'machine'}
                  size={16}
                />
              ))}
            </span>
            <span>{h.status}</span>
          </span>
          <span className="px-hud__live">
            <i aria-hidden="true" />
            {h.live}
          </span>
          {needs.length > 0 ? (
            <Link className="px-hud__needs" to={href(needs[0]!.screen)}>
              <span aria-hidden="true">◷ </span>
              {sh.needsYou} {needs.length}
            </Link>
          ) : null}
          <span className="px-hud__user">
            {phone ? (
              <Plate small label={sh.commands} onClick={() => setCmd(true)}>
                <span aria-hidden="true">{'>'}</span>
              </Plate>
            ) : (
              <Plate small onClick={() => setCmd(true)}>
                {sh.commands} <kbd className="px-key">{sh.paletteHint}</kbd>
              </Plate>
            )}
            <Plate small>
              {h.login} <span className="px-muted">{h.role}</span>
            </Plate>
          </span>
        </header>

        <div className="px-menu">
          {phone ? (
            <Plate
              className="px-menu__button"
              expanded={menu}
              controls="px-areas"
              onClick={() => setMenu((o) => !o)}
            >
              <span aria-hidden="true">≡ </span>
              {sh.menuHere}: {nav.area.label}
            </Plate>
          ) : null}
          <nav
            id="px-areas"
            className="px-areas"
            aria-label={sh.areas}
            data-open={menu ? 'true' : 'false'}
          >
            {phone ? (
              <div className="px-areas__top">
                <Plate small onClick={() => setMenu(false)}>
                  {sh.menuClose}
                </Plate>
              </div>
            ) : null}
            <ul className="px-areas__list">
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  <Entry item={a} index={i + 1} note={sh.notBuilt} />
                  {phone && a.current ? subRow : null}
                  {phone && a.href === null ? (
                    <span className="px-muted">{sh.notBuilt}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </nav>
        </div>
        {!phone && subRow ? (
          <nav className="px-sub" aria-label={nav.subLabel}>
            {subRow}
          </nav>
        ) : null}

        <main id="screen" tabIndex={-1} className="px-page">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="px-trail">
              <ol>
                {nav.trail.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {i > 0 ? <span aria-hidden="true">{' ▸ '}</span> : null}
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
          {screen === 'machine' || screen === 'runner' ? null : (
            <div className="px-pagehead">
              <h1 className="px-title">
                <PixelText text={head.title} scale={4} />
              </h1>
              {head.lead ? <p className="px-lead">{head.lead}</p> : null}
              <CliChip cli={head.cli} copy={ui.actions.copy} />
            </div>
          )}
          <Body {...props} />
        </main>

        <footer className="px-foot">
          <div className="px-pin" ref={setPin} />
          <div className="px-cmd" data-open={cmd ? 'true' : 'false'}>
            {cmd ? (
              <div
                className="px-palette px-cut"
                role="dialog"
                aria-label={sh.commandsTitle}
              >
                <div className="px-palette__top">
                  <Plate small onClick={() => setCmd(false)}>
                    {sh.menuClose}
                  </Plate>
                </div>
                {found.length === 0 ? (
                  <p className="px-palette__empty">{sh.commandsEmpty}</p>
                ) : (
                  <div id="px-palette-list" role="listbox" aria-label={sh.commandsTitle}>
                    {groups.map((g) => (
                      <ul key={g.hint} className="px-palette__group">
                        {g.items.map((c) => {
                          const i = found.indexOf(c);
                          return (
                            <li
                              key={c.id}
                              id={`px-cmd-${c.id}`}
                              role="option"
                              aria-selected={i === active}
                              aria-disabled={c.href === null ? 'true' : undefined}
                              data-active={i === active ? 'true' : undefined}
                              onMouseEnter={() => setActive(i)}
                              onClick={() => choose(i)}
                            >
                              <span>{c.label}</span>
                              <small>{c.hint}</small>
                              <code>{c.realPath}</code>
                            </li>
                          );
                        })}
                      </ul>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
            <label className="px-cmd__box px-cut">
              <span className="px-sr">{sh.commandsSearch}</span>
              <span className="px-cmd__prompt" aria-hidden="true">
                {'>'}
              </span>
              <input
                ref={input}
                type="text"
                role="combobox"
                aria-expanded={cmd}
                aria-controls="px-palette-list"
                aria-activedescendant={
                  found[active] ? `px-cmd-${found[active]!.id}` : undefined
                }
                placeholder={sh.commandsSearch}
                value={query}
                onFocus={() => setCmd(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                  setCmd(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(found.length - 1, a + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    choose(active);
                  }
                }}
              />
            </label>
          </div>
          <div className="px-status">
            <span className="px-status__place">{nav.place.words}</span>
            <ul className="px-keys" aria-label={sh.keys}>
              {nav.keys.map((k) => (
                <li key={k.key}>
                  <kbd className="px-key">{k.key}</kbd> {k.label}
                </li>
              ))}
            </ul>
            <span className="px-status__asof">
              {ui.asOfLabel} {data.asOf}
            </span>
            <Ticker paused={ui.graph.live.paused} />
          </div>
        </footer>
      </div>
    </PinContext.Provider>
  );
}

export default function Layout(props: LayoutProps) {
  return (
    <PartsLive env={props}>
      <Shell {...props} />
    </PartsLive>
  );
}
