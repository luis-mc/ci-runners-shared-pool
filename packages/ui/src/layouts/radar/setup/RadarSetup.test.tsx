// The Radar setup routes (CRSP508): Pool setup, Suggestions and Look, each the arrangement of the review prototype over
// the slots the console hands over.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { RepositoriesScreenData } from '../../registry';
import { RADAR_LAYOUT } from '../index';
import { ActionBar, ActionBarSlotContext } from '../../../components/ActionBar';
import { RadarLook } from './RadarLook';
import { fixtureData } from '../overviewFixture';
import { RadarRepositories } from './RadarRepositories';
import { RadarSuggestions } from './RadarSuggestions';

afterEach(cleanup);

const repositories: RepositoriesScreenData = {
  repositories: [
    { name: 'octo/app', poolOn: true, labels: ['pool-main', 'linux'] },
    { name: 'octo/infra', poolOn: true, labels: ['pool-infra'] },
    { name: 'octo/docs', poolOn: false, labels: [] },
  ],
  carriedBy: { 'pool-main': 19, linux: 1 },
  runnersKnown: true,
};

const slots = {
  notices: <p data-s="notices" />,
  health: <p data-s="health" />,
  listNotes: <p data-s="listNotes" />,
  needsYou: <p data-s="needsYou" />,
  using: <p data-s="using" />,
  notUsing: <p data-s="notUsing" />,
  actionBar: <p data-s="actionBar" />,
  githubApp: <p data-s="githubApp" />,
  runsOnPr: <p data-s="runsOnPr" />,
  more: <p data-s="more" />,
};

describe('RadarRepositories', () => {
  it('is the repositories screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.repositories).toBe(RadarRepositories);
  });
  it('places the tiles, the route, the three groups, the bar and the two panes in the prototype order', () => {
    const { container } = render(
      <RadarRepositories title="Pool setup" lead="" data={repositories} slots={slots}>
        <p>console page</p>
      </RadarRepositories>,
    );
    const order = [...container.querySelectorAll('[data-s]')].map(
      (e) => (e as HTMLElement).dataset['s'],
    );
    expect(order).toEqual([
      'notices',
      'health',
      'listNotes',
      'needsYou',
      'using',
      'notUsing',
      'actionBar',
      'githubApp',
      'runsOnPr',
      'more',
    ]);
    expect(container.querySelector('.rdr-readout [data-s="health"]')).not.toBeNull();
    expect(container.querySelectorAll('.rdr-groups > [data-s]')).toHaveLength(3);
    expect(container.querySelectorAll('.rdr-pair > [data-s]')).toHaveLength(2);
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('keeps the action bar under the groups even when the frame has a bar slot (AC wave 5)', () => {
    const slot = document.createElement('div');
    document.body.append(slot);
    const { container } = render(
      <MemoryRouter>
        <ActionBarSlotContext.Provider value={{ slot }}>
          <RadarRepositories
            title="Pool setup"
            lead=""
            data={repositories}
            slots={{
              ...slots,
              actionBar: <ActionBar status="0 selected" primary={<b>Repair</b>} />,
            }}
          >
            <p>console page</p>
          </RadarRepositories>
        </ActionBarSlotContext.Provider>
      </MemoryRouter>,
    );
    expect(container.querySelector('.rdr-groups + .ds-action-bar')).not.toBeNull();
    expect(slot.querySelector('.ds-action-bar')).toBeNull();
    slot.remove();
  });
  it('draws a card for each repository with each label and how many runners carry it', () => {
    const { container } = render(
      <RadarRepositories title="Pool setup" lead="" data={repositories} slots={slots}>
        {null}
      </RadarRepositories>,
    );
    const cards = container.querySelectorAll('ul.rdr-route > li');
    expect(cards).toHaveLength(3);
    const app = within(cards[0] as HTMLElement);
    expect(app.getByText('octo/app')).toBeTruthy();
    expect(app.getByText('19 Runners')).toBeTruthy();
    expect(app.getByText('1 Runner')).toBeTruthy();
    // A label no runner carries is a problem, drawn with a broken wire.
    const infra = cards[1] as HTMLElement;
    expect(infra.querySelector('[data-tone="problem"]')?.textContent).toContain(
      'no runner carries it',
    );
    // A repository off the pool is drawn dashed.
    expect(cards[2]?.getAttribute('data-off')).toBe('true');
    expect(within(cards[2] as HTMLElement).getByText('none')).toBeTruthy();
  });
  it('does not call a label loose while the runners are still loading', () => {
    const { container } = render(
      <RadarRepositories
        title="Pool setup"
        lead=""
        data={{ ...repositories, carriedBy: {}, runnersKnown: false }}
        slots={slots}
      >
        {null}
      </RadarRepositories>,
    );
    expect(container.querySelector('[data-tone="problem"]')).toBeNull();
  });
  it('shows only the notices and the lower parts while the list loads', () => {
    const { container } = render(
      <RadarRepositories title="Pool setup" lead="" data={undefined} slots={slots}>
        {null}
      </RadarRepositories>,
    );
    expect(container.querySelector('[data-s="notices"]')).not.toBeNull();
    expect(container.querySelector('[data-s="health"]')).toBeNull();
    expect(container.querySelector('ul.rdr-route')).toBeNull();
  });
});

describe('RadarLook', () => {
  it('is the look screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.look).toBe(RadarLook);
  });
  it("wraps the console's Look part in the frame that sets its rows", () => {
    const data = {
      layout: 'radar',
      theme: 'radar-default',
      mode: 'dark' as const,
      textSize: 100,
      graphs: 'blocks' as const,
    };
    const { container } = render(
      <MemoryRouter>
        <RadarLook title="Look" lead="" data={data} slots={{ page: <p>the part</p> }}>
          <p>console page</p>
        </RadarLook>
      </MemoryRouter>,
    );
    expect(container.querySelector('.rdr-look')?.textContent).toBe('the part');
  });
  it('shows the console page when no part is given', () => {
    render(
      <RadarLook title="Look" lead="" data={undefined} slots={{}}>
        <p>console page</p>
      </RadarLook>,
    );
    expect(screen.getByText('console page')).toBeTruthy();
  });
});

