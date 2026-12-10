// CRSP770: the Pool Repositories, Runs and Jobs pages have the prototype's top: the title with no lead sentence and no
// separate freshness line, Live and History as a tab row (Jobs adds Issues), one View tab row, and the empty wording
// inside the titled pane.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../testing/mock';

afterEach(cleanup);

const api = () =>
  signedIn()
    .on('GET', '/api/v1/runs', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/machines', { items: [] });

/** LOOK264 (D458, D470): the 13 views of Runs and Jobs, in the fixed order, in every layout. */
const VIEW_ROW = [
  'List',
  'Timeline',
  'Steps',
  'Board',
  'Radar',
  'Tree',
  'Table',
  'Pool map',
  'Gates',
  'Telemetry',
  'Yard',
  'Session',
  'Worksheet',
];

describe('Pool pages (CRSP770)', () => {
  it('Runs and Jobs: the same 13 views whatever the layout (D442)', async () => {
    for (const [path, layout] of [
      ['/runs', 'radar'],
      ['/jobs', 'radar'],
      ['/jobs', 'pixel'],
    ] as const) {
      renderApp(api(), path, { layout });
      const views = await screen.findByRole('tablist', { name: 'View' });
      expect(
        within(views)
          .getAllByRole('tab')
          .map((t) => t.textContent),
      ).toEqual(VIEW_ROW);
      cleanup();
    }
  });

  it('Runs: tabs, one view row, the empty wording in the pane, no freshness line', async () => {
    renderApp(api(), '/runs');
    const sections = await screen.findByRole('tablist', { name: 'Runs sections' });
    expect(
      within(sections).getByRole('tab', { name: 'Live', selected: true }),
    ).toBeTruthy();
    const views = screen.getByRole('tablist', { name: 'View' });
    expect(
      within(views)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(VIEW_ROW);
    expect(await screen.findByText(/No run is waiting or running here/)).toBeTruthy();
    expect(screen.queryByText(/Last change .*, from the runner/)).toBeNull();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
  });

  it('an old ?view=visual address opens the Radar picture; an unknown view opens the List', async () => {
    renderApp(api(), '/runs?view=visual');
    const views = await screen.findByRole('tablist', { name: 'View' });
    expect(
      within(views).getByRole('tab', { name: 'Radar', selected: true }),
    ).toBeTruthy();
    cleanup();
    renderApp(api(), '/runs?view=nope');
    const again = await screen.findByRole('tablist', { name: 'View' });
    expect(within(again).getByRole('tab', { name: 'List', selected: true })).toBeTruthy();
  });

  it('Jobs: Live, History and Issues tabs', async () => {
    renderApp(api(), '/jobs/issues');
    const sections = await screen.findByRole('tablist', { name: 'Jobs sections' });
    expect(
      within(sections)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Live', 'History', 'Issues 0']);
    expect(await screen.findByText(TAB_STUCK_EMPTY)).toBeTruthy();
  });

  it('Repositories: title with no lead sentence', async () => {
    renderApp(api(), '/repositories');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Repositories' }),
    ).toBeTruthy();
    expect(screen.queryByText(/active across/)).toBeNull();
  });
});

const TAB_STUCK_EMPTY = 'No job is stuck. Every waiting job waits for a free slot.';
