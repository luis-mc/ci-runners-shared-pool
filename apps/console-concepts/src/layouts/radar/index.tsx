// Concept 14, Orbit (map concept, free range): the pool at the centre of a radar scope. Systems are sectors, machines
// sit on a ring with their slots as cells, runners are satellites, repositories stand on the rim, and the seven gates are
// the seven rings a waiting job falls through. The real menu stays on top; a command line takes a node name; the same
// content is a tree and a table one switch away. All words come from the data (src/data.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './style.css';
import type {
  ConceptProps,
  LayoutProps,
  NavAreaItem,
  NavSubItem,
} from '../../screens.ts';
import { BODIES } from './screens.tsx';
import { Cli } from './parts.tsx';
import { orbit } from './store.ts';
import { describe, nodeKey } from './words.ts';

function NavEntry({
  item,
  tone,
}: {
  item: NavAreaItem | NavSubItem;
  tone: 'area' | 'sub';
}) {
  const cls = `c14-nav__item c14-nav__item--${tone}`;
  if (item.href === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={item.href} aria-current={item.current ? 'page' : undefined}>
      {item.label}
    </Link>
  );
}

interface Hit {
  id: string;
  kind: 'command' | 'node';
  label: string;
  hint: string;
  glyph: string;
  href: string | null;
  node: string | null;
}