describe('RadarSuggestions', () => {
  const rows = [
    { rank: 1, repository: 'octo/app' },
    { rank: 2, repository: 'octo/api' },
    { rank: 3, repository: 'octo/app' },
  ];
  const table = (
    <table>
      <tbody>
        {rows.map((r) => (
          <tr key={r.rank} tabIndex={0}>
            <th scope="row">{r.rank}</th>
            <td>{r.repository}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  const show = (pool = fixtureData()) =>
    render(
      <MemoryRouter>
        <RadarSuggestions
          title="Suggestions"
          lead=""
          data={{ rows, pool }}
          slots={{ page: table }}
        >
          <p>console page</p>
        </RadarSuggestions>
      </MemoryRouter>,
    );
  it('is the suggestions screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.suggestions).toBe(RadarSuggestions);
  });
  it('puts the list beside the map and the rank of each suggestion on its repository', () => {
    const { container } = show();
    expect(container.querySelector('.rdr-split__list table')).not.toBeNull();
    expect(container.querySelector('.rdr-local svg.rdr-svg')).not.toBeNull();
    const marks = [...container.querySelectorAll('.rdr-mark text')].map(
      (t) => t.textContent,
    );
    // octo/app has suggestions 1 and 3, octo/api has 2.
    expect(marks.sort()).toEqual(['1·3', '2']);
  });
  it('lights the repository of the row under the pointer and clears it on leaving', () => {
    const { container } = show();
    const row = container.querySelector('tbody tr') as HTMLElement;
    fireEvent.mouseOver(row);
    const lit = container.querySelectorAll('.rdr-repo[data-lit="true"]');
    expect(lit).toHaveLength(1);
    expect(lit[0]?.textContent).toContain('octo/app');
    fireEvent.mouseLeave(container.querySelector('.rdr-split__list') as HTMLElement);
    expect(container.querySelectorAll('.rdr-repo[data-lit="true"]')).toHaveLength(0);
  });
  it('shows only the console list while the pool is not read yet', () => {
    const { container } = render(
      <MemoryRouter>
        <RadarSuggestions
          title="Suggestions"
          lead=""
          data={{ rows, pool: undefined }}
          slots={{ page: table }}
        >
          <p>console page</p>
        </RadarSuggestions>
      </MemoryRouter>,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('table')).not.toBeNull();
  });
});
