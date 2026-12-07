// LOOK192 (owner choice D300): Setup has three tabs, Repositories, Pool and Shared services. `/setup` opens the first, every
// Setup address lives under one tab, and an address that is gone answers Not found (no redirects).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const api = () =>
  signedIn()
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/github/repositories', {
      items: [],
      next_cursor: null,
      stale: { stale: false },
    });

// CRSP738: since RELEASE-129 Setup has five tabs (Repositories, Pool configuration, Machines, Runners, Shared services)
// and every address starts with /pool; `/setup` is the first-run page.
describe('the five Setup tabs', () => {
  it('opens the Repositories tab from /pool', async () => {
    renderApp(api(), '/pool');
    expect(
      await screen.findByRole('tab', { name: 'Repositories', selected: true }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent),
    ).toEqual(['Repositories']);
  });

  it('draws the five tabs, in order, and moves between them with the keyboard', async () => {
    renderApp(api(), '/pool/repositories');
    const tabs = await screen.findByRole('tablist', { name: 'Setup sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual([
      'Repositories',
      'Pool configuration',
      'Machines',
      'Runners',
      'Shared services',
    ]);
    const first = within(tabs).getByRole('tab', { name: 'Repositories' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(
      await screen.findByRole('tab', { name: 'Pool configuration', selected: true }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(screen.getByRole('tablist', { name: 'Setup sections' })).getByRole('tab', {
          name: 'Pool configuration',
        }),
      ),
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' });
    expect(
      await screen.findByRole('tab', { name: 'Shared services', selected: true }),
    ).toBeTruthy();
  });

  it.each([
    ['/pool/configuration', 'Pool configuration'],
    ['/pool/machines', 'Machines'],
    ['/pool/runners', 'Runners'],
    ['/pool/shared', 'Shared services'],
  ])('%s is under the %s tab', async (path, tab) => {
    renderApp(api(), path);
    expect(await screen.findByRole('tab', { name: tab, selected: true })).toBeTruthy();
  });

  it('shows the machines and the ways to the runners and sizes on Pool configuration', async () => {
    // CRSP738: the machines table is on the Machines tab; Pool configuration counts them and links to Machines.
    renderApp(api(), '/pool/configuration');
    expect(await screen.findByText('My machines')).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Open Machines' })).toBeTruthy();
    expect(screen.getByText('Sizes and backends')).toBeTruthy();
    expect(screen.getByText(/Every runner of the pool/)).toBeTruthy();
  });

  it('lists the machines on the Machines tab', async () => {
    renderApp(api(), '/pool/machines');
    expect(
      await screen.findByRole('treegrid', { name: /Every machine of the pool/ }),
    ).toBeTruthy();
  });

  it('lists the four shared services on Shared services', async () => {
    // CRSP738: the page reads the images, the registry, the settings and the pool name; Cloud overflow is "Cloud
    // connectors" and Images and caches is "Images" in the table of today.
    renderApp(
      api()
        .on('GET', '/api/v1/images', { items: [] })
        .on('GET', '/api/v1/settings', { overflow_after_minutes: 0 })
        .on('GET', '/api/v1/pool/name', { name: 'home' })
        .on('GET', '/api/v1/registry/overview', {
          where: { host: 'h:1', folder: '/r', read_only: false, running: true },
          budgets: [],
          last_7_days: { pulls: 1, builds_avoided: 0, saved_seconds: 0, bytes_pulled: 0 },
          recommendations: [],
          images: { standard: 0, custom: 0 },
          in_flight: { builds: 0, pulls: 0, pushes: 0 },
        }),
      '/pool/shared',
    );
    for (const title of ['Cloud connectors', 'Image registry', 'Images', 'GitHub App'])
      expect(await screen.findByRole('link', { name: title })).toBeTruthy();
  });

  it('opens the GitHub App page with the pool name and the way to rename it', async () => {
    renderApp(
      api().on('GET', '/api/v1/pool/name', { name: 'home' }),
      '/pool/shared/github',
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'GitHub App' }),
    ).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Rename the pool' })).toBeTruthy();
  });
});

describe('the old Setup addresses', () => {
  it.each([
    '/setup/summary',
    '/setup/machines',
    '/setup/machines/add',
    '/setup/runners',
    '/setup/runners/add',
    '/setup/images',
    '/setup/sizes',
    '/setup/cloud',
    '/setup/github',
    '/setup/repos',
    '/setup/repos/add',
  ])('%s answers Not found', async (path) => {
    renderApp(api(), path);
    expect(await screen.findByText('This page does not exist.')).toBeTruthy();
  });
});
