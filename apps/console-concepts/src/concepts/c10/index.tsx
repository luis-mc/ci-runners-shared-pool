// Concept 10, Pool Map (free): home is a map of the pool; the old pages are lenses in a top segmented bar.
import './style.css';
import { Link } from 'react-router-dom';
import type { ConceptProps, ScreenId } from '../../screens.ts';
import { fmt } from '../../data.ts';
import { Jobs, MachineScreen, Machines, Repositories } from './lists.tsx';
import { Overview } from './map.tsx';
import { AddMachine } from './wizard.tsx';

const GLYPH: Record<ScreenId, string> = {
  overview: '◉',
  machines: '▤',
  machine: '▣',
  jobs: '▶',
  repositories: '⎇',
  'add-machine': '+',
};

export default function C10(props: ConceptProps) {
  const { data, ui, screen, screens, href, go, wizardHref, wizardState } = props;
  const p = { data, ui, href, go };
  const body = {
    overview: <Overview {...p} />,
    machines: <Machines {...p} />,
    machine: <MachineScreen {...p} />,
    jobs: <Jobs {...p} />,
    repositories: <Repositories {...p} />,
    'add-machine': (
      <AddMachine {...p} wizardState={wizardState} wizardHref={wizardHref} />
    ),
  }[screen];
  const s = data.summary;
  return (
    <div className="c10-app">
      <header className="c10-top">
        <p className="c10-brand">
          <span aria-hidden="true">&gt; </span>
          {ui.product}
        </p>
        <nav aria-label={ui.product} className="c10-lens">
          <ul>
            {screens.map((x) => (
              <li key={x.id}>
                <Link to={href(x.id)} aria-current={x.id === screen ? 'page' : undefined}>
                  <span aria-hidden="true" className="c10-lens__glyph">
                    {GLYPH[x.id]}
                  </span>
                  {ui.screens[x.id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="c10-top__stat c10-num">
          <span className="c10-muted">{ui.tiles.machinesOnline}</span> {s.machinesOnline}{' '}
          / {s.machinesTotal} · <span className="c10-muted">{ui.tiles.queue}</span>{' '}
          {s.queueLength} · <span className="c10-muted">{ui.tiles.moneySaved}</span>{' '}
          {fmt.money(s.savedCents)}
        </p>
      </header>
      <main id="screen" tabIndex={-1} className="c10-page">
        <h1>
          <span aria-hidden="true">&gt; </span>
          {ui.headings[screen]}
        </h1>
        {body}
      </main>
      <footer className="c10-foot">
        {ui.asOfLabel} {data.asOf}
      </footer>
    </div>
  );
}
