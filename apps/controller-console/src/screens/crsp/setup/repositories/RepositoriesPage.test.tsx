// CRSP734: the Setup repositories list and the repository page (head, then the console's other parts under More).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, repository, signedIn, viewer } from '../../../../testing/mock';

afterEach(cleanup);

const items = [
  repository({ id: 1, full_name: 'octo/live', name: 'live', pool_on: true }),
  repository({ id: 2, full_name: 'octo/app', name: 'app' }),
];
const withList = (api = signedIn()) =>
  api.on('GET', '/api/v1/github/repositories', { items, stale: { stale: false } });

describe('Setup repositories list', () => {
  it('lists the rows with the one primary Add a repository, and keeps the bulk list under More', async () => {
    renderApp(withList(), '/pool/repositories');
    const table = await screen.findByRole('table', { name: 'Repositories' });
    expect(within(table).getByRole('link', { name: 'live' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'More' })).toBeTruthy();
    expect(
      [...document.querySelectorAll('[data-kind="primary"]')].map((b) => b.textContent),
    ).toEqual(['Add a repository']);
  });

  it('has one button for each state: Turn on for a repository off the pool, a quiet Turn off for one on it (LOOK328)', async () => {
    renderApp(withList(), '/pool/repositories');
    const table = await screen.findByRole('table', { name: 'Repositories' });
    expect(within(table).getByRole('button', { name: /^Turn on/ })).toBeTruthy();
    const off = within(table).getByRole('button', { name: /^Turn off/ });
    expect(off.getAttribute('data-kind')).toBe('default');
    expect(within(table).queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(within(table).queryByRole('columnheader', { name: 'Jobs today' })).toBeNull();
  });

  it('has the GitHub access link under the list, and the filters in the list frame (LOOK328, LOOK331)', async () => {
    renderApp(
      withList().on('GET', '/api/v1/github/install-url', {
        url: 'https://github.com/apps/x/installations/new',
      }),
      '/pool/repositories',
    );
    await screen.findByRole('table', { name: 'Repositories' });
    expect(
      await screen.findByRole('link', { name: /Give crsp access to more repositories/ }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Full screen/ })).toBeNull();
  });

  it('opens the Turn off wizard from a row on the pool', async () => {
    renderApp(withList(), '/pool/repositories');
    const table = await screen.findByRole('table', { name: 'Repositories' });
    fireEvent.click(within(table).getByRole('button', { name: /^Turn off/ }));
    expect(await screen.findByText('Review')).toBeTruthy();
  });

  it('disables Turn off for a viewer', async () => {
    renderApp(
      withList().on('GET', '/api/v1/me', {
        user: viewer,
        csrf: 'tok',
        github_signin: { state: 'active', expires_at: '2026-12-17T18:30:00Z' },
      }),
      '/pool/repositories',
    );
    const table = await screen.findByRole('table', { name: 'Repositories' });
    expect(
      within(table).getByRole<HTMLButtonElement>('button', { name: /^Turn off/ })
        .disabled,
    ).toBe(true);
  });
});
