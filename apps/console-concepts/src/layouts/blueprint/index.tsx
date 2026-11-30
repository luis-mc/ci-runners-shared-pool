// Blueprint: the pool as a set of engineering drawings. Every screen is a numbered sheet inside a drawing border, with
// zone marks, numbered details, dimension lines for every quantity and a title block in the corner that says where you
// are. No filled surfaces: line work on a blue ground (dark) or ink on drafting film (light). Design: design/blueprint.md.
// Every word comes from `data` and `ui`; every colour from the --t-* variables.
import './style.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { AddMachine } from './wizard.tsx';
import { Ux } from './ux.tsx';
import { BODIES, needsCount } from './screens.tsx';
import { Cli } from './parts.tsx';

const ZONES_TOP = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
const ZONES_LEFT = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** One entry of the sheet index or the detail row: a link, or an inert dashed item the prototype has no page for. */
function Entry({
  item,
  number,
  title,
}: {
  item: NavAreaItem | NavSubItem;
  number?: number | undefined;
  title?: string | undefined;
}) {
  const body = (
    <>
      {number === undefined ? null : (
        <span className="bp-tab__n" aria-hidden="true">
          {pad(number)}
        </span>
      )}{' '}
      {item.label}
    </>
  );
  if (item.href === null)
    return (
      <span className="bp-tab" aria-disabled="true" title={title}>
        {body}
      </span>
    );
  return (
    <Link
      className="bp-tab"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
      title={title}
    >
      {body}
    </Link>
  );
}

