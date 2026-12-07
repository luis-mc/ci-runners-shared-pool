// Setup's pages live under /pool (CRSP724); the tab row of the old Setup is gone. The GitHub App page keeps its test here,
// and every address of the old Setup answers Not found (no redirects). The new pages have their own tests under crsp/.
import { cleanup, screen } from '@testing-library/react';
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

describe('the Setup pages', () => {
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
    '/setup/pool',
    '/setup/pool/runners',
    '/setup/shared',
    '/setup/repositories',
    '/pool/now',
    '/pool/history',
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
