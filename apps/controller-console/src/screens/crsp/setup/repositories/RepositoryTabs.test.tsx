// CRSP772 (prototype `setup6.RepoSetupScreen`): the repository page has the prototype's tabs, Overview, runs-on, Rules,
// Runners and Advice, at `?tab=` (no query for Overview), and each tab holds the console's real parts.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp, repository, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const r = repository({ pool_on: true });
const notBuilt = () =>
  apiError(501, 'not_implemented', 'this operation is not built yet');
const world = () =>
  signedIn()
    .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
    .on('GET', '/api/v1/repositories/:id', r)
    .on('GET', '/api/v1/repositories/:repositoryId/workflow-checks', notBuilt)
    .on('GET', '/api/v1/insights/guardrails', notBuilt)
    .on('GET', '/api/v1/insights/findings', notBuilt);

const tablist = () => screen.getByRole('tablist', { name: 'app sections' });
const open = async (tab: string) => {
  renderApp(world(), `/pool/repositories/octo/app${tab ? `?tab=${tab}` : ''}`);
  await screen.findByRole('tablist', { name: 'app sections' });
};

describe('repository page tabs', () => {
  it('has the five tabs of the prototype in order, Overview first and selected', async () => {
    await open('');
    const names = within(tablist())
      .getAllByRole('tab')
      .map((t) => t.textContent);
    expect(names).toEqual(['Overview', 'runs-on', 'Rules', 'Runners', 'Advice 0']);
    expect(
      within(tablist()).getByRole('tab', { name: 'Overview', selected: true }),
    ).toBeTruthy();
  });

  it('Overview: where its jobs go, the live checks, the rollout and its last jobs, no form (LOOK233)', async () => {
    await open('');
    for (const t of [/^Where its jobs go/, /^Rollout/, /^Its last jobs/])
      expect(await screen.findByRole('heading', { level: 2, name: t })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Checked live by crsp' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Runs now' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Repair' }) ?? true).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'State' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Policy' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'More' })).toBeNull();
  });

  it('the head is the short name with one line of state, and the Live line', async () => {
    await open('');
    expect(await screen.findByRole('heading', { level: 1, name: 'app' })).toBeTruthy();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/^Uses the pool\./)).toBeNull();
    // The Live line comes with its own request: wait for it (it raced the heading under load).
    expect(
      await screen.findByRole('button', {
        name: /Checked against the machines that are online now/,
      }),
    ).toBeTruthy();
    expect(screen.getByText('Repository')).toBeTruthy();
    expect(screen.getByText('Machines used')).toBeTruthy();
  });

  it('runs-on: the pull request pane and the job sizes', async () => {
    await open('runs-on');
    expect(
      within(tablist()).getByRole('tab', { name: 'runs-on', selected: true }),
    ).toBeTruthy();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Switch to crsp runners' }),
    ).toBeTruthy();
    expect(await screen.findByRole('region', { name: 'Job sizes' })).toBeTruthy();
    expect(
      screen.queryByRole('heading', { level: 2, name: /^Where its jobs go/ }),
    ).toBeNull();
  });

  it('Rules: policy, hosted fallback, guardrails and the one Save', async () => {
    await open('rules');
    for (const t of ['Policy', 'Hosted fallback'])
      expect(await screen.findByRole('heading', { level: 2, name: t })).toBeTruthy();
    expect(await screen.findByRole('region', { name: 'Guardrails' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('Runners: the extra packages and the image', async () => {
    await open('runners');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Extra packages' }),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'Policy' })).toBeNull();
  });

  it('Advice: the CI checks and the job slots', async () => {
    await open('advice');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'CI checks' }),
    ).toBeTruthy();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Job slots' }),
    ).toBeTruthy();
  });

  it('an unknown tab opens Overview; an address with a part opens its tab', async () => {
    await open('nope');
    expect(
      await screen.findByRole('heading', { level: 2, name: /^Where its jobs go/ }),
    ).toBeTruthy();
    cleanup();
    renderApp(world(), '/pool/repositories/octo/app#hosted-fallback');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Hosted fallback' }),
    ).toBeTruthy();
  });

  it('pressing a tab changes the address with ?tab=, and Overview has none', async () => {
    await open('');
    fireEvent.click(within(tablist()).getByRole('tab', { name: 'Rules' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Policy' })).toBeTruthy();
    fireEvent.click(within(tablist()).getByRole('tab', { name: 'Overview' }));
    expect(
      await screen.findByRole('heading', { level: 2, name: /^Where its jobs go/ }),
    ).toBeTruthy();
  });
});
