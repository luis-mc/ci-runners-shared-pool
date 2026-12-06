// LOOK176: the header (status, update line, Needs you) and the Pool tabs per layout.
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

  it('shows the update line with a link to Updates', async () => {
    renderApp(api(), '/');
    expect(await screen.findByText('v1.4.0, up to date.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Updates' }).getAttribute('href')).toBe(
      '/settings/updates',
    );
  });
});

describe('Pool tabs', () => {
  it.each([
    ['current', 'Steps'],
    ['bulletin', 'Pool map'],
  ])('%s names its visual tab %s', async (layout, name) => {
    renderApp(api(), '/pool/history', { layout });
    const tabs = await screen.findByRole('tablist', { name: 'Pool pages' });
    expect(within(tabs).getByRole('tab', { name })).toBeTruthy();
  });

  it.each(['/', '/pool', '/pool/now'])('%s opens Now', async (from) => {
    renderApp(api(), from, { layout: 'current' });
    expect(await screen.findByRole('tab', { name: 'Now', selected: true })).toBeTruthy();
  });

  it('opens Queue analysis at /analytics/queue', async () => {
    renderApp(api(), '/analytics/queue');
    expect(await screen.findByRole('heading', { name: 'Queue analysis' })).toBeTruthy();
  });
});
