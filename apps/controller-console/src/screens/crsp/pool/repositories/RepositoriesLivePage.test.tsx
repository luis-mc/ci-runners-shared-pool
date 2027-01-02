// LOOK348 (LOOK316, D534): the live Repositories page. A row opens Timeline filtered to the repository, and there is no
// Live / History tab row. The router (LOOK350) is not wired yet, so the page is mounted here with a probe route.
import { ClockProvider } from '@crsp/ui';
import { createApiClient } from '@crsp/contract';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../../../api/api';
import { SessionProvider } from '../../../../auth/session';
import { LiveProvider } from '../../../../live/LiveProvider';
import { FakeEventSource, signedIn } from '../../../../testing/mock';
import { RepositoriesLivePage } from './index';

afterEach(cleanup);

function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${l.pathname}${l.search}`}</p>;
}

const activity = {
  generated_at: '2027-01-02T10:00:00Z',
  window_hours: 24,
  total: 1,
  truncated: false,
  items: [
    {
      repository_id: 7,
      repository: 'octo/app',
      state: 'active',
      runs_active: 1,
      runs_waiting: 0,
      jobs_running: 1,
      jobs_waiting: 2,
      jobs_finished: 4,
      jobs_failed: 1,
      last_runs: [
        { run_id: 5, attempt: 1, result: 'success', created_at: '2027-01-02T09:00:00Z' },
      ],
    },
  ],
};

function show(github?: () => Promise<never>) {
  FakeEventSource.reset();
  const api = signedIn()
    .on('GET', '/api/v1/repositories/activity', activity)
    .on('GET', '/api/v1/runs', { items: [], stale: { stale: false } })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on(
      'GET',
      '/api/v1/github/repositories',
      github ?? {
        items: [
          {
            full_name: 'octo/app',
            id: 7,
            private: false,
            archived: false,
            on_pool: true,
            installation_id: 1,
          },
        ],
        stale: { stale: false },
      },
    );
  const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
  return {
    api,
    ...render(
      <MemoryRouter initialEntries={['/repositories']}>
        <ApiProvider client={client}>
          <ClockProvider>
            <SessionProvider>
              <LiveProvider factory={(url) => new FakeEventSource(url)}>
                <Routes>
                  <Route path="/repositories" element={<RepositoriesLivePage />} />
                  <Route path="*" element={<Where />} />
                </Routes>
              </LiveProvider>
            </SessionProvider>
          </ClockProvider>
        </ApiProvider>
      </MemoryRouter>,
    ),
  };
}

describe('RepositoriesLivePage', () => {
  it('has the title and no Live / History tab row', async () => {
    show();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Repositories' }),
    ).toBeTruthy();
    expect(screen.queryByRole('tablist', { name: 'Repositories sections' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'History' })).toBeNull();
  });

  // CRSP934: the page waits for the repository activity only. The GitHub listing (one view per repository) never holds
  // it back, and the live runs and live jobs are not read a second time for it.
  it('shows the rows at once while the GitHub listing is still loading, and reads no job list', async () => {
    const { api } = show(() => new Promise<never>(() => undefined));
    expect(await screen.findByRole('link', { name: /app/ })).toBeTruthy();
    expect(screen.queryByText(/Loading repositories/)).toBeNull();
    expect(screen.queryByText(/Could not load repositories/)).toBeNull();
    expect(api.count('GET', '/api/v1/repositories/activity')).toBe(1);
    expect(api.count('GET', '/api/v1/jobs')).toBe(0);
    expect(api.calls.filter((c) => c.path === '/api/v1/runs').length).toBeLessThanOrEqual(
      1,
    );
  });

  it('a repository name opens Timeline filtered to that repository', async () => {
    show();
    const link = await screen.findByRole('link', { name: /app/ });
    fireEvent.click(link);
    const where = await screen.findByTestId('where');
    expect(where.textContent).toMatch(/^\/pool\/timeline\?/);
    expect(where.textContent).toMatch(/repo=octo%2Fapp/);
  });

  it('a press on the row opens the same Timeline', async () => {
    show();
    const link = await screen.findByRole('link', { name: /app/ });
    fireEvent.click(link.closest('tr') as HTMLElement);
    expect((await screen.findByTestId('where')).textContent).toMatch(
      /^\/pool\/timeline\?.*repo=octo%2Fapp/,
    );
  });
});
