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

describe('the three Setup tabs', () => {
  it('opens the Repositories tab from /setup', async () => {
    renderApp(api(), '/setup');
    expect(
      await screen.findByRole('tab', { name: 'Repositories', selected: true }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent),
    ).toEqual(['Setup']);
  });

  it('draws the three tabs, in order, and moves between them with the keyboard', async () => {
    renderApp(api(), '/setup/repositories');
    const tabs = await screen.findByRole('tablist', { name: 'Setup sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Repositories', 'Pool', 'Shared services']);
    const first = within(tabs).getByRole('tab', { name: 'Repositories' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(await screen.findByRole('tab', { name: 'Pool', selected: true })).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(screen.getByRole('tablist', { name: 'Setup sections' })).getByRole('tab', {
          name: 'Pool',
        }),
      ),
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' });
    expect(
      await screen.findByRole('tab', { name: 'Shared services', selected: true }),
    ).toBeTruthy();
  });

  it.each([
    ['/setup/pool', 'Pool'],
    ['/setup/pool/runners', 'Pool'],
    ['/setup/shared', 'Shared services'],
  ])('%s is under the %s tab', async (path, tab) => {
    renderApp(api(), path);
    expect(await screen.findByRole('tab', { name: tab, selected: true })).toBeTruthy();
  });

  it('shows the machines and the ways to the runners and sizes on Pool', async () => {
    renderApp(api(), '/setup/pool');
    expect(await screen.findByRole('table', { name: 'Machines' })).toBeTruthy();
    expect(screen.getByText('Sizes and backends')).toBeTruthy();
    expect(screen.getByText('Runners')).toBeTruthy();
  });

  it('lists the four shared services on Shared services', async () => {
    renderApp(api(), '/setup/shared');
    for (const title of [
      'Cloud overflow',
      'Image registry',
      'Images and caches',
      'GitHub App',
    ])
      expect(await screen.findByText(title)).toBeTruthy();
  });

  it('opens the GitHub App page with the pool name and the way to rename it', async () => {
    renderApp(
      api().on('GET', '/api/v1/pool/name', { name: 'home' }),
      '/setup/shared/github',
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
