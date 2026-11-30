// Classic (LOOK78): the shipped console with the clutter taken out. Same header, same two menu rows, boxed panes with
// the title set into the top border, and the thing that needs you first. Designed by Fable 5.2 (design/classic.md),
// coded by Sonnet 5.5. Every word comes from src/data.ts; every colour from the --t-* variables.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './classic.css';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { useMedia } from '../../parts/live.tsx';
import { ActionSlotProvider, CopyButton, usePaneKeys } from './kit.tsx';
import { BODIES } from './screens.tsx';

type Item = NavAreaItem | NavSubItem;

/** One menu entry: a link when the prototype has the page, an inert item when it does not. */
function NavEntry({ item }: { item: Item }) {
  if (item.href === null)
    return (
      <span className="cl-nav__i" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="cl-nav__i"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}

function Palette({ props, onClose }: { props: LayoutProps; onClose: () => void }) {
  const { nav, ui } = props;
  const sh = ui.shell;
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useMemo(
    () => nav.commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())),
    [nav.commands, q],
  );
  useEffect(() => input.current?.focus(), []);
  const to = useNavigate();
  const open = (i: number) => {
    const c = list[i];
    if (c?.href) {
      to(c.href);
      onClose();
    }
  };
  return (
    <div className="cl-sheet" onMouseDown={onClose}>
      <div
        className="cl-palette"
        role="dialog"
        aria-modal="true"
        aria-label={sh.commandsTitle}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAt((a) => Math.min(list.length - 1, a + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAt((a) => Math.max(0, a - 1));
          } else if (e.key === 'Enter') open(at);
        }}
      >
        <label className="cl-field cl-field--wide">
          <span className="cl-prompt" aria-hidden="true">
            ❯
          </span>
          <input
            ref={input}
            type="search"
            value={q}
            placeholder={sh.commandsSearch}
            aria-label={sh.commandsSearch}
            onChange={(e) => {
              setQ(e.target.value);
              setAt(0);
            }}
          />
        </label>
        {list.length === 0 ? (
          <p className="cl-palette__empty">{sh.commandsEmpty}</p>
        ) : (
          <ul className="cl-palette__list">
            {list.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="cl-palette__row"
                  aria-current={i === at ? 'true' : undefined}
                  aria-disabled={c.href ? undefined : 'true'}
                  onMouseEnter={() => setAt(i)}
                  onClick={() => open(i)}
                >
                  <span>{c.label}</span>
                  <span className="cl-palette__hint">
                    {c.href ? c.hint : sh.notBuilt}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The phone menu: a full-height sheet; the current area is open with its sub-pages. */
function MenuSheet({ props, onClose }: { props: LayoutProps; onClose: () => void }) {
  const { nav, ui } = props;
  const [open, setOpen] = useState<string>(nav.area.id);
  return (
    <div
      className="cl-sheet cl-sheet--full"
      role="dialog"
      aria-modal="true"
      aria-label={ui.shell.areas}
    >
      <div className="cl-menu">
        <button type="button" className="cl-btn" onClick={onClose} autoFocus>
          {ui.shell.menuClose}
        </button>
        <ul className="cl-menu__list">
          {nav.areas.map((a) => {
            const isOpen = open === a.id;
            return (
              <li key={a.id}>
                <div className="cl-menu__row">
                  <NavEntry item={a} />
                  {a.sub.length > 0 ? (
                    <button
                      type="button"
                      className="cl-menu__t"
                      aria-expanded={isOpen}
                      aria-label={a.label}
                      onClick={() => setOpen(isOpen ? '' : a.id)}
                    >
                      <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                    </button>
                  ) : null}
                </div>
                {isOpen && a.sub.length > 0 ? (
                  <ul className="cl-menu__sub" aria-label={a.label}>
                    {a.sub.map((x) => (
                      <li key={x.id}>
                        <NavEntry item={x} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function Classic(props: LayoutProps) {
  const { data, ui, screen, nav } = props;
  const sh = ui.shell;
  const phone = useMedia('(max-width: 767px)');
  const wide = useMedia('(min-width: 1024px)');
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const Body = BODIES[screen];
  const head = data.pages[screen];
  const online = data.summary.machinesOnline === data.summary.machinesTotal;
  usePaneKeys();

  useEffect(() => {
    setPalette(false);
    setMenu(false);
  }, [screen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
        return;
      }
      const t = e.target as HTMLElement | null;
      if (t && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        const f = document.querySelector<HTMLInputElement>('[data-cl-search]');
        if (f) {
          e.preventDefault();
          f.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const setSlotRef = useCallback((el: HTMLElement | null) => setSlot(el), []);

  const trail = nav.trail;
  const title = trail.length > 0 ? trail[trail.length - 1]!.label : head.title;
  const user = nav.header.login;

  const statusMark = (
    <span className="cl-hdr__status">
      <span aria-hidden="true" data-role={online ? 'ok' : 'waiting'}>
        {online ? '✓' : '◷'}
      </span>{' '}
      {nav.header.status}
    </span>
  );
  const liveMark = (
    <span className="cl-hdr__live">
      <span aria-hidden="true" data-role="ok">
        ✓
      </span>{' '}
      {nav.header.live}
    </span>
  );

  return (
    <div className="cl" data-phone={phone ? 'true' : 'false'}>
      <header className="cl-hdr">
        <div className="cl-wrap cl-hdr__in">
          <span className="cl-hdr__product">
            {phone ? ui.product : nav.header.product}
          </span>
          {phone ? (
            <button
              type="button"
              className="cl-btn cl-hdr__menu"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              {sh.menuHere}: {ui.screens[screen]}
            </button>
          ) : null}
          {!phone ? (
            <span className="cl-hdr__state">
              {statusMark}
              {liveMark}
            </span>
          ) : null}
          <span className="cl-hdr__right">
            <button
              type="button"
              className="cl-cmd"
              aria-label={sh.commands}
              aria-haspopup="dialog"
              onClick={() => setPalette(true)}
            >
              <span className="cl-prompt" aria-hidden="true">
                ❯
              </span>
              {phone ? null : (
                <>
                  <span className="cl-cmd__t">{sh.commands}</span>
                  {wide ? <kbd className="cl-key">{sh.paletteHint}</kbd> : null}
                </>
              )}
            </button>
            <button type="button" className="cl-btn cl-user" aria-label={user}>
              {phone ? user.slice(0, 2) : user}
            </button>
          </span>
          {phone ? (
            <span className="cl-hdr__state cl-hdr__state--phone">
              {statusMark}
              {liveMark}
            </span>
          ) : null}
        </div>
      </header>
      {phone ? null : (
        <nav className="cl-areas" aria-label={sh.areas}>
          <ul className="cl-wrap cl-nav">
            {nav.areas.map((a) => (
              <li key={a.id}>
                <NavEntry item={a} />
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="cl-wrap cl-title">
        {trail.length > 0 ? (
          <nav aria-label={sh.youAreHere} className="cl-title__trail">
            <ol className="cl-trail">
              {trail.map((c, i) => (
                <li key={`${c.label}-${i}`}>
                  {i > 0 ? (
                    <span className="cl-trail__sep" aria-hidden="true">
                      {sh.placeSeparator}
                    </span>
                  ) : null}
                  {c.href && i < trail.length - 1 ? (
                    <Link className="cl-link" to={c.href}>
                      {c.label}
                    </Link>
                  ) : i === trail.length - 1 ? (
                    <h1 className="cl-h1" aria-current="page">
                      {title}
                    </h1>
                  ) : (
                    <span>{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : (
          <h1 className="cl-h1">{head.title}</h1>
        )}
        {head.lead && !phone ? (
          <p className="cl-lead" title={head.lead}>
            {head.lead}
          </p>
        ) : null}
        <span id="cl-title-end" className="cl-title__end" />
      </div>
      {phone || nav.sub.length === 0 ? null : (
        <nav className="cl-subs" aria-label={nav.subLabel}>
          <ul className="cl-wrap cl-nav cl-nav--sub">
            {nav.sub.map((x) => (
              <li key={x.id}>
                <NavEntry item={x} />
              </li>
            ))}
          </ul>
        </nav>
      )}
      <ActionSlotProvider value={slot}>
        <main id="screen" tabIndex={-1} className="cl-wrap cl-main">
          <Body {...props} phone={phone} wide={wide} />
        </main>
      </ActionSlotProvider>
      <div className="cl-actions" ref={setSlotRef} />
      <footer className="cl-foot">
        <div className="cl-wrap cl-foot__in">
          <ul className="cl-keys" aria-label={sh.keys}>
            {(phone
              ? nav.keys.filter((k) => k.key === '/' || k.key === '?')
              : nav.keys
            ).map((k) => (
              <li key={k.key}>
                <kbd className="cl-key">{k.key}</kbd>
                <span className="cl-keys__l"> {k.label}</span>
              </li>
            ))}
          </ul>
          <span className="cl-foot__r">
            {head.cli ? (
              <span className="cl-foot__cmd">
                <span className="cl-prompt" aria-hidden="true">
                  ❯
                </span>
                {phone ? null : <code className="cl-foot__code">{head.cli}</code>}
                <CopyButton text={head.cli} label={ui.actions.copy} />
              </span>
            ) : null}
            {phone || !wide ? null : (
              <span className="cl-foot__date">
                {ui.asOfLabel} {data.asOf}
              </span>
            )}
          </span>
        </div>
      </footer>
      {palette ? <Palette props={props} onClose={() => setPalette(false)} /> : null}
      {menu ? <MenuSheet props={props} onClose={() => setMenu(false)} /> : null}
    </div>
  );
}
