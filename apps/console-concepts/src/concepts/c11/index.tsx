// Concept 11 Tree (LOOK77): the pool as two `tree` outlines, work on the left and pool on the right, with a gutter of
// wires that carry the gate word. A prompt-shaped frame: the real top menu is a tree of its own, the command line
// is the search, the key hints are part of the page. Words come from the data only.
import './style.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { JumpContext, LiveRoot, type Jump } from './parts.tsx';
import { ScreenBody } from './screens.tsx';

function NavEntry({ item, cli }: { item: NavAreaItem | NavSubItem; cli?: boolean }) {
  if (item.href === null)
    return (
      <span className="c11-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="c11-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
      title={cli && item.cli ? item.cli : undefined}
    >
      {item.label}
    </Link>
  );
}

interface Option {
  id: string;
  label: string;
  hint: string;
  href: string | null;
  node: string | null;
}

export default function C11(props: ConceptProps) {
  const { data, ui, screen, nav, graph, go } = props;
  const sh = ui.shell;
  const g = ui.graph;
  const h = nav.header;
  const head = data.pages[screen];
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [miss, setMiss] = useState(false);
  const [jump, setJump] = useState<Jump | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMenu(false);
    setOpen(false);
  }, [screen]);

  const kinds = useMemo(
    () =>
      (
        ['machine', 'repository', 'label', 'job', 'runner', 'system', 'slot'] as const
      ).map((k) => [k, g.nodeKind[k].toLowerCase()] as const),
    [g],
  );

  /** `machine build-linux-02`, `repo octo/app`, `label pool-infra`, or a bare name. */
  const find = useCallback(
    (text: string) => {
      const t = text.trim().toLowerCase();
      if (!t) return [];
      const [first = '', ...rest] = t.split(/\s+/);
      const kind =
        rest.length > 0
          ? kinds.find(([, w]) => w.startsWith(first) && first.length >= 2)
          : undefined;
      const needle = kind ? rest.join(' ') : t;
      return graph.nodes
        .filter((n) => (kind ? n.kind === kind[0] : kinds.some(([k]) => k === n.kind)))
        .map((n) => ({ n, name: n.name.toLowerCase() }))
        .filter(({ name }) => name.includes(needle))
        .sort(
          (a, b) =>
            Number(b.name === needle) - Number(a.name === needle) ||
            Number(b.name.startsWith(needle)) - Number(a.name.startsWith(needle)) ||
            a.name.localeCompare(b.name),
        )
        .map(({ n }) => n);
    },
    [graph, kinds],
  );

  const options = useMemo<Option[]>(() => {
    const t = q.trim().toLowerCase();
    const cmds = nav.commands
      .filter((c) => c.label.toLowerCase().includes(t))
      .map((c) => ({
        id: `c:${c.id}`,
        label: c.label,
        hint: c.hint,
        href: c.href,
        node: null,
      }));
    const nodes = t
      ? find(q)
          .slice(0, 8)
          .map((n) => ({
            id: `n:${n.id}`,
            label: n.name,
            hint: g.nodeKind[n.kind],
            href: null,
            node: n.id,
          }))
      : [];
    return [...nodes, ...cmds];
  }, [q, nav.commands, find, g]);

  const run = useCallback(
    (o: Option | undefined) => {
      if (!o) {
        setMiss(q.trim().length > 0);
        return;
      }
      setMiss(false);
      if (o.node) {
        setJump((j) => ({ id: o.node!, n: (j?.n ?? 0) + 1 }));
        if (screen !== 'overview' && screen !== 'pool') go('overview');
      } else if (o.href) {
        input.current?.blur();
      }
      setOpen(false);
      setQ('');
    },
    [q, screen, go],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        input.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        setMenu(false);
        if (document.activeElement === input.current) input.current?.blur();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const body = useMemo(
    () => <ScreenBody p={props} screen={screen} />,
    // The page below the clock holds still between ticks: only what reads the clock re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, ui, screen, props.href, props.wizardHref, props.wizardState],
  );

  const trail = nav.trail.length > 0 ? nav.trail : null;

  return (
    <div className="c11" data-screen={screen}>
      <header className="c11-top">
        <p className="c11-top__brand">
          <span aria-hidden="true" className="c11-prompt">
            ❯
          </span>{' '}
          <span className="c11-top__product">{h.product}</span>
        </p>
        <p className="c11-top__state">
          <span className="c11-ok">
            <span aria-hidden="true">✓</span> {h.status}
          </span>
          <span className="c11-dim">
            <span aria-hidden="true" className="c11-pulse">
              ●
            </span>{' '}
            {h.live}
          </span>
        </p>
        <div className="c11-cmd">
          <label className="c11-cmd__label" htmlFor="c11-cmd">
            <span aria-hidden="true" className="c11-prompt">
              ❯
            </span>
            <span className="c11-sr">{g.search.label}</span>
          </label>
          <input
            id="c11-cmd"
            ref={input}
            className="c11-cmd__input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={g.search.placeholder}
            value={q}
            role="combobox"
            aria-expanded={open}
            aria-controls="c11-opts"
            aria-autocomplete="list"
            aria-activedescendant={
              open && options[active] ? `c11-o-${active}` : undefined
            }
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(0);
              setMiss(false);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(options.length - 1, a + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const o = options[active];
                if (o?.href) {
                  setOpen(false);
                  input.current?.blur();
                  document.getElementById(`c11-o-${active}`)?.click();
                } else run(o);
              }
            }}
          />
          <kbd className="c11-kbd">{sh.paletteHint}</kbd>
          {open ? (
            <ul
              id="c11-opts"
              role="listbox"
              className="c11-opts"
              aria-label={sh.commandsTitle}
            >
              {options.length === 0 ? (
                <li className="c11-opts__none" role="presentation">
                  {q.trim() ? sh.commandsEmpty : sh.commandsSearch}
                </li>
              ) : (
                options.map((o, i) => (
                  <li key={o.id} role="presentation">
                    {o.href ? (
                      <Link
                        id={`c11-o-${i}`}
                        role="option"
                        aria-selected={i === active}
                        className="c11-opts__o"
                        to={o.href}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setOpen(false);
                          setQ('');
                        }}
                      >
                        <span>{o.label}</span> <small>{o.hint}</small>
                      </Link>
                    ) : (
                      <button
                        id={`c11-o-${i}`}
                        type="button"
                        role="option"
                        aria-selected={i === active}
                        aria-disabled={o.node ? undefined : true}
                        className="c11-opts__o"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(o)}
                      >
                        <span>{o.label}</span> <small>{o.hint}</small>
                      </button>
                    )}
                  </li>
                ))
              )}
            </ul>
          ) : null}
          {miss ? (
            <span className="c11-cmd__miss" role="status">
              {g.search.none}
            </span>
          ) : null}
        </div>
        <button type="button" className="c11-btn c11-top__user">
          {h.login}
        </button>
      </header>

      <div className="c11-menu">
        <button
          type="button"
          className="c11-menu__toggle"
          aria-expanded={menu}
          aria-controls="c11-areas"
          onClick={() => setMenu((o) => !o)}
        >
          <span aria-hidden="true">{menu ? '✕' : '☰'}</span>{' '}
          {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <div
          id="c11-areas"
          className="c11-menu__panel"
          data-open={menu ? 'true' : 'false'}
        >
          <nav className="c11-nav" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a) => (
                <li key={a.id} data-current={a.current ? 'true' : undefined}>
                  <NavEntry item={a} cli />
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav className="c11-nav c11-nav--sub" aria-label={nav.subLabel}>
              <span aria-hidden="true" className="c11-nav__guide">
                └─
              </span>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id} data-current={x.current ? 'true' : undefined}>
                    <NavEntry item={x} cli />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>

      <main id="screen" tabIndex={-1} className="c11-main">
        <div className="c11-head">
          {trail ? (
            <nav aria-label={sh.youAreHere}>
              <ol className="c11-trail">
                {trail.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {c.href ? (
                      <Link to={c.href}>{c.label}</Link>
                    ) : (
                      <span aria-current={i === trail.length - 1 ? 'page' : undefined}>
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <h1 className="c11-h1">
            <span aria-hidden="true" className="c11-prompt">
              ❯{' '}
            </span>
            {head.title}
          </h1>
          {head.lead ? <p className="c11-lead">{head.lead}</p> : null}
          {head.cli ? (
            <p className="c11-echo">
              <span className="c11-dim">{sh.cli}</span> <code>{head.cli}</code>
            </p>
          ) : null}
        </div>
        <JumpContext.Provider value={jump}>
          <LiveRoot graph={graph} useClock={props.useGraphClock}>
            {body}
          </LiveRoot>
        </JumpContext.Provider>
      </main>

      <footer className="c11-foot">
        <p className="c11-foot__asof">
          {ui.asOfLabel} {data.asOf}
        </p>
        <ul className="c11-keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd className="c11-kbd">{k.key}</kbd> {k.label}
            </li>
          ))}
          <li>
            <kbd className="c11-kbd">{sh.paletteHint}</kbd> {sh.commands}
          </li>
        </ul>
      </footer>
    </div>
  );
}
