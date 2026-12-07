// LOOK176, CRSP708: the header (status, version link, Needs you).
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../testing/mock';

afterEach(cleanup);

const update = {
  state: 'up_to_date',
  current: '1.4.0',
  available: null,
  required: false,
  policy: 'automatic_when_idle',
  window: null,
  next_check_at: null,
  installed_at: null,
  failures: null,
  waiting_for_jobs: false,
  notes: null,
  updated: null,
};

const api = () =>
  signedIn()
    .on('GET', '/api/v1/update/status', update)
    .on('GET', '/api/v1/machines', {
      items: [machine({ id: 'm1' }), machine({ id: 'm2', state: 'draining' })],
    });

describe('header', () => {
  it('says how many machines are online and draining', async () => {
    renderApp(api(), '/');
    expect(await screen.findByText('2 of 2 machines online, 1 draining.')).toBeTruthy();
  });

  it('shows the app version at the top right, linked to Settings > Updates (CRSP708)', async () => {
    renderApp(api(), '/');
    const link = await screen.findByRole('link', { name: 'v1.4.0' });
    expect(link.getAttribute('href')).toBe('/settings/updates');
    expect(
      within(screen.getAllByRole('banner')[0] as HTMLElement).getByText('v1.4.0'),
    ).toBeTruthy();
  });

  it('has no live-updates line in the top bar (CRSP708)', async () => {
    renderApp(api(), '/');
    await screen.findByText('2 of 2 machines online, 1 draining.');
    expect(screen.queryByText('live updates')).toBeNull();
    expect(screen.queryByText(/up to date/)).toBeNull();
  });
});

describe('Queue analysis page', () => {
  it('opens Queue analysis at /analytics/queue', async () => {
    renderApp(api(), '/analytics/queue');
    expect(await screen.findByRole('heading', { name: 'Queue analysis' })).toBeTruthy();
  });
});
