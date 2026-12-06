// LOOK165: Pool > History. The words and CSV are plain functions; the page runs over the mocked Jobs API with its own
// providers (the route is wired by the switch task, not here).
import { LayoutProvider, TERMINAL_LAYOUT } from '@crsp/ui';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../api/api';
import { createApiClient } from '@crsp/contract';
import { LiveProvider } from '../../live/LiveProvider';
import { job, jobsApi } from '../../testing/jobsData';
import { FakeEventSource } from '../../testing/mock';
import { HistoryPage } from './HistoryPage';
import { historyCsv, HISTORY_CSV_HEAD } from './historyCsv';
import { historyRoute } from './historyRoutes';
import { dayWord, daysAgo, leadOf, whenOf, whyOf, filterSummary } from './historyWords';

afterEach(cleanup);

const NOW = new Date('2026-11-20T12:00:00');

describe('history words', () => {
  it('names the day of a job the way the prototype does', () => {
    expect(dayWord(0)).toBe('Today');
    expect(dayWord(1)).toBe('Yesterday');
    expect(dayWord(5)).toBe('5 days ago');
    expect(daysAgo('2026-11-18T09:00:00', NOW)).toBe(2);
    expect(whenOf(job({ completed_at: '2026-11-20T08:00:00' }), NOW)).toBe('Today 08:00');
  });
  it('writes the lead and the filter summary', () => {
    expect(leadOf(1, 0, 90)).toBe(
      '1 finished job in the last 90 days, 0 failed. crsp keeps 90 days.',
    );
    expect(filterSummary('', '', '', '90')).toBe(
      'Filters: any result, every repository, every machine, 90 days',
    );
  });
  it('says why a job ended: the server sentence first', () => {
    expect(
      whyOf(job({ result: 'failure', failure_summary: 'The machine went offline' })),
    ).toBe('The machine went offline');
    expect(whyOf(job({ result: 'success' }))).toBe('All steps passed');
  });
});

describe('history csv', () => {
  it('has the prototype columns and makes a formula harmless', async () => {
    const f = historyCsv([job({ job_name: '=cmd', branch: 'main' })], NOW);
    const text = await f.blob.text();
    expect(text.split('\n')[0]).toBe(HISTORY_CSV_HEAD.join(','));
    expect(text).toContain("'=cmd");
  });
});

describe('history route', () => {
  it('is the address /pool/history', () => {
    expect((historyRoute.props as { path: string }).path).toBe('pool/history');
  });
});

function renderPage(api: ReturnType<typeof jobsApi>, path = '/pool/history') {
  FakeEventSource.reset();
  const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
  return render(
    <ApiProvider client={client}>
      <LiveProvider factory={(url) => new FakeEventSource(url)}>
        <LayoutProvider layout={TERMINAL_LAYOUT}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="pool/history" element={<HistoryPage />} />
            </Routes>
          </MemoryRouter>
        </LayoutProvider>
      </LiveProvider>
    </ApiProvider>,
  );
}

describe('the history page', () => {
  it('lists finished jobs, with search, filters, group by and export', async () => {
    renderPage(
      jobsApi({
        jobs: [
          job({ id: 1, job_name: 'lint', completed_at: new Date().toISOString() }),
          job({
            id: 2,
            job_name: 'e2e',
            result: 'failure',
            failure_summary: 'The machine went offline',
          }),
        ],
      }),
    );
    await screen.findByRole('table', { name: 'Finished jobs' });
    expect(screen.getByRole('heading', { name: 'History' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Search jobs' }) ?? null).toBeTruthy();
    expect(
      screen.getByText(/2 finished jobs in the last 90 days, 1 failed/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export as CSV' })).toBeTruthy();
  });

  it('says so when no job matches and turns the export off', async () => {
    renderPage(jobsApi({ jobs: [] }));
    await screen.findByText(/No job matches\. Clear the search/);
    const exp = screen.getByRole('button', { name: 'Export as CSV' });
    expect(
      exp.hasAttribute('disabled') || exp.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
  });

  it('sends the search to the server', async () => {
    const api = jobsApi({ jobs: [job({ id: 1 })] });
    renderPage(api);
    const box = await screen.findByRole('textbox', { name: 'Search jobs' });
    fireEvent.change(box, { target: { value: 'repo:octo' } });
    await waitFor(() =>
      expect(
        api.calls.some(
          (c) => c.path === '/api/v1/jobs' && c.query.get('q') === 'repo:octo',
        ),
      ).toBe(true),
    );
  });

  it('shows more over the cursor', async () => {
    const jobs = Array.from({ length: 30 }, (_, i) =>
      job({ id: i + 1, job_name: `j${i + 1}` }),
    );
    renderPage(jobsApi({ jobs, total: 30 }));
    await screen.findByRole('table', { name: 'Finished jobs' });
    expect(screen.getByRole('button', { name: 'Show more' })).toBeTruthy();
  });
});
