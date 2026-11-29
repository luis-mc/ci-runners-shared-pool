// The plain baseline every slot starts with, in the real shell: the header, the seven areas, the sub-page row, the
// page title and lead, the page, the key-hint bar. Real tables, real links, real headings, no design. A concept agent
// replaces its own cNN/index.tsx and never edits this file. All words come from ConceptProps (data.ts).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import './baseline.css';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../screens.ts';
import { SCREEN_BODIES } from './Screens.tsx';
import { Cli } from './parts.tsx';

/** One menu entry: a link when the prototype has the page, an inert item (aria-disabled) when it does not. */
function NavEntry({ item }: { item: NavAreaItem | NavSubItem }) {
  if (item.href === null)
    return (
      <span className="cn-bl-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="cn-bl-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}

/** The plain baseline in the real shell. */
export function Baseline(props: ConceptProps) {
  const { data, ui, screen, href, wizardHref, wizardState, nav } = props;
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const Body = SCREEN_BODIES[screen];
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  return (
    <div className="cn-bl">
      <header className="cn-bl-header">
        <span className="cn-bl-header__product">{h.product}</span>
        <span className="cn-bl-header__state">
          <span>{h.status}</span>
          <span>{h.live}</span>
        </span>
        <span className="cn-bl-header__user">
          <button
            type="button"
            aria-expanded={palette}
            aria-controls="bl-palette"
            onClick={() => setPalette((o) => !o)}
          >
            {sh.commands} <kbd>{sh.paletteHint}</kbd>
          </button>{' '}
          <button type="button">{h.login}</button>
        </span>
      </header>
      {palette ? (
        <nav id="bl-palette" className="cn-bl-palette" aria-label={sh.commandsTitle}>
          <p>{sh.commandsSearch}</p>
          <ul>
            {nav.commands.map((c) => (
              <li key={c.id}>
                {c.href ? (
                  <Link to={c.href}>{c.label}</Link>
                ) : (
                  <span aria-disabled="true">{c.label}</span>
                )}{' '}
                <small>{c.hint}</small> <code>{c.realPath}</code>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="cn-bl-menu">
        <button
          type="button"
          className="cn-bl-menu__toggle"
          aria-expanded={open}
          aria-controls="bl-areas"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <nav
          id="bl-areas"
          className="cn-bl-nav"
          aria-label={sh.areas}
          data-open={open ? 'true' : 'false'}
        >
          <ul className="cn-bl-nav__list">
            {nav.areas.map((a) => (
              <li key={a.id}>
                <NavEntry item={a} />
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <main id="screen" tabIndex={-1}>
        {nav.trail.length > 0 ? (
          <nav aria-label={sh.youAreHere}>
            <ol className="cn-bl-inline">
              {nav.trail.map((c, i) => (
                <li key={`${c.label}-${i}`}>
                  {c.href ? (
                    <Link to={c.href}>{c.label}</Link>
                  ) : (
                    <span aria-current={i === nav.trail.length - 1 ? 'page' : undefined}>
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <h1>{head.title}</h1>
        {head.lead ? <p>{head.lead}</p> : null}
        <Cli cli={head.cli} label={sh.cli} />
        {nav.sub.length > 0 ? (
          <nav className="cn-bl-nav cn-bl-nav--sub" aria-label={nav.subLabel}>
            <ul className="cn-bl-nav__list">
              {nav.sub.map((x) => (
                <li key={x.id}>
                  <NavEntry item={x} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <Body
          data={data}
          ui={ui}
          href={href}
          wizardHref={wizardHref}
          wizardState={wizardState}
        />
      </main>
      <footer className="cn-bl-footer">
        <p>
          {ui.asOfLabel} {data.asOf}
        </p>
        <ul className="cn-bl-keys" aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
