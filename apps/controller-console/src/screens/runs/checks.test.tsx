// LOOK166: the commit checks page and its words (prototype Checks7Screen; Q-R2 grant card).
import { createApiClient } from '@crsp/contract';
import { ClockProvider } from '@crsp/ui';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../api/api';
import { SessionProvider } from '../../auth/session';
import { CrumbContext, type Crumb } from '../../shell/pageCrumbs';
import { type MockApi, apiError, signedIn } from '../../testing/mock';
import { ChecksPage } from './ChecksPage';
import {
  checkLink,
  leadLine,
  neededWord,
  problemLine,
  resultLine,
  sortChecks,
  statusLine,
  timeWords,
  type CommitCheck,
  type CommitChecks,
} from './checksWords';

afterEach(cleanup);

const check = (over: Partial<CommitCheck> = {}): CommitCheck => ({
  name: 'test (node 24)',
  state: 'passed',
  external: false,
  required: true,
  ...over,
});

const data = (over: Partial<CommitChecks> = {}): CommitChecks => ({
  sha: 'a1b2c3d4e5f6',
  repository: 'octo/app',
  message: 'Retry the upload',
  branch: 'feature/retry-loop',
  pull_request: {
    number: 42,
    title: 'Retry',
    url: 'https://github.com/octo/app/pull/42',
  },
  required_known: true,
  items: [
    check({ name: 'lint', state: 'passed', seconds: 30 }),
    check({
      name: 'test (node 24)',
      state: 'failed',
      note: '2 tests failed',
      run_id: 8141,
      job_id: 77,
      where: 'build-1',
      seconds: 125,
    }),
    check({ name: 'deploy', state: 'skipped', required: false }),
    check({ name: 'vercel', state: 'queued', external: true, required: false }),
  ],
  ...over,
});

const noPr = (over: Partial<CommitChecks>): CommitChecks => {
  const { pull_request: _gone, ...rest } = data(over);
  return rest;
};

describe('checks words', () => {
  it('sorts failed first, then waiting, skipped, passed', () => {
    expect(sortChecks(data().items).map((c) => c.name)).toEqual([
      'test (node 24)',
      'vercel',
      'deploy',
      'lint',
    ]);
  });
  it('says the result, status and problem lines', () => {
    const items = data().items;
    expect(resultLine(items)).toBe(
      '1 failed, 1 waiting, 1 skipped, 1 passed of 4 checks.',
    );
    expect(statusLine(items)).toBe('4 checks, 1 failed.');
    expect(problemLine(items)).toBe(
      '1 check failed: test (node 24) (2 tests failed). 1 check was skipped.',
    );
    expect(problemLine([check()])).toBeUndefined();
  });
  it('says the time from seconds, not milliseconds (CRSP954)', () => {
    expect(timeWords(check({ seconds: 1042 }))).toBe('17 min 22 s');
    expect(timeWords(check({ state: 'queued' }))).toBe('waiting');
    expect(timeWords(check({ state: 'cancelled' }))).toBe('');
  });
  it('says unknown, never No, when the rules were not read (CRSP955)', () => {
    expect(neededWord(check({ required: false }), false)).toBe('unknown');
    expect(neededWord(check({ required: false }), true)).toBe('No');
    expect(neededWord(check({ required: true }), false)).toBe('Yes');
  });
  it('lists every failed check with its first failing step (CRSP955)', () => {
    const failed = (name: string, failed_step?: string) =>
      check({ name, state: 'failed', ...(failed_step ? { failed_step } : {}) });
    expect(
      problemLine([
        failed('lint', 'Run lint'),
        failed('unit', 'Run tests'),
        failed('e2e', 'Start the browser'),
        failed('codecov'),
      ]),
    ).toBe(
      '4 checks failed: lint (step Run lint); unit (step Run tests); e2e (step Start the browser); codecov.',
    );
  });
  it('writes the lead and the links', () => {
    expect(leadLine(data())).toBe(
      'octo/app · pull request #42 · feature/retry-loop · commit a1b2c3d',
    );
    const [bad, ext] = [data().items[1] as CommitCheck, data().items[3] as CommitCheck];
    expect(checkLink(bad)).toBe('/runs/8141/jobs/77');
    expect(checkLink(check({ name: bad.name, state: 'failed', run_id: 8141 }))).toBe(
      '/runs/8141',
    );
    expect(checkLink(ext)).toBeUndefined();
  });
});

