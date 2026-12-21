// CRSP772 (prototype `pages217.GithubAppScreen`, `GH_TABS`), LOOK357 (D596, D597): the GitHub App is one tab of Pool
// configuration at /pool/configuration/github. Its Repositories, Webhooks, Permissions, People, CLI tokens and App key are
// open panes (no second tab row); each pane holds what the API tells.
import { cleanup, screen, within } from '@testing-library/react';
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

const open = async () => {
  renderApp(world(), '/pool/configuration/github');
  await screen.findByRole('tab', { name: 'GitHub App', selected: true });
};

describe('GitHub App tab', () => {
  it('is one tab of Pool configuration with open panes and no second tab row', async () => {
    await open();
    expect(
      within(screen.getByRole('tablist', { name: 'Pool sections' }))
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
    expect(screen.queryByRole('tablist', { name: 'GitHub App sections' })).toBeNull();
  });

  it('Repositories: each repository with what the App knows of it', async () => {
    await open();
    const table = await screen.findByRole('table', { name: 'Repositories the App sees' });
    expect(within(table).getByRole('link', { name: 'octo/app' })).toBeTruthy();
    expect(within(table).getByRole('link', { name: 'octo/late' })).toBeTruthy();
    expect(screen.getByText(/This list is read only/)).toBeTruthy();
  });

  it('Webhooks: whether they deliver and the last delivery of each repository', async () => {
    await open();
    expect(await screen.findByText('1 repository missed a delivery')).toBeTruthy();
    expect(
      screen.getByRole('table', { name: 'Last delivery of each repository' }),
    ).toBeTruthy();
  });

  it('Permissions: what each installation lacks', async () => {
    await open();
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
      '/pool/configuration/github',
    );
    expect(
      await screen.findByText('The App is not installed on an account yet.'),
    ).toBeTruthy();
  });

  it('People: the people who may sign in and the CLI tokens', async () => {
    await open();
    expect(await screen.findByRole('heading', { name: /CLI tokens/i })).toBeTruthy();
  });

  it('App: the App and its owners, the App key, and the pool name only on the Pool tab', async () => {
    await open();
    expect(await screen.findByRole('heading', { name: 'GitHub App key' })).toBeTruthy();
    expect(screen.getByText('installed')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Rename the pool' })).toBeNull();
  });

  it('the old tab addresses show the same panes; an old ?tab= is ignored', async () => {
    renderApp(world(), '/pool/configuration/github?tab=webhooks');
    expect(
      await screen.findByRole('table', { name: 'Last delivery of each repository' }),
    ).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Repositories the App sees' })).toBeTruthy();
  });
});
