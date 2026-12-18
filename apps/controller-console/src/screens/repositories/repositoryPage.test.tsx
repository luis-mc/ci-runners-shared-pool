// CRSP514: the repository page shows its title once, the needs first, and one meaning per word; the pool list's
// bar counts every ticked row.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, repository, signedIn } from '../../testing/mock';
import type { Schemas } from '../../api/api';
import { variableStatus } from './Repositories';

afterEach(cleanup);

type Needs = Schemas['RepositoryNeeds'];
const waiting = {
  repository_id: 7,
  full_name: 'octo/app',
  status: 'needs_fix',
  scanned_at: '2026-12-02T09:00:00Z',
  items: [
    {
      id: 'n1',
      status: 'needs_fix',
      action: 'change_workflow',
      container: false,
      hosted: false,
      labels: ['self-hosted', 'big-box'],
      served_by: [],
      jobs: [{ workflow: 'ci.yml', job: 'build', line: 3 }],
      problem: 'The workflow names big-box in runs-on.',
    },
  ],
} as unknown as Needs;

describe('repository page', () => {
  function page() {
    const r = repository({ pool_on: true, needs_status: 'needs_fix' });
    return signedIn()
      .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
      .on('GET', '/api/v1/repositories/:id', r)
      .on('GET', '/api/v1/repositories/:id/needs', waiting);
  }

  it('shows the title once, and the frame trail names the repository once', async () => {
    renderApp(page(), '/pool/repositories/octo/app');
    expect(await screen.findByRole('heading', { level: 1, name: 'app' })).toBeTruthy();
    const trail = screen.getByRole('navigation', { name: 'You are here' });
    expect(within(trail).getByText('octo/app')).toBeTruthy();
    expect(within(trail).getByRole('link', { name: 'Repositories' })).toBeTruthy();
  });

  it('puts What the jobs need on the Jobs tab, before the job sizes, and no Extra packages pane (D759, D762)', async () => {
    renderApp(page(), '/pool/repositories/octo/app?tab=jobs');
    const needs = (
      await screen.findByRole('heading', { name: 'What the jobs need' })
    ).closest('.ds-pane') as HTMLElement;
    const sizes = (await screen.findByRole('heading', { name: /^Job sizes/ })).closest(
      '.ds-pane',
    )!;
    expect(
      needs.compareDocumentPosition(sizes) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Extra packages' })).toBeNull();
  });

  it('never says variables ok next to needs a fix', () => {
    const r = repository({ pool_on: true, needs_status: 'needs_fix' });
    expect(variableStatus(r)).toEqual({ kind: 'info', word: 'saved' });
    expect(
      variableStatus(repository({ pool_on: true, needs_status: 'ready' })).word,
    ).toBe('variables ok');
  });
});
