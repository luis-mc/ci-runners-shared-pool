// Concept 01, Night Shift: one compact bar (menu, sub-pages and a shell prompt for the place), tonal sections,
// big quiet numerals, keycaps for the keys. Words come only from the data.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './style.css';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { Echo } from './parts.tsx';
import { BODIES } from './screens.tsx';

function Entry({ item, small }: { item: NavAreaItem | NavSubItem; small?: boolean }) {
  const cls = small ? 'c01-tab c01-tab--sub' : 'c01-tab';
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

function Palette({ p, onClose }: { p: ConceptProps; onClose: () => void }) {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const ref = useRef<HTMLInputElement>(null);
  const sh = p.ui.shell;
  useEffect(() => ref.current?.focus(), []);
  const list = useMemo(
    () =>
      p.nav.commands.filter((c) =>
        c.label.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [p.nav.commands, q],
  );
  const first = list.find((c) => c.href);
  return (
    <div
      className="c01-pal"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="c01-pal__box"
        role="dialog"
        aria-modal="true"
        aria-label={sh.commandsTitle}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <label className="c01-pal__in">
          <span aria-hidden="true">❯</span>
          <input
            ref={ref}
            type="text"
            value={q}
            aria-label={sh.commandsSearch}
            placeholder={sh.commandsSearch}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && first?.href) {
                nav(first.href);
                onClose();
              }
            }}
          />
        </label>
        {list.length === 0 ? (
          <p className="c01-hint">{sh.commandsEmpty}</p>
        ) : (
          <ul>
            {list.map((c) => (
              <li key={c.id}>
                {c.href ? (
                  <Link to={c.href} onClick={onClose}>
                    <span>{c.label}</span>
                    <small>{c.hint}</small>
                    <code>{c.realPath}</code>
                  </Link>
                ) : (
                  <span aria-disabled="true" className="c01-pal__off">
                    <span>{c.label}</span>
                    <small>{c.hint}</small>
                    <code>{c.realPath}</code>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function Concept01(props: ConceptProps) {
  const { data, ui, screen, nav } = props;
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const Body = BODIES[screen];

  useEffect(() => setMenu(false), [screen]);

  // Keys of the real bar: Ctrl+K and / open the commands, j and k move between rows, Enter opens one.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === 'j' || e.key === 'k') {
        const rows = Array.from(
          document.querySelectorAll<HTMLElement>('.c01 [data-row], .c01 .c01-row'),
        );
        if (rows.length === 0) return;
        const at = rows.findIndex((r) => r.contains(document.activeElement));
        const next = Math.max(
          0,
          Math.min(rows.length - 1, at + (e.key === 'j' ? 1 : -1)),
        );
        const r = rows[next]!;
        r.tabIndex = -1;
        r.focus();
      } else if (e.key === 'Enter') {
        const a = document.activeElement as HTMLElement | null;
        if (a?.matches('[data-row], .c01-row'))
          a.querySelector<HTMLElement>('a, button')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const currentSub = nav.sub.find((s) => s.current);
  const segs = [
    nav.area.label,
    ...(currentSub ? [currentSub.label] : []),
    ...nav.trail
      .map((c) => c.label)
      .filter((l) => l !== currentSub?.label && l !== nav.area.label),
  ];

  return (
    <div className="c01-app">
      {palette ? <Palette p={props} onClose={() => setPalette(false)} /> : null}
      <header className="c01-bar" data-open={menu ? 'true' : 'false'}>
        <div className="c01-bar__top">
          <span className="c01-brand">
            <span aria-hidden="true">▍</span>
            {h.product}
          </span>
          <button
            type="button"
            className="c01-btn c01-menubtn"
            aria-expanded={menu}
            aria-controls="c01-areas"
            onClick={() => setMenu((o) => !o)}
          >
            {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
          </button>
          <nav id="c01-areas" className="c01-areas" aria-label={sh.areas}>
            <ul>
              {nav.areas.map((a) => (
                <li key={a.id}>
                  <Entry item={a} />
                </li>
              ))}
            </ul>
          </nav>
          <p className="c01-live">
            <span>
              <span aria-hidden="true">✓</span> {h.status}
            </span>
            <span>
              <span className="c01-pulse" aria-hidden="true">
                ●
              </span>{' '}
              {h.live}
            </span>
          </p>
          <span className="c01-tools-r">
            <button
              type="button"
              className="c01-btn c01-cmdbtn"
              aria-expanded={palette}
              onClick={() => setPalette(true)}
            >
              {sh.commands} <kbd>{sh.paletteHint}</kbd>
            </button>
            <button type="button" className="c01-btn c01-user">
              {h.login}
            </button>
          </span>
        </div>
        <div className="c01-bar__prompt">
          <p className="c01-prompt" aria-label={nav.place.words}>
            <span className="c01-prompt__g" aria-hidden="true">
              ~
            </span>
            {segs.map((s, i) => (
              <span key={`${s}-${i}`} className="c01-prompt__seg">
                <span aria-hidden="true">/</span>
                {s}
              </span>
            ))}
            <span className="c01-prompt__g" aria-hidden="true">
              ❯
            </span>
            <Echo cli={head.cli} />
            <span className="c01-caret c01-caret--p" aria-hidden="true">
              ▌
            </span>
          </p>
          {nav.sub.length > 0 ? (
            <nav className="c01-subs" aria-label={nav.subLabel}>
              <ul>
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <Entry item={x} small />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </header>
      <main id="screen" tabIndex={-1} className="c01-main">
        <div className="c01-title">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere}>
              <ol className="c01-crumbs">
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
          {head.lead ? <p className="c01-lead">{head.lead}</p> : null}
        </div>
        <Body
          data={data}
          ui={ui}
          href={props.href}
          wizardHref={props.wizardHref}
          wizardState={props.wizardState}
        />
      </main>
      <footer className="c01-foot">
        <ul className="c01-keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
        <p>
          {ui.asOfLabel} {data.asOf}
        </p>
      </footer>
    </div>
  );
}
