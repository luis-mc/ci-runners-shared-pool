// CRSP770, LOOK350: the Pool pages have the prototype's top: the title with no lead sentence and no separate freshness
// line. Timeline, Board and History show Runs or Jobs with the Runs | Jobs switch (`?show=jobs`); the 13 views of
// LOOK264, the Live | History tab row and the Issues tab left with their screens.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../testing/mock';

afterEach(cleanup);

const api = () =>
  signedIn()
    .on('GET', '/api/v1/runs', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/machines', { items: [] });

describe('Pool pages (CRSP770, LOOK350)', () => {
  it.each(['/pool/timeline', '/pool/board', '/pool/history'])(
    '%s: the title Runs, the Runs | Jobs switch with Runs pressed, no view row of 13',
    async (path) => {
      renderApp(api(), path);
      expect(await screen.findByRole('heading', { level: 1, name: 'Runs' })).toBeTruthy();
      const show = await screen.findByRole('group', { name: 'Show' });
      expect(
        within(show).getByRole('button', { name: 'Runs', pressed: true }),
      ).toBeTruthy();
      expect(screen.queryByRole('tablist', { name: 'View' })).toBeNull();
      expect(screen.queryByRole('tablist', { name: 'Runs sections' })).toBeNull();
      expect(screen.queryByText(/Last change .*, from the runner/)).toBeNull();
    },
  );

  it.each(['/pool/timeline', '/pool/board', '/pool/history'])(
    '%s?show=jobs: the title Jobs and Jobs pressed',
    async (path) => {
      renderApp(api(), `${path}?show=jobs`);
      expect(await screen.findByRole('heading', { level: 1, name: 'Jobs' })).toBeTruthy();
      expect(
        within(await screen.findByRole('group', { name: 'Show' })).getByRole('button', {
          name: 'Jobs',
          pressed: true,
        }),
      ).toBeTruthy();
    },
  );

  it('the Pool tab row reads Repositories, Timeline, Board, Radar, Pool map, History and lights the page', async () => {
    renderApp(api(), '/pool/board');
    const row = await screen.findByRole('tablist', { name: 'Pool sections' });
    const tabs = within(row).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Repositories',
      'Timeline',
      'Board',
      'Radar',
      'Pool map',
      'History',
    ]);
    expect(within(row).getByRole('tab', { name: 'Board', selected: true })).toBeTruthy();
  });

  it('Repositories: title with no lead sentence', async () => {
    renderApp(api(), '/repositories');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Repositories' }),
    ).toBeTruthy();
    expect(screen.queryByText(/active across/)).toBeNull();
  });
});