export default function Layout(props: LayoutProps) {
  const { data, ui, screen, href, nav, screens } = props;
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const location = useLocation();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [pal, setPal] = useState(false);
  const [keys, setKeys] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const revs = needsCount(data);
  const allOnline = data.summary.machinesOnline === data.summary.machinesTotal;
  const index = Math.max(
    0,
    screens.findIndex((s) => s.id === screen),
  );
  const Body =
    screen === 'ux' ? Ux : screen === 'add-machine' ? AddMachine : BODIES[screen];

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return nav.commands.filter(
      (c) => t === '' || `${c.label} ${c.hint}`.toLowerCase().includes(t),
    );
  }, [nav.commands, q]);

  // The menu sheet and the palette close when the page changes.
  useEffect(() => {
    setMenu(false);
    setPal(false);
    setQ('');
  }, [location.pathname, location.search]);

  // A link to a detail of a sheet (the revisions) scrolls to it.
  useEffect(() => {
    const id = location.hash.replace('#', '');
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 60);
    return () => window.clearTimeout(t);
  }, [location.hash, location.pathname]);

  // `/` and Ctrl+K open the command line; `?` shows the keys on a phone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setPal(true);
        input.current?.focus();
      } else if (e.key === '?' && !typing) {
        setKeys((k) => !k);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The phone menu sheet traps focus and gives it back to the Menu button.
  useEffect(() => {
    if (!menu) return;
    const el = sheet.current;
    const focusables = () =>
      Array.from(
        el?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [],
      );
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (f.length === 0) return;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const opener = menuBtn.current;
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [menu]);

  const openEntry = (i: number) => {
    const c = found[i];
    if (c?.href) {
      navigate(c.href);
      setPal(false);
      setQ('');
      input.current?.blur();
    }
  };
  const onCmdKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSel((s) => Math.min(found.length - 1, s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSel((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      openEntry(sel);
    } else if (e.key === 'Escape') {
      setPal(false);
      setQ('');
      input.current?.blur();
    }
  };

  const back = nav.trail.length > 1 ? nav.trail[0] : undefined;

  return (
    <div className="bp-root" data-screen={screen}>
      <div className="bp-frame" aria-hidden="true">
        <div className="bp-frame__border" />
        <ol className="bp-zones bp-zones--top">
          {ZONES_TOP.map((z) => (
            <li key={z}>{z}</li>
          ))}
        </ol>
        <ol className="bp-zones bp-zones--left">
          {ZONES_LEFT.map((z) => (
            <li key={z}>{z}</li>
          ))}
        </ol>
      </div>

      <div className="bp-page">
        <header className="bp-head">
          <span className="bp-head__product">
            <span className="bp-wide">{h.product}</span>
            <span className="bp-narrow">{ui.product}</span>
          </span>
          <span className="bp-head__user">
            {h.login} <span className="bp-dimtext">{h.role}</span>
          </span>
          <span className="bp-head__state">
            <span className="bp-head__status">
              <span aria-hidden="true">{allOnline ? '✓' : '◷'}</span> {h.status}
            </span>
            <span className="bp-head__live">
              <span aria-hidden="true">●</span> {h.live}
            </span>
            {revs > 0 ? (
              <Link
                className="bp-head__needs"
                to={`${href('overview')}#bp-revisions`}
                aria-label={`${revs} ${sh.needsYou}`}
              >
                <span aria-hidden="true" className="bp-tri" key={revs}>
                  △ {revs}
                </span>{' '}
                <span className="bp-wide-inline">{sh.needsYou}</span>
              </Link>
            ) : null}
          </span>
        </header>

        <div className="bp-menurow">
          <button
            ref={menuBtn}
            type="button"
            className="bp-menubtn"
            aria-expanded={menu}
            aria-haspopup="dialog"
            onClick={() => setMenu(true)}
          >
            <span>
              {sh.menuHere}: {nav.area.label}
            </span>{' '}
            <span aria-hidden="true">▾</span>
          </button>
          <button
            type="button"
            className="bp-cmdbtn"
            aria-label={sh.commandsTitle}
            aria-expanded={pal}
            onClick={() => {
              setPal(true);
              window.setTimeout(() => input.current?.focus(), 0);
            }}
          >
            <span aria-hidden="true">❯</span>
          </button>
          <button
            type="button"
            className="bp-keysbtn"
            aria-label={sh.keys}
            aria-expanded={keys}
            onClick={() => setKeys((k) => !k)}
          >
            <span aria-hidden="true">?</span>
          </button>
          <nav className="bp-index" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  <Entry item={a} number={i + 1} title={a.cli ?? undefined} />
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {nav.sub.length > 0 ? (
          <nav className="bp-sub" aria-label={nav.subLabel}>
            <ul>
              {nav.sub.map((x) => (
                <li key={x.id}>
                  <Entry item={x} title={x.cli ?? undefined} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <main id="screen" tabIndex={-1} className="bp-main">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="bp-crumb">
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

          <div className="bp-title">
            <div>
              <h1>{head.title}</h1>
              {head.lead ? <p className="bp-lead">{head.lead}</p> : null}
            </div>
            <div className="bp-title__r">
              <Cli cli={head.cli} label={sh.cli} />
              {screen === 'add-machine' && back?.href ? (
                <Link className="bp-link" to={back.href}>
                  <span aria-hidden="true">←</span> {back.label}
                </Link>
              ) : null}
            </div>
          </div>

          <Body {...props} />
        </main>

        <footer className="bp-tb" role="contentinfo">
          <p className="bp-tb__product">{h.product}</p>
          <p className="bp-tb__here">
            <span className="bp-tb__l">{sh.youAreHere}</span>
            <span>{nav.place.words}</span>
          </p>
          <p className="bp-tb__asof">
            <span className="bp-tb__l">{ui.asOfLabel}</span>
            <span>{data.asOf}</span>
          </p>
          <p className="bp-tb__real">
            <span className="bp-tb__l">{sh.realPage}</span>
            <code>{nav.place.realPath}</code>
          </p>
          <p className="bp-tb__sheet">
            <span>{`№ ${pad(index + 1)} / ${pad(screens.length)}`}</span>
            <span aria-hidden="true">◐</span>
          </p>
        </footer>

        <div
          className="bp-bottom"
          data-open={pal ? 'true' : undefined}
          data-keys={keys ? 'true' : undefined}
        >
          <ul className="bp-legend" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> <span className="bp-legend__l">{k.label}</span>
              </li>
            ))}
          </ul>
          <div className="bp-cmd">
            {pal ? (
              <ul
                className="bp-pal"
                id="bp-pal"
                role="listbox"
                aria-label={sh.commandsTitle}
              >
                {found.length === 0 ? (
                  <li className="bp-pal__none" role="presentation">
                    {sh.commandsEmpty}
                  </li>
                ) : (
                  found.map((c, i) => (
                    <li
                      key={c.id}
                      id={`bp-pal-${c.id}`}
                      role="option"
                      aria-selected={i === sel}
                      aria-disabled={c.href === null ? 'true' : undefined}
                      className="bp-pal__i"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        openEntry(i);
                      }}
                    >
                      <span>{c.label}</span>
                      <span className="bp-dimtext">{c.hint}</span>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
            <label className="bp-cmd__row">
              <span className="bp-cmd__p" aria-hidden="true">
                {ui.product} ❯
              </span>
              <input
                ref={input}
                className="bp-cmd__in"
                type="text"
                role="combobox"
                aria-expanded={pal}
                aria-controls="bp-pal"
                aria-activedescendant={
                  pal && found[sel] ? `bp-pal-${found[sel]!.id}` : undefined
                }
                aria-label={sh.commandsTitle}
                placeholder={sh.commandsSearch}
                value={q}
                autoComplete="off"
                spellCheck={false}
                onFocus={() => setPal(true)}
                onBlur={() => window.setTimeout(() => setPal(false), 120)}
                onChange={(e) => {
                  setQ(e.target.value);
                  setSel(0);
                  setPal(true);
                }}
                onKeyDown={onCmdKey}
              />
              <span className="bp-caret" aria-hidden="true">
                ▌
              </span>
            </label>
          </div>
        </div>
      </div>

      {menu ? (
        <div
          className="bp-menusheet"
          role="dialog"
          aria-modal="true"
          aria-label={sh.areas}
          ref={sheet}
        >
          <button
            type="button"
            className="bp-menusheet__close"
            onClick={() => setMenu(false)}
          >
            <span aria-hidden="true">✕</span> {sh.menuClose}
          </button>
          <ol className="bp-menusheet__list">
            {nav.areas.map((a, i) => (
              <li key={a.id} data-current={a.current ? 'true' : undefined}>
                <Entry item={a} number={i + 1} />
                {a.current && a.sub.length > 0 ? (
                  <ul aria-label={nav.subLabel} className="bp-menusheet__sub">
                    {a.sub.map((x) => (
                      <li key={x.id}>
                        <span aria-hidden="true">└─</span> <Entry item={x} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
