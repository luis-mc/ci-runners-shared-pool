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
    })
    // CRSP738: the Pool pages read the live lists of runs and jobs.
    .on('GET', '/api/v1/runs', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [] })
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });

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

// CRSP738: the Pool tab row (Now, History, the layout's visual, Machines) is gone. Today each Pool page (Runs, Jobs,
// Repositories) has a Live and History switch ("Show"), and Runs has a "View" switch that names the layout's visual.
describe('Pool pages', () => {
  it.each([
    ['current', 'Steps'],
    ['bulletin', 'Pool map'],
  ])('%s names its visual view %s', async (layout, name) => {
    renderApp(api(), '/runs', { layout });
    const views = await screen.findByRole('group', { name: 'View' });
    expect(within(views).getByRole('button', { name })).toBeTruthy();
  });

  it.each(['/runs', '/jobs', '/repositories'])('%s opens Live', async (from) => {
    renderApp(api(), from, { layout: 'current' });
    const show = await screen.findByRole('group', { name: 'Show' });
    expect(
      within(show).getByRole('button', { name: 'Live', pressed: true }),
    ).toBeTruthy();
  });

  it('opens Queue analysis at /analytics/queue', async () => {
    renderApp(api(), '/analytics/queue');
    expect(await screen.findByRole('heading', { name: 'Queue analysis' })).toBeTruthy();
  });
});
