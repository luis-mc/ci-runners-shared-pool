// CRSP734: the Setup repositories list and the repository page (head, then the console's other parts under More).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import { renderApp, repository, signedIn, viewer } from '../../../../testing/mock';

afterEach(cleanup);

const items = [
  repository({ id: 1, full_name: 'octo/live', name: 'live', pool_on: true }),
  repository({ id: 2, full_name: 'octo/app', name: 'app' }),
];
const withList = (api = signedIn()) =>
  api.on('GET', '/api/v1/github/repositories', { items, stale: { stale: false } });

describe('Setup repositories list', () => {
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

  it('ticks several repositories off the pool and turns them on at once (LOOK370, compare 112)', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', {
      items: [...items, repository({ id: 3, full_name: 'octo/more', name: 'more' })],
      stale: { stale: false },
    });
    renderApp(api, '/pool/repositories');
    const table = await screen.findByRole('table', { name: 'Repositories' });
    // Only a row that does not use the pool has a box.
    expect(within(table).getAllByRole('checkbox')).toHaveLength(2);
    expect(within(table).queryByRole('checkbox', { name: /live/ })).toBeNull();
    expect(screen.getByText('Nothing selected')).toBeTruthy();
    const bar = screen
      .getAllByRole('button', { name: /^Turn on$/ })
      .find((b) => !table.contains(b)) as HTMLButtonElement;
    expect(bar.disabled).toBe(true);
    fireEvent.click(
      within(table).getByRole('checkbox', { name: 'Tick app to turn it on' }),
    );
    fireEvent.click(
      within(table).getByRole('checkbox', { name: 'Tick more to turn it on' }),
    );
    expect(screen.getByText('2 selected')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on 2' }));
    expect(await screen.findByText('Review')).toBeTruthy();
  });

  // CRSP936: every repository that is on has a quiet Turn off, whatever its state; Needs you adds Fix before it.
  it('gives a repository that needs you both Fix and Turn off, and a fine one Turn off alone', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', {
      items: [
        ...items,
        repository({
          id: 3,
          full_name: 'octo/sick',
          name: 'sick',
          pool_on: true,
          problem: {
            code: 'repair_pool' as never,
            text: 'The workflow names big-box in runs-on.',
            actions: [],
          } as never,
        }),
      ],
      stale: { stale: false },
    });
    renderApp(api, '/pool/repositories');
    const table = await screen.findByRole('table', { name: 'Repositories' });
    const row = (name: string) =>
      within(table)
        .getAllByRole('row')
        .find((r) => within(r).queryByRole('link', { name })) as HTMLElement;
    const sick = row('sick');
    expect(within(sick).getByText('Needs you')).toBeTruthy();
    expect(within(sick).getByRole('button', { name: 'Fix' })).toBeTruthy();
    const off = within(sick).getByRole<HTMLButtonElement>('button', {
      name: /^Turn off/,
    });
    expect(off.disabled).toBe(false);
    expect(off.getAttribute('data-kind')).toBe('default');
    expect(within(row('live')).queryByRole('button', { name: 'Fix' })).toBeNull();
    expect(within(row('live')).getByRole('button', { name: /^Turn off/ })).toBeTruthy();
    fireEvent.click(off);
    expect(await screen.findByText('Review')).toBeTruthy();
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

  describe('Private, Public and Issues tabs (LOOK367, LOOK473)', () => {
    const issue: Schemas['DoctorFinding'] = {
      check: 'repo.vars.runner',
      subject: { kind: 'repository', id: 'octo/live', name: 'octo/live' },
      severity: 'fail',
      title: 'No online runner carries the labels',
      fix: { text: 'Add a runner with these labels.' },
      needs_admin: false,
      finding_id: 'repo.vars.runner:octo/live',
      milestone: 1,
      checked_at: '2026-12-08T10:00:00Z',
    };
    const withFindings = (found: Schemas['DoctorFinding'][]) =>
      withList()
        .on('GET', '/api/v1/doctor/findings', { items: found })
        .on('GET', '/api/v1/github/install-url', { url: 'https://github.com/apps/x' });

    it('shows Private with no issues box and a plain Issues tab at 0', async () => {
      renderApp(withFindings([]), '/pool/repositories');
      await screen.findByRole('table', { name: 'Repositories' });
      const tabs = screen.getByRole('tablist', { name: 'Repositories sections' });
      expect(
        within(tabs)
          .getByRole('tab', { name: 'Private 2' })
          .getAttribute('aria-selected'),
      ).toBe('true');
      expect(within(tabs).getByRole('tab', { name: 'Issues' })).toBeTruthy();
      expect(screen.queryByRole('region', { name: 'Repository issues' })).toBeNull();
      expect(
        await screen.findByRole('link', {
          name: /Give crsp access to more repositories/,
        }),
      ).toBeTruthy();
    });

    it('has the Public tab at ?tab=public with its own list, and the Public tab count (LOOK473, LOOK408)', async () => {
      const api = signedIn()
        .on('GET', '/api/v1/github/repositories', {
          items: [
            ...items,
            repository({
              id: 3,
              full_name: 'octo/open',
              name: 'open',
              visibility: 'public',
            }),
          ],
          stale: { stale: false },
        })
        .on('GET', '/api/v1/settings/public-repositories', {
          enabled: true,
          public_on_pool: 0,
        })
        .on('GET', '/api/v1/doctor/findings', { items: [] });
      renderApp(api, '/pool/repositories?tab=public');
      const tabs = await screen.findByRole('tablist', { name: 'Repositories sections' });
      expect(
        within(tabs).getByRole('tab', { name: 'Public 1' }).getAttribute('aria-selected'),
      ).toBe('true');
      expect(within(tabs).getByRole('tab', { name: 'Private 2' })).toBeTruthy();
      const table = await screen.findByRole('table', { name: 'Repositories' });
      expect(within(table).getByText('open')).toBeTruthy();
      expect(within(table).queryByText('app')).toBeNull();
      expect(screen.queryByText('Public repositories are off.')).toBeNull();
    });

    it('says once that Public repositories are off, and a public row cannot be turned on (LOOK473, LOOK408, D747)', async () => {
      const api = signedIn()
        .on('GET', '/api/v1/github/repositories', {
          items: [
            repository({
              id: 3,
              full_name: 'octo/open',
              name: 'open',
              visibility: 'public',
            }),
          ],
          stale: { stale: false },
        })
        .on('GET', '/api/v1/settings/public-repositories', {
          enabled: false,
          public_on_pool: 0,
        })
        .on('GET', '/api/v1/doctor/findings', { items: [] });
      renderApp(api, '/pool/repositories?tab=public');
      expect(
        (await screen.findAllByText('Public repositories are off.')).length,
      ).toBeGreaterThan(0);
      expect(
        screen.getByRole('link', { name: 'Change in Pool' }).getAttribute('href'),
      ).toBe('/pool/configuration');
      const table = await screen.findByRole('table', { name: 'Repositories' });
      expect(within(table).getByText('Public, off')).toBeTruthy();
      expect(within(table).getByRole('button', { name: /^Turn on/ })).toHaveProperty(
        'disabled',
        true,
      );
    });

    it('shows Issues N with the problem tone above 0 and opens the Issues tab at its own address', async () => {
      renderApp(withFindings([issue]), '/pool/repositories');
      const tab = await screen.findByRole('tab', { name: 'Issues 1' });
      expect(tab.getAttribute('data-tone')).toBe('problem');
      fireEvent.click(tab);
      expect(
        await screen.findByRole('region', { name: 'Repository issues' }),
      ).toBeTruthy();
      expect(screen.queryByRole('table', { name: 'Repositories' })).toBeNull();
      expect(
        screen.queryByRole('link', { name: /Give crsp access to more repositories/ }),
      ).toBeNull();
    });

    it('opens /pool/repositories/issues on the Issues tab, not a repository page', async () => {
      renderApp(withFindings([]), '/pool/repositories/issues');
      expect(await screen.findByText('No repository has an issue.')).toBeTruthy();
      expect(
        screen.getByRole('tab', { name: 'Issues' }).getAttribute('aria-selected'),
      ).toBe('true');
    });
  });
});
