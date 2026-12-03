// CRSP511: the Machines list and the Machine page under the Bulletin layout hand their data and parts to its
// templates; Terminal draws the same pages with no Action column and no command line.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const bulletin = {
  layout: 'bulletin',
  theme: 'bulletin-default',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};

describe('Machines under Bulletin', () => {
  it('draws the Action column, the count on each filter and the command, and no pool size cards', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', bulletin)
      .on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await waitFor(() =>
      expect(container.querySelector('.bulletin-page--machines')).not.toBeNull(),
    );
    const page = container.querySelector('.bulletin-page--machines') as HTMLElement;
    expect(
      await within(page).findByRole('columnheader', { name: 'Action' }),
    ).toBeTruthy();
    expect(
      within(page).getByRole('button', { name: 'Change the pool size' }),
    ).toBeTruthy();
    expect(within(page).getByRole('button', { name: 'Online 1' })).toBeTruthy();
    expect(within(page).getByText('crsp machine list')).toBeTruthy();
    expect(screen.queryByText('build-1: pool size')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a machine' })).toBeTruthy();
  });

  it('draws the prototype list in Terminal: the Action column, the pool size cards kept (CRSP575)', async () => {
    const api = signedIn().on('GET', '/api/v1/machines', { items: [machine()] });
    const { container } = renderApp(api, '/setup/machines');
    await screen.findByRole('button', { name: /^Online/ });
    expect(container.querySelector('.bulletin-page--machines')).toBeNull();
    expect(container.querySelector('.current-page--machines')).not.toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Action' })).toBeTruthy();
    expect(screen.queryByText('crsp machine list')).toBeNull();
    expect(screen.getByText('build-1: pool size')).toBeTruthy();
  });
});

describe('Machine under Bulletin', () => {
  it('draws the lettered sections in a grid and keeps the action and the edit bar', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/me/preferences', bulletin)
      .on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/setup/machines/m1');
    await waitFor(() =>
      expect(container.querySelector('.bulletin-grid--machine')).not.toBeNull(),
    );
    const grid = container.querySelector('.bulletin-grid--machine') as HTMLElement;
    expect(within(grid).getByRole('heading', { name: 'Facts' })).toBeTruthy();
    expect(within(grid).getByRole('heading', { name: 'Budget and slots' })).toBeTruthy();
    expect(container.querySelector('.bulletin-actions')?.textContent).toContain(
      'Stop new jobs',
    );
    await waitFor(() =>
      expect(
        container.querySelectorAll('.bulletin-jump button').length,
      ).toBeGreaterThanOrEqual(6),
    );
    expect(screen.getByText('Nothing has changed yet.')).toBeTruthy();
  });

  it('draws the plain page in Terminal', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine());
    const { container } = renderApp(api, '/setup/machines/m1');
    await screen.findByRole('button', { name: 'Stop new jobs' });
    expect(container.querySelector('.bulletin-grid--machine')).toBeNull();
  });
});
