// The Radar Overview (CRSP508): the arrangement, in the order of the review prototype, over real-shaped data.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { OverviewSlots } from '../registry';
import { RADAR_LAYOUT } from './index';
import { fixtureData } from './overviewFixture';
import { RadarOverview } from './RadarOverview';
import { VIEW_STORE } from './Workspace';

const slots: OverviewSlots = {
  notices: <p data-s="notices" />,
  tiles: <p data-s="tiles" />,
  savings: <p data-s="savings" />,
  alert: <p data-s="alert" />,
  bestNext: <p data-s="bestNext" />,
  machines: <p data-s="machines" />,
  nextToStart: <p data-s="nextToStart" />,
  labels: <p data-s="labels" />,
  timeline: <p data-s="timeline" />,
};

function show(data = fixtureData()) {
  return render(
    <MemoryRouter>
      <RadarOverview
        title="Overview"
        lead="The pool at a glance."
        data={data}
        slots={slots}
      >
        <p>console page</p>
      </RadarOverview>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(cleanup);

describe('RadarOverview', () => {
  it('is the overview screen of the radar entry', () => {
    expect(RADAR_LAYOUT.screens?.overview).toBe(RadarOverview);
  });
  it('draws the map with its seven gates, its repositories, machines and slot cells', () => {
    const { container } = show();
    const svg = container.querySelector('svg.rdr-svg');
    expect(svg).not.toBeNull();
    expect(svg?.querySelectorAll('.rdr-gate circle')).toHaveLength(7);
    expect(svg?.querySelectorAll('.rdr-repo')).toHaveLength(4);
    expect(svg?.querySelectorAll('.rdr-body')).toHaveLength(4);
    expect(svg?.querySelectorAll('.rdr-cell')).toHaveLength(10);
    expect(svg?.querySelectorAll('.rdr-cell[data-held="true"]')).toHaveLength(3);
    expect(svg?.querySelectorAll('.rdr-tok:not([data-docked])')).toHaveLength(6);
    expect(container.querySelectorAll('ol.rdr-gates li')).toHaveLength(7);
    expect(screen.getByText('Queue order')).toBeTruthy();
  });
  it('draws the board with its six columns and a row for each repository', () => {
    const { container } = show();
    const heads = [...container.querySelectorAll('.rdr-sb__heads li')].map(
      (li) => li.querySelector('span')?.textContent,
    );
    expect(heads).toEqual([
      'Queued',
      'Finding a runner',
      'Waiting for room',
      'Starting',
      'Running',
      'Finished',
    ]);
    expect(container.querySelectorAll('.rdr-sb__lane')).toHaveLength(4);
    expect(screen.getByText('Where the jobs are')).toBeTruthy();
    expect(screen.getByText('crsp: 3 running, 6 waiting, 0 finished')).toBeTruthy();
  });
  it('counts the finished jobs of each repository and keeps the order crsp gives', () => {
    const data = fixtureData();
    const done = data.running[0]!;
    const { container } = show({
      ...data,
      repositories: ['octo/zeta', done.repository],
      finished: [
        { ...done, id: 901, state: 'done', result: 'success' },
        { ...done, id: 902, state: 'done', result: 'failure' },
      ],
    });
    const lanes = [...container.querySelectorAll('.rdr-sb__lane')];
    expect(lanes[0]!.getAttribute('data-empty')).toBe('true');
    expect(lanes[0]!.querySelector('h3')!.textContent).toBe('octo/zeta');
    expect(lanes[1]!.querySelector('h3')!.textContent).toContain(done.repository);
    expect(lanes[1]!.textContent).toContain('✓ 2');
    expect(screen.getByText('crsp: 3 running, 6 waiting, 2 finished')).toBeTruthy();
  });
  it('places the slots in the order of the prototype', () => {
    const { container } = show();
    const order = [
      ...container.querySelectorAll(
        '[data-s], .rdr-readout, .rdr-ws, .rdr-board, .rdr-trio, .rdr-machines',
      ),
    ]
      .filter((el) => !el.closest('.rdr-trio') || el.classList.contains('rdr-trio'))
      .filter((el) => !el.closest('.rdr-readout') || el.classList.contains('rdr-readout'))
      .filter(
        (el) => !el.closest('.rdr-machines') || el.classList.contains('rdr-machines'),
      )
      .map(
        (el) =>
          el.getAttribute('data-s') ??
          (el.classList.contains('rdr-machines')
            ? 'rdr-machines'
            : el.className.split(' ')[0]),
      );
    expect(order).toEqual([
      'notices',
      'rdr-readout',
      'alert',
      'rdr-ws',
      'rdr-board',
      'rdr-trio',
      'rdr-machines',
      'timeline',
    ]);
    const trio = [...container.querySelectorAll('.rdr-trio [data-s]')].map((e) =>
      e.getAttribute('data-s'),
    );
    expect(trio).toEqual(['bestNext', 'nextToStart', 'labels']);
    const readout = [...container.querySelectorAll('.rdr-readout [data-s]')].map((e) =>
      e.getAttribute('data-s'),
    );
    expect(readout).toEqual(['tiles', 'savings']);
  });
  it('draws only the head and the notices while the data has not arrived', () => {
    const { container } = render(
      <MemoryRouter>
        <RadarOverview title="Overview" lead="x" data={undefined} slots={slots}>
          <p />
        </RadarOverview>
      </MemoryRouter>,
    );
    expect(container.querySelector('svg')).toBeNull();
    expect(container.querySelector('[data-s="notices"]')).not.toBeNull();
  });
  it('shows the details of a node pressed on the map, and Close lets go', () => {
    show();
    const node = screen.getByRole('button', { name: /^Job lint:/ });
    fireEvent.click(node);
    expect(screen.getByRole('complementary', { name: 'Job lint' })).toBeTruthy();
    expect(screen.getAllByText(/Gate/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('complementary', { name: 'Job lint' })).toBeNull();
  });
  it('selects with the keyboard', () => {
    show();
    const node = screen.getByRole('button', { name: /^Repository octo\/app:/ });
    node.focus();
    fireEvent.keyDown(node, { key: 'Enter' });
    expect(
      screen.getByRole('complementary', { name: 'Repository octo/app' }),
    ).toBeTruthy();
  });
  it('switches the view and remembers the choice', () => {
    const { container } = show();
    fireEvent.click(screen.getAllByRole('button', { name: /Table/ })[0] as HTMLElement);
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
    expect(container.querySelector('table.rdr-table')).not.toBeNull();
    expect(window.localStorage.getItem(VIEW_STORE)).toBe('table');
    fireEvent.click(screen.getAllByRole('button', { name: /Tree/ })[0] as HTMLElement);
    expect(container.querySelector('[role="tree"]')).not.toBeNull();
    cleanup();
    show();
    expect(window.localStorage.getItem(VIEW_STORE)).toBe('tree');
    expect(document.querySelector('[role="tree"]')).not.toBeNull();
  });
  it('still draws when the browser storage is blocked', () => {
    const real = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked');
      },
    });
    try {
      const { container } = show();
      expect(container.querySelector('svg.rdr-svg')).not.toBeNull();
      act(() => {
        fireEvent.click(
          screen.getAllByRole('button', { name: /Table/ })[0] as HTMLElement,
        );
      });
      expect(container.querySelector('table.rdr-table')).not.toBeNull();
    } finally {
      if (real) Object.defineProperty(window, 'localStorage', real);
    }
  });
  it('opens on the Tree view at phone width', () => {
    const real: unknown = Reflect.get(window, 'matchMedia');
    window.matchMedia = ((q: string) => ({
      matches: q.includes('max-width: 699px'),
      media: q,
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
    try {
      const { container } = show();
      expect(container.querySelector('[role="tree"]')).not.toBeNull();
      expect(container.querySelector('svg.rdr-svg')).toBeNull();
    } finally {
      Reflect.set(window, 'matchMedia', real);
    }
  });
});
