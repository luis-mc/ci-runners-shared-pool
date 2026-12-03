// The Radar Pool, Jobs and Run (CRSP508): the arrangement of each template over real-shaped data and slots.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RunScreenData } from '../../registry';
import { RADAR_LAYOUT } from '../index';
import { fixtureData } from '../overviewFixture';
import { RadarJobs } from './RadarJobs';
import { RadarPool } from './RadarPool';
import { RadarRun, runStatus, runStepJobs } from './RadarRun';

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(cleanup);

const poolSlots = {
  tabs: <nav data-s="tabs" />,
  tiles: <p data-s="tiles" />,
  outlet: <p data-s="outlet" />,
};

function pool(tab: 'overview' | 'jobs', tiles = true) {
  return render(
    <MemoryRouter>
      <RadarPool
        title="Pool"
        lead="What runs."
        data={{ tab, overview: fixtureData() }}
        slots={{ ...poolSlots, ...(tiles ? {} : { tiles: null }) }}
      >
        <p>console page</p>
      </RadarPool>
    </MemoryRouter>,
  );
}

describe('RadarPool', () => {
  it('is the pool screen of the radar entry, and the jobs and run screens too', () => {
    expect(RADAR_LAYOUT.screens?.pool).toBe(RadarPool);
    expect(RADAR_LAYOUT.screens?.jobs).toBe(RadarJobs);
    expect(RADAR_LAYOUT.screens?.run).toBe(RadarRun);
  });
  it('draws the head, the counts, the map and then the open tab, in that order, and no tab row', () => {
    const { container } = pool('overview');
    expect(screen.queryByText('console page')).toBeNull();
    expect(container.querySelector('[data-s="tabs"]')).toBeNull();
    const order = [
      container.querySelector('h1'),
      container.querySelector('.rdr-readout--wide [data-s="tiles"]'),
      container.querySelector('svg.rdr-svg'),
      container.querySelector('.rdr-sections [data-s="outlet"]'),
    ];
    for (const el of order) expect(el).not.toBeNull();
    for (let i = 1; i < order.length; i += 1)
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
  });
  it('draws no map on the other tabs, and no counts where the console gives none', () => {
    const { container } = pool('jobs', false);
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
    expect(container.querySelector('.rdr-readout')).toBeNull();
    expect(container.querySelector('[data-s="outlet"]')).not.toBeNull();
  });
  it('draws no map until the live pool has arrived', () => {
    const { container } = render(
      <MemoryRouter>
        <RadarPool title="Pool" lead="" data={{ tab: 'overview' }} slots={poolSlots}>
          <p>console page</p>
        </RadarPool>
      </MemoryRouter>,
    );
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
    expect(container.querySelector('[data-s="outlet"]')).not.toBeNull();
  });
});

describe('RadarJobs', () => {
  const slots = { list: <p data-s="list" />, actions: <p data-s="actions" /> };
  it('puts the seven gates over the list and the export under it', () => {
    const { container } = render(
      <MemoryRouter>
        <RadarJobs title="Jobs" lead="" data={{ overview: fixtureData() }} slots={slots}>
          <p>console page</p>
        </RadarJobs>
      </MemoryRouter>,
    );
    const gates = container.querySelector('ol.rdr-gates');
    expect(gates?.querySelectorAll('li').length).toBe(7);
    const list = container.querySelector('[data-s="list"]');
    const actions = container.querySelector('[data-s="actions"]');
    expect(
      gates!.compareDocumentPosition(list!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      list!.compareDocumentPosition(actions!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it('draws the list alone before the live pool has arrived', () => {
    const { container } = render(
      <MemoryRouter>
        <RadarJobs title="Jobs" lead="" data={undefined} slots={slots}>
          <p>console page</p>
        </RadarJobs>
      </MemoryRouter>,
    );
    expect(container.querySelector('.rdr-gates')).toBeNull();
    expect(container.querySelector('[data-s="list"]')).not.toBeNull();
  });
});

const run: RunScreenData = {
  id: 4120,
  repository: 'octo/app',
  jobs: [
    { id: 1, name: 'unit', state: 'running', update: 'running 2 min' },
    {
      id: 2,
      name: 'lint',
      state: 'queued',
      waitReason: 'free_slot',
      update: 'waits for a slot',
    },
    {
      id: 3,
      name: 'deploy',
      state: 'queued',
      waitReason: 'no_runner_with_labels',
      update: '',
    },
    {
      id: 4,
      name: 'build',
      state: 'done',
      result: 'cancelled',
      update: 'cancelled after 47 s',
    },
    { id: 5, name: 'test', state: 'done', result: 'failure', update: 'failure' },
  ],
};

describe('RadarRun', () => {
  const slots = { head: <h1>Run head</h1>, details: <p data-s="details" /> };
  const show = (data: RunScreenData | undefined) =>
    render(
      <MemoryRouter>
        <RadarRun title="Run" lead="" data={data} slots={slots}>
          <p>console page</p>
        </RadarRun>
      </MemoryRouter>,
    );
  it('puts each job of the run in its step', () => {
    const jobs = runStepJobs(run.jobs);
    expect(jobs.map((j) => [j.name, j.step, j.tone])).toEqual([
      ['unit', 'running', 'info'],
      ['lint', 'room', 'warn'],
      ['deploy', 'finding', 'problem'],
      ['build', 'finished', 'off'],
      ['test', 'finished', 'problem'],
    ]);
  });
  it('says the state of the run in one line', () => {
    expect(runStatus(run)).toBe(
      'Run 4120 on octo/app: 2 of 5 jobs finished, 1 running, 2 waiting',
    );
    expect(runStatus({ id: 7, repository: 'octo/app', jobs: [] })).toBe(
      'Run 7 on octo/app: no jobs',
    );
  });
  it('draws the head, then the board of the run, then the console details', () => {
    const { container } = show(run);
    const board = screen.getByRole('region', {
      name: 'Where the jobs are',
    }).parentElement!;
    expect(within(board).getByRole('status').textContent).toContain('Run 4120');
    expect(board.querySelectorAll('.ds-stepboard__cell').length).toBe(6);
    expect(within(board).getByText('lint')).toBeTruthy();
    const head = container.querySelector('h1')!;
    const details = container.querySelector('[data-s="details"]')!;
    expect(
      head.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      board.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it('keeps the console details one fold away, closed at the start (wave 4)', () => {
    const { container } = show(run);
    const fold = container.querySelector('details.ds-disclosure') as HTMLDetailsElement;
    expect(fold.open).toBe(false);
    expect(fold.querySelector('summary')?.textContent).toBe(
      'The run: facts, job graph, savings, timeline and jobs',
    );
    expect(fold.querySelector('[data-s="details"]')).not.toBeNull();
  });
  it('shows the same jobs as a table', () => {
    show(run);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(document.querySelector('.ds-stepboard__table')).not.toBeNull();
  });
  it('draws no board before the run has arrived', () => {
    show(undefined);
    expect(screen.queryByRole('region', { name: 'Where the jobs are' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Run head' })).toBeTruthy();
  });
});
