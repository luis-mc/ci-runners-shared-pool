// Bento (LOOK79): the pool served on a tray. Every fact sits in its own soft tile; size says weight, fill says state,
// and the one primary action of a screen is a tile. Design: design/bento.md. All words come from the data layer.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { useMode, usePrefs } from '../../kit/theme.tsx';
import { BENTO_SCREENS } from './screens.tsx';

type P = LayoutProps;

/** Relative luminance of a `#rrggbb` colour, or null when the value is not a hex colour. */
function luminance(hex: string): number | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

/** True when the tray and the tile are nearly one tone (under 1.15 to 1): the tile then takes a lifted fill. */
function useFlat(): boolean {
  const prefs = usePrefs();
  const { mode } = useMode();
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    const a = luminance(cs.getPropertyValue('--t-bg-0'));
    const b = luminance(cs.getPropertyValue('--t-bg-1'));
    if (a === null || b === null) return setFlat(false);
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    setFlat((hi + 0.05) / (lo + 0.05) < 1.15);
  }, [prefs.theme, prefs.layout, mode]);
  return flat;
}

function Entry({
  item,
  className,
}: {
  item: NavAreaItem | NavSubItem;
  className: string;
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
      {item.label}
    </Link>
  );
}

/** The one primary action of a screen, as data, or null when the screen has none. */
function useAction(
  p: P,
): { label: string; to?: string | undefined; disabled?: string | undefined } | null {
  const { data, wizardState, wizardHref, href, screen } = p;
  if (screen === 'machines') {
    const a = data.machinesList.primary;
    return { label: a.label, to: a.screen ? href(a.screen) : undefined };
  }
  if (screen === 'suggestions')
    return { label: data.suggestions.primary, to: '#sg-first' };
  if (screen === 'repositories')
    return {
      label: data.repoSetup.actionBar.primary,
      disabled: data.repoSetup.actionBar.locked,
    };
  if (screen === 'add-machine') {
    const st = data.wizard.states[wizardState];
    if (wizardState === 'running')
      return { label: st.primary, disabled: p.ui.busy.joining };
    return {
      label: st.primary,
      to: wizardState === 'done' ? href('machines') : wizardHref('running'),
    };
  }
  return null;
}

