// Concept 09 Blocks (round two): every section is a block with a header line (gutter bar, title, count, state badge,
// action), a body and a folded one-line form. Needs-you blocks float up and open. A command bar sits at the foot of
// the window with the key hints inside it. The real top menu and sub-page row are kept.
import './style.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { Blocks, Mark } from './blocks.tsx';
import { SCREEN_MODELS } from './screens.tsx';

function NavEntry({ item, cli }: { item: NavAreaItem | NavSubItem; cli?: boolean }) {
  if (item.href === null)
    return (
      <span className="c09-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="c09-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
      title={cli && item.cli ? item.cli : undefined}
    >
      {item.label}
    </Link>
  );
}

export default function C09(props: ConceptProps) {
  const { data, ui, screen, nav, wizardState } = props;
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const model = useMemo(() => SCREEN_MODELS[screen](props), [props, screen]);
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const go = useNavigate();

  useEffect(() => {
    setMenu(false);
    setPalette(false);
    setQ('');
  }, [screen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
        input.current?.focus();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        setPalette(true);
        input.current?.focus();
      } else if (e.key === 'Escape') {
        setPalette(false);
        setMenu(false);
        if (document.activeElement === input.current) input.current?.blur();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const found = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const first = found.find((c) => c.href !== null);

  return (
    <div className="c09" data-screen={screen}>
      <header className="c09-top">
        <span className="c09-top__brand">
          <span aria-hidden="true" className="c09-top__logo">
            ▙
          </span>{' '}
          {h.product}
        </span>
        <span className="c09-top__state">
          <Mark tone="ok">{h.status}</Mark>
          <span className="c09-live">
            <span aria-hidden="true" className="c09-live__dot">
              ●
            </span>{' '}
            {h.live}
          </span>
        </span>
        <span className="c09-top__user">
          <button
            type="button"
            className="c09-btn c09-btn--ghost"
            aria-expanded={palette}
            aria-controls="c09-palette"
            onClick={() => {
              setPalette((o) => !o);
              input.current?.focus();
            }}
          >
            {sh.commands} <kbd>{sh.paletteHint}</kbd>
          </button>
          <button type="button" className="c09-btn c09-btn--ghost">
            {h.login}
          </button>
        </span>
      </header>

      <div className="c09-menu">
        <button
          type="button"
          className="c09-menu__toggle"
          aria-expanded={menu}
          aria-controls="c09-areas"
          onClick={() => setMenu((o) => !o)}
        >
          <span aria-hidden="true">{menu ? '✕' : '☰'}</span>{' '}
          {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <div
          id="c09-areas"
          className="c09-menu__panel"
          data-open={menu ? 'true' : 'false'}
        >
          <nav className="c09-nav" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a) => (
                <li key={a.id}>
                  <NavEntry item={a} />
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav className="c09-nav c09-nav--sub" aria-label={nav.subLabel}>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <NavEntry item={x} cli />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>

      <main id="screen" tabIndex={-1} className="c09-main">
        <div className="c09-head">
          <div className="c09-head__text">
            {nav.trail.length > 0 ? (
              <nav aria-label={sh.youAreHere}>
                <ol className="c09-crumb">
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
            {head.lead ? <p className="c09-lead">{head.lead}</p> : null}
            {head.cli ? (
              <p className="c09-echo c09-echo--page" title={sh.cli}>
                <span aria-hidden="true">❯</span> <code>{head.cli}</code>
              </p>
            ) : null}
          </div>
          {model.actions ? (
            <div className="c09-head__actions">{model.actions}</div>
          ) : null}
        </div>
        {model.toolbar ? <div className="c09-pretool">{model.toolbar}</div> : null}
        <Blocks
          key={`${screen}-${wizardState}`}
          defs={model.defs}
          indexLabel={sh.youAreHere}
          cliLabel={sh.cli}
        />
        {model.footer ? <div className="c09-foot">{model.footer}</div> : null}
      </main>

      <footer className="c09-cmd">
        {palette ? (
          <nav id="c09-palette" className="c09-palette" aria-label={sh.commandsTitle}>
            {found.length === 0 ? (
              <p className="c09-dim">{sh.commandsEmpty}</p>
            ) : (
              <ul>
                {found.map((c) => (
                  <li key={c.id}>
                    {c.href ? (
                      <Link to={c.href} onClick={() => setPalette(false)}>
                        <span>{c.label}</span>
                        <small>{c.hint}</small>
                        <code>{c.realPath}</code>
                      </Link>
                    ) : (
                      <span aria-disabled="true">
                        <span>{c.label}</span>
                        <small>{c.hint}</small>
                        <code>{c.realPath}</code>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </nav>
        ) : null}
        <div className="c09-cmd__bar">
          <label className="c09-cmd__in">
            <span aria-hidden="true" className="c09-cmd__prompt">
              ❯
            </span>
            <span className="kit-sr">{sh.commandsSearch}</span>
            <input
              ref={input}
              type="text"
              value={q}
              placeholder={sh.commandsSearch}
              onFocus={() => setPalette(true)}
              onChange={(e) => {
                setQ(e.target.value);
                setPalette(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && first?.href) {
                  go(first.href);
                  setPalette(false);
                  setQ('');
                }
              }}
            />
          </label>
          <ul className="c09-hints" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> <span>{k.label}</span>
              </li>
            ))}
            <li className="c09-hints__palette">
              <kbd>{sh.paletteHint}</kbd> <span>{sh.commands}</span>
            </li>
          </ul>
          <span className="c09-cmd__time">
            {ui.asOfLabel} {data.asOf}
          </span>
        </div>
      </footer>
    </div>
  );
}