export default function C14(layoutProps: LayoutProps) {
  // The shell hands this layout all eleven screens; the eight of round two read `ConceptProps`.
  const props = layoutProps as ConceptProps;
  const { data, ui, screen, href, nav, graph } = props;
  const clock = props.useGraphClock(graph);
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const Body = BODIES[screen];
  const sh = ui.shell;
  const g = ui.graph;
  const head = data.pages[screen];
  const [date, time] = data.asOf.split(' ');

  useEffect(() => setMenu(false), [screen]);

  // Keyboard first: Ctrl+K and / reach the command line; Escape leaves it.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        field.current?.focus();
        field.current?.select();
        return;
      }
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') {
        e.preventDefault();
        field.current?.focus();
      }
      if (
        !typing &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'j' || e.key === 'k')
      ) {
        const rows = Array.from(
          document.querySelectorAll<HTMLElement>(
            '.c14 main tbody tr, .c14 main [role="treeitem"]',
          ),
        );
        const cur = rows.findIndex((r) => r.contains(document.activeElement));
        const next = Math.max(
          0,
          Math.min(rows.length - 1, cur + (e.key === 'j' ? 1 : -1)),
        );
        const row = rows[next];
        if (row)
          (row.querySelector<HTMLElement>('a, button, input, summary') ?? row).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase();
    const commands: Hit[] = nav.commands
      .filter((c) => s === '' || c.label.toLowerCase().includes(s))
      .map((c) => ({
        id: `cmd-${c.id}`,
        kind: 'command' as const,
        label: c.label,
        hint: c.hint,
        glyph: '❯',
        href: c.href,
        node: null,
      }));
    const nodes: Hit[] =
      s === ''
        ? []
        : graph.nodes
            .filter(
              (n) =>
                (n.kind === 'machine' ||
                  n.kind === 'repository' ||
                  n.kind === 'label' ||
                  n.kind === 'runner' ||
                  n.kind === 'system' ||
                  n.kind === 'job') &&
                (n.kind !== 'job' ||
                  clock.live.jobs[n.id]?.state === 'queued' ||
                  clock.live.jobs[n.id]?.state === 'running') &&
                (nodeKey(ui, n).includes(s) || n.id.toLowerCase().includes(s)),
            )
            .slice(0, 8)
            .map((n) => {
              const d = describe(ui, graph, clock.live, n);
              return {
                id: `node-${n.id}`,
                kind: 'node' as const,
                label: `${d.kindWord} ${d.name}`,
                hint: d.state,
                glyph: d.glyph,
                href: null,
                node: n.id,
              };
            });
    return [...nodes, ...commands].slice(0, 10);
  }, [q, nav.commands, graph, clock.live, ui]);

  const pick = (h: Hit | undefined) => {
    if (!h) return;
    if (h.kind === 'node' && h.node) {
      orbit.select(h.node);
      if (screen !== 'overview' && screen !== 'pool') navigate(href('overview'));
      else document.querySelector('.c14-ws')?.scrollIntoView({ block: 'start' });
    } else if (h.href) navigate(h.href);
    else return;
    setQ('');
    setFocus(false);
    field.current?.blur();
  };

  const onFieldKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(hits.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(hits[active]);
    } else if (e.key === 'Escape') {
      setQ('');
      field.current?.blur();
    }
  };

  const h = nav.header;
  const needs = data.needsYou.length;
  return (
    <div className="c14" data-screen={screen}>
      <header className="c14-top">
        <div className="c14-top__row">
          <span className="c14-brand">
            <span aria-hidden="true" className="c14-brand__mark">
              ◎
            </span>{' '}
            {h.product}
          </span>
          <span className="c14-state" role="status">
            <span>{h.status}</span>
            <span className="c14-live">
              <span aria-hidden="true">●</span> {h.live}
            </span>
            {needs > 0 ? (
              <span className="c14-need">
                <span aria-hidden="true">◷</span> {sh.needsYou} {needs}
              </span>
            ) : null}
          </span>
          <span className="c14-top__tools">
            <button
              type="button"
              className="c14-btn"
              onClick={() => {
                field.current?.focus();
              }}
            >
              {sh.commands} <kbd>{sh.paletteHint}</kbd>
            </button>
            <button type="button" className="c14-btn">
              {h.login}
            </button>
          </span>
        </div>
        <div className="c14-menu">
          <button
            type="button"
            className="c14-btn c14-menu__toggle"
            aria-expanded={menu}
            aria-controls="c14-areas"
            onClick={() => setMenu((o) => !o)}
          >
            {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
          </button>
          <div
            id="c14-areas"
            className="c14-menu__panel"
            data-open={menu ? 'true' : 'false'}
          >
            <nav aria-label={sh.areas}>
              <ul className="c14-nav">
                {nav.areas.map((a) => (
                  <li key={a.id}>
                    <NavEntry item={a} tone="area" />
                  </li>
                ))}
              </ul>
            </nav>
            {nav.sub.length > 0 ? (
              <nav aria-label={nav.subLabel}>
                <ul className="c14-nav c14-nav--sub">
                  {nav.sub.map((x) => (
                    <li key={x.id}>
                      <NavEntry item={x} tone="sub" />
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </div>
        </div>
        <div className="c14-prompt">
          <span className="c14-prompt__place">
            <span aria-hidden="true" className="c14-prompt__sign">
              ❯
            </span>{' '}
            <span>{ui.product}</span> <b>{nav.place.words}</b>{' '}
            <code className="c14-dim" title={sh.realPage}>
              {nav.place.realPath}
            </code>
          </span>
          <div className="c14-cmd">
            <span aria-hidden="true" className="c14-prompt__sign">
              ❯
            </span>
            <input
              ref={field}
              type="text"
              role="combobox"
              aria-label={g.search.label}
              aria-expanded={focus && hits.length > 0}
              aria-controls="c14-hits"
              aria-autocomplete="list"
              aria-activedescendant={focus && hits[active] ? hits[active].id : undefined}
              placeholder={g.search.placeholder}
              value={q}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onFocus={() => setFocus(true)}
              onBlur={() => window.setTimeout(() => setFocus(false), 120)}
              onKeyDown={onFieldKey}
            />
            <kbd aria-hidden="true">/</kbd>
            {focus ? (
              <ul
                id="c14-hits"
                role="listbox"
                className="c14-hits"
                aria-label={sh.commandsTitle}
              >
                {hits.length === 0 ? (
                  <li className="c14-hits__none" role="presentation">
                    {g.search.none}
                  </li>
                ) : (
                  hits.map((x, i) => (
                    <li
                      key={x.id}
                      id={x.id}
                      role="option"
                      aria-selected={i === active}
                      aria-disabled={x.kind === 'command' && !x.href ? 'true' : undefined}
                      data-active={i === active ? 'true' : undefined}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        pick(x);
                      }}
                    >
                      <span aria-hidden="true">{x.glyph}</span> {x.label}{' '}
                      <small>{x.hint}</small>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>
        </div>
      </header>

      <main id="screen" tabIndex={-1} className="c14-page">
        <div className="c14-pagehead">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere}>
              <ol className="c14-trail">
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
          <h1>{head.title}</h1>
          {head.lead ? <p className="c14-lead">{head.lead}</p> : null}
          <Cli cli={head.cli} label={sh.cli} />
        </div>
        <Body props={props} clock={clock} />
      </main>

      <footer className="c14-foot">
        <ul className="c14-keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
        <span className="c14-dim">
          {ui.asOfLabel} {date} <b>{time}</b>
        </span>
      </footer>
    </div>
  );
}
