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

// CRSP738: since RELEASE-129 Setup has tabs and every address starts with /pool; `/setup` is the first-run page. LOOK357
// (D596): four tabs (LOOK473: Pool, Repositories, Machines, Runners); the shared services are the tabs of Pool
// (Pool, GitHub App, Images, AWS), each at its own address under it.
describe('the four Setup tabs', () => {
  it('opens the Pool tab, the first, from /pool (LOOK473, LOOK374)', async () => {
    renderApp(api(), '/pool');
    const tabs = await screen.findByRole('tablist', { name: 'Setup sections' });
    expect(within(tabs).getByRole('tab', { name: 'Pool', selected: true })).toBeTruthy();
    expect(await screen.findByRole('heading', { level: 1, name: 'Pool' })).toBeTruthy();
  });

  it('draws the four tabs, in order, and moves between them with the keyboard', async () => {
    renderApp(api(), '/pool/repositories');
    const tabs = await screen.findByRole('tablist', { name: 'Setup sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.querySelector('.ds-tab__label')?.textContent ?? t.textContent),
    ).toEqual(['Pool', 'Repositories', 'Machines', 'Runners']);
    const first = within(tabs).getByRole('tab', { name: 'Pool' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(
      await screen.findByRole('tab', { name: 'Repositories', selected: true }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(screen.getByRole('tablist', { name: 'Setup sections' })).getByRole('tab', {
          name: 'Repositories',
        }),
      ),
    );
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' });
    expect(
      await screen.findByRole('tab', { name: 'Runners', selected: true }),
    ).toBeTruthy();
  });

  it.each([
    ['/pool/configuration', 'Pool'],
    ['/pool/machines', 'Machines'],
    ['/pool/runners', 'Runners'],
    ['/pool/configuration/github', 'Pool'],
  ])('%s is under the %s tab', async (path, tab) => {
    renderApp(api(), path);
    const tabs = await screen.findByRole('tablist', { name: 'Setup sections' });
    expect(within(tabs).getByRole('tab', { name: tab, selected: true })).toBeTruthy();
  });

  it('shows the tab row of Pool configuration, with no My machines pane and no More section', async () => {
    // LOOK337, LOOK325, LOOK329: the Pool tab is the first of four tabs; the machines are on the Machines tab.
    renderApp(api(), '/pool/configuration');
    const tabs = await screen.findByRole('tablist', {
      name: 'Pool sections',
    });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.querySelector('.ds-tab__label')?.textContent ?? t.textContent),
    ).toEqual([
      'Pool',
      'GitHub App',
      'Images',
      'Job sizes',
      'Where jobs run',
      'GitHub-hosted runners',
      'AWS',
    ]);
    expect(screen.queryByText('My machines')).toBeNull();
    expect(screen.queryByRole('region', { name: 'More' })).toBeNull();
  });

  it('lists the machines on the Machines tab', async () => {
    renderApp(api(), '/pool/machines');
    expect(
      await screen.findByRole('table', { name: /Every machine of the pool/ }),
    ).toBeTruthy();
  });

  it.each([
    ['/pool/configuration/github', 'GitHub App'],
    ['/pool/configuration/images', 'Images'],
    ['/pool/configuration/aws', 'AWS'],
  ])('opens %s with the tab %s selected and the one title', async (path, tab) => {
    // LOOK357: the Images and AWS tabs open at their addresses under /pool/configuration; the page title stays.
    renderApp(
      api()
        .on('GET', '/api/v1/images', { items: [] })
        .on('GET', '/api/v1/settings', { overflow_after_minutes: 0 }),
      path,
    );
    // LOOK447: the AWS tab of a place that is off reads "AWS Off" (struck through, with the word).
    expect(
      (
        await screen.findAllByRole('tab', {
          name: (n) => n.startsWith(tab),
          selected: true,
        })
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent),
    ).toEqual(['Pool']);
  });

  it('keeps the pool name and the way to rename it on the Pool tab only', async () => {
    renderApp(
      api().on('GET', '/api/v1/pool/name', { name: 'home' }),
      '/pool/configuration/github',
    );
    expect(
      await screen.findByRole('tab', { name: 'GitHub App', selected: true }),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Rename the pool' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Pool name' })).toBeNull();
  });
});

describe('the old Setup addresses', () => {
  it.each([
    '/setup/summary',
    '/setup/cloud',
    '/setup/github',
    '/pool/shared',
    '/pool/shared/github',
    '/pool/shared/images',
    '/pool/shared/registry',
  ])('%s answers Not found', async (path) => {
    renderApp(api(), path);
    expect(await screen.findByText('This page does not exist.')).toBeTruthy();
  });
});