function show(api: MockApi, path = '/runs/checks/a1b2c3d4e5f6') {
  const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ApiProvider client={client}>
        <ClockProvider>
          <SessionProvider>
            <Routes>
              <Route path="runs/checks/:sha" element={<ChecksPage />} />
            </Routes>
          </SessionProvider>
        </ClockProvider>
      </ApiProvider>
    </MemoryRouter>,
  );
}

const base = () => signedIn();

describe('Checks page', () => {
  it('hands the frame an empty trail: no page draws a breadcrumb (LOOK358, D544)', async () => {
    const api = base().on('GET', '/api/v1/commits/:sha/checks', data());
    const trails: (readonly Crumb[] | null)[] = [];
    const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
    render(
      <MemoryRouter initialEntries={['/runs/checks/a1b2c3d4e5f6']}>
        <ApiProvider client={client}>
          <ClockProvider>
            <SessionProvider>
              <CrumbContext.Provider value={(t) => trails.push(t)}>
                <Routes>
                  <Route path="runs/checks/:sha" element={<ChecksPage />} />
                </Routes>
              </CrumbContext.Provider>
            </SessionProvider>
          </ClockProvider>
        </ApiProvider>
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Retry the upload' });
    expect(trails[0]).toEqual([]);
  });

  it('shows the commit, the result line, the failed check first and links', async () => {
    const api = base().on('GET', '/api/v1/commits/:sha/checks', data());
    show(api);
    // The page keeps a title while it loads (h1 on every state); wait for the commit's own.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Retry the upload' }),
    ).toBeTruthy();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/octo\/app · pull request #42/)).toBeNull();
    expect(screen.getByText('not ready to merge')).toBeTruthy();
    expect(
      screen.getByText(/1 failed, 1 waiting, 1 skipped, 1 passed of 4 checks\./),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /1 check failed: test \(node 24\) \(2 tests failed\)\. 1 check was skipped\./,
      ),
    ).toBeTruthy();
    const rows = screen.getAllByRole('row');
    expect(within(rows[1] as HTMLElement).getByText('test (node 24)')).toBeTruthy();
    expect(
      screen.getAllByRole('link', { name: 'test (node 24)' })[0]?.getAttribute('href'),
    ).toBe('/runs/8141/jobs/77');
    // An outside check is plain text.
    expect(screen.queryByRole('link', { name: 'vercel' })).toBeNull();
    expect(screen.getByText('4 checks, 1 failed.')).toBeTruthy();
    expect(
      (
        screen.getByText('Open the pull request').closest('a') as HTMLElement
      ).getAttribute('href'),
    ).toBe('https://github.com/octo/app/pull/42');
  });

  it('with no failure has no Back link: the frame breadcrumb is the way up', async () => {
    const api = base().on(
      'GET',
      '/api/v1/commits/:sha/checks',
      noPr({ items: [check()] }),
    );
    show(api);
    expect(await screen.findByText('ready to merge')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back to Now' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Back to Now' })).toBeNull();
  });

  it('shows the grant card when permissions are missing', async () => {
    const api = base()
      .on('GET', '/api/v1/commits/:sha/checks', data({ missing_permissions: ['checks'] }))
      .on('GET', '/api/v1/github/grant', {
        ready: false,
        next: 'ask',
        missing: ['checks'],
        steps: [{ id: 'ask', done: false, permissions: ['checks'] }],
      });
    show(api);
    await screen.findByText('Retry the upload');
    await screen.findAllByText(/checks/);
    expect(api.count('GET', '/api/v1/github/grant')).toBeGreaterThan(0);
  });

  it('shows the grant card when GitHub refuses the read', async () => {
    const api = base()
      .on(
        'GET',
        '/api/v1/commits/:sha/checks',
        apiError(409, 'needs_permission', 'Needs'),
      )
      .on('GET', '/api/v1/github/grant', {
        ready: false,
        next: 'ask',
        missing: ['checks', 'statuses'],
        steps: [{ id: 'ask', done: false, permissions: ['checks', 'statuses'] }],
      });
    show(api);
    await screen.findByText(/Checks of a1b2c3d/, { selector: 'h1' });
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/github/grant')).toBeGreaterThan(0),
    );
  });
});