function Place({ p, action, back }: { p: P; action: ReactNode; back: ReactNode }) {
  const { nav, data, ui, screen } = p;
  const head = data.pages[screen];
  const subNow = nav.sub.find((s) => s.current);
  const trail = nav.trail.filter(
    (t) => t.label !== subNow?.label && t.label !== nav.area.label,
  );
  return (
    <>
      <section
        className="bt-tile bt-place"
        data-tile
        tabIndex={-1}
        aria-labelledby="bt-title"
      >
        <nav className="bt-prompt-line" aria-label={ui.shell.youAreHere}>
          <span>{ui.product}</span>
          <span className="bt-prompt" aria-hidden="true">
            ❯
          </span>
          <span>{nav.area.label}</span>
          {subNow ? (
            <>
              <span className="bt-prompt" aria-hidden="true">
                ❯
              </span>
              <span>{subNow.label}</span>
            </>
          ) : null}
          {trail.map((t, i) => (
            <span key={`${t.label}-${i}`} className="bt-trail">
              <span className="bt-prompt" aria-hidden="true">
                ❯
              </span>
              {t.href ? (
                <Link to={t.href}>{t.label}</Link>
              ) : (
                <span aria-current={i === trail.length - 1 ? 'page' : undefined}>
                  {t.label}
                </span>
              )}
            </span>
          ))}
          {back}
        </nav>
        <div className="bt-place__main">
          <div className="bt-place__text">
            <h1 id="bt-title" className="bt-h1">
              {head.title}
            </h1>
            {head.lead ? <p className="bt-place__lead">{head.lead}</p> : null}
          </div>
          {nav.sub.length > 0 ? (
            <nav className="bt-subs" aria-label={nav.subLabel}>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <Entry item={x} className="bt-pill bt-pill--nav" />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </section>
      {action}
    </>
  );
}

export default function Layout(props: P) {
  const p = props;
  const { nav, data, ui, screen, href } = p;
  const sh = ui.shell;
  const h = nav.header;
  const flat = useFlat();
  const prefs = usePrefs();
  const [sheet, setSheet] = useState(false);
  const [q, setQ] = useState('');
  const dlg = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const action = useAction(p);

  const openPalette = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setQ('');
    if (dlg.current && !dlg.current.open) dlg.current.showModal();
    window.setTimeout(() => search.current?.focus(), 0);
  }, []);
  const closePalette = useCallback(() => {
    dlg.current?.close();
    opener.current?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/' || e.key === '?') {
        e.preventDefault();
        openPalette();
      } else if (e.key === 'j' || e.key === 'k') {
        const tiles = Array.from(
          document.querySelectorAll<HTMLElement>('.bt-root [data-tile]'),
        ).filter((x) => x.offsetParent !== null);
        if (tiles.length === 0) return;
        const cur = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(
          '[data-tile]',
        );
        const i = cur ? tiles.indexOf(cur) : -1;
        const next =
          e.key === 'j' ? Math.min(tiles.length - 1, i + 1) : Math.max(0, i - 1);
        tiles[next]?.focus();
        tiles[next]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        const cur = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(
          '[data-tile]',
        );
        if (cur && document.activeElement === cur)
          cur.querySelector<HTMLElement>('a[href]')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPalette]);

  // Leaving a screen closes the phone menu.
  useEffect(() => setSheet(false), [screen]);

  const Body = BENTO_SCREENS[screen];
  const waitingN = data.needsYou.length;
  const shown = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const running = p.wizardState === 'running' && screen === 'add-machine';

  const actionTile = action ? (
    action.to ? (
      action.to.startsWith('#') ? (
        <a className="bt-action" data-w="act" href={action.to}>
          <span aria-hidden="true">+</span> {action.label}
          <span className="bt-action__key" aria-hidden="true">
            ↵
          </span>
        </a>
      ) : (
        <Link className="bt-action" data-w="act" to={action.to}>
          <span aria-hidden="true">+</span> {action.label}
          <span className="bt-action__key" aria-hidden="true">
            ↵
          </span>
        </Link>
      )
    ) : (
      <span className="bt-action bt-action--off" data-w="act" aria-disabled="true">
        <span>
          {action.label}
          <small>{action.disabled}</small>
        </span>
        {running ? (
          <span className="bt-caret" aria-hidden="true">
            ▍
          </span>
        ) : null}
      </span>
    )
  ) : null;

  const back =
    screen === 'add-machine' && !running ? (
      <Link className="bt-pill" to={href('machines')}>
        <span aria-hidden="true">←</span> {ui.actions.back}
      </Link>
    ) : screen === 'repositories' ? (
      <span className="bt-pill" aria-disabled="true">
        {data.repoSetup.actionBar.add}
      </span>
    ) : null;

  const userChip = (
    <span className="bt-user">
      {h.login} <span className="bt-dim">{h.role}</span>
    </span>
  );

  return (
    <div
      className="bt-root"
      data-flat={flat ? 'true' : undefined}
      data-graphs={prefs.graphs}
      data-has-action={action ? 'true' : 'false'}
      data-screen={screen}
    >
      <div className="bt-tray">
        <header className="bt-top">
          <div className="bt-tile bt-brand" data-tile tabIndex={-1}>
            <strong className="bt-brand__name">{h.product}</strong>
            <span className="bt-brand__state">
              <span className="bt-state" data-c="ok">
                <span aria-hidden="true">✓</span> {h.status}
              </span>
              <span className="bt-state" data-c="accent">
                <span aria-hidden="true">●</span> {h.live}
              </span>
            </span>
          </div>
          <nav className="bt-tile bt-menu" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a) => (
                <li key={a.id}>
                  <Entry item={a} className="bt-menu__item" />
                </li>
              ))}
            </ul>
          </nav>
          <div className="bt-tile bt-cmd" data-tile tabIndex={-1}>
            <button
              type="button"
              className="bt-cmd__btn"
              onClick={openPalette}
              aria-haspopup="dialog"
            >
              <span className="bt-prompt" aria-hidden="true">
                ❯
              </span>
              <span className="bt-caret" aria-hidden="true">
                ▍
              </span>
              <span className="bt-cmd__ph">{sh.commandsSearch}</span>
              <kbd className="bt-kbd">{sh.paletteHint}</kbd>
            </button>
            {userChip}
          </div>
          <div className="bt-tile bt-bar">
            <button
              type="button"
              className="bt-bar__menu"
              aria-expanded={sheet}
              aria-controls="bt-sheet"
              onClick={() => setSheet(true)}
            >
              <span aria-hidden="true">☰</span> {sh.menuHere}: {nav.area.label}
            </button>
            <Link className="bt-bar__need" to={href('overview')} aria-label={sh.needsYou}>
              <span aria-hidden="true">{waitingN > 0 ? '◷' : '✓'}</span>
              {waitingN > 0 ? ` ${waitingN}` : ''}
              <span className="kit-sr">{sh.needsYou}</span>
            </Link>
            <button
              type="button"
              className="bt-bar__cmd"
              onClick={openPalette}
              aria-label={sh.commands}
            >
              <span aria-hidden="true">❯</span>
            </button>
          </div>
        </header>

        {sheet ? (
          <div
            className="bt-sheet"
            id="bt-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={sh.areas}
          >
            <div className="bt-tile bt-sheet__top">
              <span>
                <strong>{h.product}</strong>
                <span className="bt-brand__state">
                  <span className="bt-state" data-c="ok">
                    <span aria-hidden="true">✓</span> {h.status}
                  </span>
                  <span className="bt-state" data-c="accent">
                    <span aria-hidden="true">●</span> {h.live}
                  </span>
                </span>
              </span>
              <button
                type="button"
                className="bt-pill"
                onClick={() => setSheet(false)}
                autoFocus
              >
                {sh.menuClose}
              </button>
            </div>
            <nav className="bt-sheet__areas" aria-label={sh.areas}>
              <ul>
                {nav.areas.map((a) => (
                  <li key={a.id} data-cur={a.current ? 'true' : undefined}>
                    <Entry item={a} className="bt-sheet__area" />
                    {a.current && a.sub.length > 0 ? (
                      <ul className="bt-sheet__subs" aria-label={nav.subLabel}>
                        {a.sub.map((x) => (
                          <li key={x.id}>
                            <Entry item={x} className="bt-sheet__sub" />
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </nav>
            <div className="bt-tile">{userChip}</div>
            <ul className="bt-tile bt-keys-list" aria-label={sh.keys}>
              {nav.keys.map((k) => (
                <li key={k.key}>
                  <kbd className="bt-kbd">{k.key}</kbd> {k.label}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="bt-frame" data-has-action={action ? 'true' : 'false'}>
          <Place p={p} action={actionTile} back={back} />
        </div>

        <main id="screen" tabIndex={-1} className="bt-main">
          <Body {...p} />
        </main>

        <footer className="bt-bottom">
          <ul className="bt-tile bt-keys" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd className="bt-kbd">{k.key}</kbd> {k.label}
              </li>
            ))}
          </ul>
          <p className="bt-tile bt-asof">
            {ui.asOfLabel} {data.asOf}
          </p>
        </footer>
      </div>

      <dialog
        ref={dlg}
        className="bt-palette"
        aria-label={sh.commandsTitle}
        onClick={(e) => {
          if (e.target === dlg.current) closePalette();
        }}
        onClose={() => opener.current?.focus?.()}
      >
        <div className="bt-palette__in">
          <label className="bt-palette__search">
            <span className="bt-prompt" aria-hidden="true">
              ❯
            </span>
            <input
              ref={search}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={sh.commandsSearch}
              aria-label={sh.commandsSearch}
            />
            <kbd className="bt-kbd">{sh.paletteHint}</kbd>
          </label>
          {shown.length === 0 ? (
            <p className="bt-dim">{sh.commandsEmpty}</p>
          ) : (
            <ul className="bt-palette__rows">
              {shown.map((c) => (
                <li key={c.id}>
                  {c.href ? (
                    <Link className="bt-palette__row" to={c.href} onClick={closePalette}>
                      <span>{c.label}</span>
                      <span className="bt-dim">{c.hint}</span>
                    </Link>
                  ) : (
                    <span className="bt-palette__row" aria-disabled="true">
                      <span>
                        {c.label} <small>{sh.notBuilt}</small>
                      </span>
                      <span className="bt-dim">{c.hint}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <ul className="bt-keys-list" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd className="bt-kbd">{k.key}</kbd> {k.label}
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </div>
  );
}
