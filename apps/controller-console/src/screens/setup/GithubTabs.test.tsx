// CRSP772 (prototype `pages217.GithubAppScreen`, `GH_TABS`): the GitHub App page has Repositories, Webhooks, Permissions,
// People and Settings at `?tab=` (no query for Repositories); each tab holds what the API tells.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, repository, signedIn } from '../../testing/mock';

afterEach(cleanup);

const missed = repository({
  id: 8,
  full_name: 'octo/late',
  name: 'late',
  pool_on: true,
  webhook: {
    mode: 'webhook',
    last_delivery_at: '2026-12-01T09:00:00Z',
    last_result: 'missed',
    failures_in_a_row: 0,
  },
});

const world = () =>
  signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [repository(), missed],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/github/installations', {
      items: [
        {
          id: 1,
          account_login: 'octo',
          account_type: 'User',
          suspended: false,
          repository_selection: 'all',
          missing_permissions: ['secrets'],
        },
      ],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/github/app-health', { gone: false })
    .on('GET', '/api/v1/github/org-pools', { items: [] })
    .on('GET', '/api/v1/pool/name', { name: 'home' })
    .on('GET', '/api/v1/users', { items: [] })
    .on('GET', '/api/v1/auth/cli/tokens', { items: [] });

const open = async (tab: string) => {
  renderApp(world(), `/pool/shared/github${tab ? `?tab=${tab}` : ''}`);
  await screen.findByRole('tablist', { name: 'GitHub App sections' });
};
const tablist = () => screen.getByRole('tablist', { name: 'GitHub App sections' });

describe('GitHub App page tabs', () => {
  it('has the prototype tabs in order, Repositories selected without a query', async () => {
    await open('');
    expect(
      within(tablist())
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Repositories', 'Webhooks', 'Permissions', 'People', 'Settings']);
    expect(
      within(tablist()).getByRole('tab', { name: 'Repositories', selected: true }),
    ).toBeTruthy();
  });

  it('Repositories: each repository with what the App knows of it', async () => {
    await open('');
    const table = await screen.findByRole('table', { name: 'Repositories the App sees' });
    expect(within(table).getByRole('link', { name: 'octo/app' })).toBeTruthy();
    expect(within(table).getByRole('link', { name: 'octo/late' })).toBeTruthy();
    expect(screen.getByText(/This list is read only/)).toBeTruthy();
  });

  it('Webhooks: whether they deliver and the last delivery of each repository', async () => {
    await open('webhooks');
    expect(await screen.findByText('1 repository missed a delivery')).toBeTruthy();
    expect(
      screen.getByRole('table', { name: 'Last delivery of each repository' }),
    ).toBeTruthy();
  });

  it('Permissions: what each installation lacks', async () => {
    await open('permissions');
    const table = await screen.findByRole('table', {
      name: 'Permissions by installation',
    });
    expect(within(table).getByText('missing: secrets')).toBeTruthy();
  });

  it('Permissions: an empty list says so in a sentence', async () => {
    renderApp(
      world().on('GET', '/api/v1/github/installations', {
        items: [],
        stale: { stale: false },
      }),
      '/pool/shared/github?tab=permissions',
    );
    expect(
      await screen.findByText('The App is not installed on an account yet.'),
    ).toBeTruthy();
  });

  it('People: the people who may sign in and the CLI tokens', async () => {
    await open('people');
    expect(await screen.findByRole('heading', { name: /CLI tokens/i })).toBeTruthy();
  });

  it('Settings: the App, the pool name and the App key', async () => {
    await open('settings');
    expect(await screen.findByRole('link', { name: 'Rename the pool' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'GitHub App key' })).toBeTruthy();
    expect(screen.getByText('installed')).toBeTruthy();
  });

  it('pressing a tab shows its content; an unknown tab opens Repositories', async () => {
    await open('nope');
    expect(
      await screen.findByRole('table', { name: 'Repositories the App sees' }),
    ).toBeTruthy();
    fireEvent.click(within(tablist()).getByRole('tab', { name: 'Webhooks' }));
    expect(
      await screen.findByRole('table', { name: 'Last delivery of each repository' }),
    ).toBeTruthy();
  });
});
