// LOOK336 (replaces the CRSP772 tab test): the repository page is ONE page, everything open, no tabs. An old `?tab=`
// address opens the same page; the parts keep their `#anchors`. D599: no live data (no last jobs, no live line).
import { cleanup, screen, waitFor } from '@testing-library/react';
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

const open = async (query = '') => {
  renderApp(world(), `/pool/repositories/octo/app${query}`);
  await screen.findByRole('heading', { level: 1, name: 'app' });
  // D755: the loading page shows the same title, so wait for the data before anything else.
  await waitFor(() => expect(screen.queryByText(/Loading the repository/)).toBeNull());
};
const h2 = (name: string | RegExp) => screen.findByRole('heading', { level: 2, name });

describe('repository page, one page', () => {
  it('shows the name as the title with the owner under it (D755)', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1, name: 'app' })).toBeTruthy();
    const head = screen.getByRole('heading', { level: 1, name: 'app' }).closest('header');
    expect(head?.querySelector('.ds-page-header__sub')?.textContent).toBe('octo');
  });

  it('has no tabs', async () => {
    await open();
    expect(screen.queryByRole('tablist', { name: 'app sections' })).toBeNull();
    for (const t of ['runs-on', 'Rules', /^Advice/])
      expect(screen.queryByRole('tab', { name: t })).toBeNull();
  });

  it('holds every part open on the one page', async () => {
    await open();
    for (const t of [
      /^Where its jobs go/,
      /^Getting ready/,
      'Its runs',
      'Switch to crsp runners',
      'Policy',
      'Hosted fallback',
      'Extra packages',
      'How its jobs are routed',
      'Stop using the pool',
      'CI checks',
      'Job slots',
    ])
      expect(await h2(t)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Job sizes' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Guardrails' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Checked live by crsp' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Runs now' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Repair' })).toBeTruthy();
  });

  it('has the one Save of the form and no second one', async () => {
    await open();
    expect(screen.getAllByRole('button', { name: /^Save/ })).toHaveLength(1);
  });

  it('shows no live data: no last jobs, no live line, no machines used (D599)', async () => {
    await open();
    expect(
      screen.queryByRole('heading', { level: 2, name: /^Its last jobs/ }),
    ).toBeNull();
    expect(screen.queryByText('Machines used')).toBeNull();
    expect(
      screen.queryByText(/Checked against the machines that are online now/),
    ).toBeNull();
    expect(screen.getByText('Repository')).toBeTruthy();
  });

  it('the head is the short name with its state only', async () => {
    await open();
    expect(screen.queryByText(/^Uses the pool\./)).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'State' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'More' })).toBeNull();
  });

  it('an old ?tab= address opens the same page', async () => {
    await open('?tab=rules');
    expect(await h2('Policy')).toBeTruthy();
    expect(await h2(/^Where its jobs go/)).toBeTruthy();
  });

  it('an address with a part opens the page with that part on it', async () => {
    cleanup();
    renderApp(world(), '/pool/repositories/octo/app#hosted-fallback');
    expect(await h2('Hosted fallback')).toBeTruthy();
    expect(document.getElementById('hosted-fallback')).toBeTruthy();
  });
});
