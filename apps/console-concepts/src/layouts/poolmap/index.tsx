// Pool Map (round one c10, kept): home is a map of the pool. The real menu is the lens bar; its sub-pages sit in a
// second bar of the same kind. Screens that round one did not have are drawn in the same style (screens.tsx, ux.tsx).
import './style.css';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fmt } from '../../data.ts';
import type { LayoutProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import { Jobs } from './lists.tsx';
import { Overview } from './map.tsx';
import {
  MachinePage,
  MachinesList,
  PoolScreen,
  RepositoriesScreen,
  RunScreen,
  RunnerScreen,
  SuggestionsScreen,
} from './screens.tsx';
import { Ux } from './ux.tsx';
import { AddMachine } from './wizard.tsx';

const GLYPH: Record<string, string> = {
  overview: '◉',
  setup: '▤',
  pool: '▣',
  doctor: '✚',
  analytics: '⎇',
  settings: '⚙',
  help: '?',
};

function Entry({
  item,
  glyph,
}: {
  item: NavAreaItem | NavSubItem;
  glyph?: string | undefined;
}) {
  const inner = (
    <>
      {glyph ? (
        <span aria-hidden="true" className="pm-lens__glyph">
          {glyph}
        </span>
      ) : null}
      {item.label}
    </>
  );
  if (item.href === null)
    return (
      <span className="pm-lens__item" aria-disabled="true">
        {inner}
      </span>
    );
  return (
    <Link
      className="pm-lens__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {inner}
    </Link>
  );
}

export default function PoolMap(props: LayoutProps) {
  const { data, ui, screen, href, go, wizardHref, wizardState, nav } = props;
  const [open, setOpen] = useState(false);
  const p = { data, ui, href, go };
  const body = {
    overview: <Overview {...p} env={props} />,
    machines: <MachinesList {...props} />,
    machine: <MachinePage {...props} />,
    pool: <PoolScreen {...props} />,
    jobs: <Jobs {...p} />,
    repositories: <RepositoriesScreen {...props} />,
    suggestions: <SuggestionsScreen {...props} />,
    'add-machine': (
      <AddMachine {...p} wizardState={wizardState} wizardHref={wizardHref} />
    ),
    ux: <Ux {...props} />,
    run: <RunScreen {...props} />,
    runner: <RunnerScreen {...props} />,
  }[screen];
  const s = data.summary;
  const head = data.pages[screen];
  const sh = ui.shell;
  return (
    <div className="pm-app">
      <header className="pm-top">
        <p className="pm-brand">
          <span aria-hidden="true">&gt; </span>
          {nav.header.product}
        </p>
        <p className="pm-top__stat pm-num">
          <span className="pm-muted">{ui.tiles.machinesOnline}</span> {s.machinesOnline} /{' '}
          {s.machinesTotal} · <span className="pm-muted">{ui.tiles.queue}</span>{' '}
          {s.queueLength} · <span className="pm-muted">{ui.tiles.moneySaved}</span>{' '}
          {fmt.money(s.savedCents)}
        </p>
        <button
          type="button"
          className="pm-btn pm-menubtn"
          aria-expanded={open}
          aria-controls="pm-areas"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <nav
          id="pm-areas"
          aria-label={sh.areas}
          className="pm-lens"
          data-open={open ? 'true' : 'false'}
        >
          <ul>
            {nav.areas.map((a) => (
              <li key={a.id}>
                <Entry item={a} glyph={GLYPH[a.id]} />
              </li>
            ))}
          </ul>
        </nav>
        {nav.sub.length > 0 ? (
          <nav aria-label={nav.subLabel} className="pm-lens pm-lens--sub">
            <ul>
              {nav.sub.map((x) => (
                <li key={x.id}>
                  <Entry item={x} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>
      <main id="screen" tabIndex={-1} className="pm-page">
        {nav.trail.length > 0 ? (
          <nav aria-label={sh.youAreHere} className="pm-trail">
            <ol>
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
        <h1>
          <span aria-hidden="true">&gt; </span>
          {head.title}
        </h1>
        {head.lead ? <p className="pm-muted">{head.lead}</p> : null}
        {body}
      </main>
      <footer className="pm-foot">
        <p>
          {ui.asOfLabel} {data.asOf}
        </p>
        <ul className="pm-keys" aria-label={sh.keys}>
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
