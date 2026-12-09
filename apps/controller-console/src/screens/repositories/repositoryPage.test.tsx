// CRSP514: the repository page shows its title once, the needs first, and one meaning per word; the pool list's
// bar counts every ticked row.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, repository, signedIn } from '../../testing/mock';
import type { Schemas } from '../../api/api';
import { STEP_HELP, STEP_WORDS } from './Rollout';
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

  it('puts What this repository needs first in the Runners tab, before Extra packages', async () => {
    renderApp(page(), '/pool/repositories/octo/app?tab=runners');
    const needs = (
      await screen.findByRole('heading', { name: 'What this repository needs' })
    ).closest('.ds-pane') as HTMLElement;
    const packages = (
      await screen.findByRole('heading', { name: 'Extra packages' })
    ).closest('.ds-pane')!;
    expect(
      needs.compareDocumentPosition(packages) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('never says variables ok next to needs a fix', async () => {
    renderApp(page(), '/pool/repositories/octo/app');
    const checks = (await screen.findByRole('region', {
      name: 'Checked live by crsp',
    })) as HTMLElement;
    await within(checks).findByText(
      'The variables are saved; a need still waits for a fix.',
    );
    expect(within(checks).queryByText('Repository variables are set.')).toBeNull();
    const r = repository({ pool_on: true, needs_status: 'needs_fix' });
    expect(variableStatus(r)).toEqual({ kind: 'info', word: 'saved' });
    expect(
      variableStatus(repository({ pool_on: true, needs_status: 'ready' })).word,
    ).toBe('variables ok');
  });

  it('the first rollout step is No trial, never a second meaning of on and off', () => {
    expect(STEP_WORDS.off).toBe('No trial');
    expect(STEP_HELP.off).not.toMatch(/No trial/);
  });
});

describe('pool list bar', () => {
  it('counts a ticked row of Using the pool, and says why the primary waits', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', {
      items: [
        repository({ id: 1, full_name: 'octo/off', name: 'off', pool_on: false }),
        repository({
          id: 9,
          full_name: 'octo/live',
          name: 'live',
          pool_on: true,
          needs_status: 'ready',
        }),
      ],
      stale: { stale: false },
    });
    renderApp(api, '/pool/repositories');
    const using = await screen.findByRole('region', { name: /^Using the pool/ });
    expect(screen.getByText('Nothing selected')).toBeTruthy();
    fireEvent.click(within(using).getByRole('checkbox', { name: /^octo\/live/ }));
    expect(await screen.findByText('1 selected')).toBeTruthy();
    expect(screen.queryByText('0 selected')).toBeNull();
    expect(
      screen.getByText(
        'The ticked repositories use the pool already. Turn them off in Using the pool.',
      ),
    ).toBeTruthy();
  });
});
