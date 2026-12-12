// LOOK347 (D532 to D534, D553): the Pool Timeline, Board and History pages. Each shows Runs, or with `?show=jobs` Jobs; the
// Runs | Jobs switch keeps the path and the other filters; the Board has a Failed toggle with the count of red cards and no
// State chips; no page draws a breadcrumb. The pages are drawn without the route table (LOOK350 mounts the routes).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { job, jobsApi, runItem, runSummary } from '../../../../testing/jobsData';
import { POOL_HISTORY } from '../../common/paths';
import { BoardPage, HistoryPage, TimelinePage } from './index';
import { renderPage, where } from './viewsHarness';

afterEach(cleanup);

const running = runSummary({
  id: 100,
  state: 'running',
  result: undefined,
  completed_at: undefined,
  jobs_total: 2,
  jobs_done: 1,
  jobs_passed: 1,
});
const finished = runSummary({ id: 90 });
const api = () =>
  jobsApi({
    runs: [running, finished],
    run: runItem({ id: 100 }),
    jobs: [
      job({ id: 12, job_name: 'test', state: 'running', result: undefined }),
      job({ id: 21, run_id: 90, job_name: 'build' }),
    ],
  });

describe('Pool pages (LOOK347)', () => {
  it('Timeline shows Runs by default, with the switch pressed on Runs', async () => {
    renderPage(api(), <TimelinePage />, '/pool/timeline');
    const sw = await screen.findByRole('group', { name: 'Show' });
    expect(
      within(sw).getByRole('button', { name: 'Runs' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      within(sw).getByRole('button', { name: 'Jobs' }).getAttribute('aria-pressed'),
    ).toBe('false');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Runs');
  });

  it('the Jobs button sets ?show=jobs, keeps the path and the filters, and Runs drops it', async () => {
    renderPage(api(), <TimelinePage />, '/pool/timeline?repo=octo/app');
    const sw = await screen.findByRole('group', { name: 'Show' });
    fireEvent.click(within(sw).getByRole('button', { name: 'Jobs' }));
    await waitFor(() => expect(where()).toContain('show=jobs'));
    expect(where().startsWith('/pool/timeline?')).toBe(true);
    expect(where()).toContain('repo=octo');
    await waitFor(async () =>
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Jobs'),
    );
    fireEvent.click(
      within(await screen.findByRole('group', { name: 'Show' })).getByRole('button', {
        name: 'Runs',
      }),
    );
    await waitFor(() => expect(where()).not.toContain('show='));
  });

  it('a Pool page draws no breadcrumb', async () => {
    renderPage(api(), <BoardPage />, '/pool/board');
    await screen.findByRole('heading', { level: 1 });
    expect(
      document.querySelector('nav[aria-label="You are here"], .ds-breadcrumbs'),
    ).toBeNull();
  });

  it('Board: a Failed toggle with the count of red cards, and no State chips', async () => {
    const red = runSummary({
      id: 95,
      result: 'failure',
      jobs_failed: 1,
      jobs_passed: 2,
    });
    renderPage(
      jobsApi({ runs: [running, finished, red], jobs: [] }),
      <BoardPage />,
      '/pool/board',
    );
    const failed = await screen.findByRole('button', { name: /Failed/ });
    expect(failed.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('button', { name: /^Waiting \d/ })).toBeNull();
    fireEvent.click(failed);
    await waitFor(() => expect(where()).toContain('state=failed'));
  });

  it('Board: a State word of another view is ignored, everything shows', async () => {
    renderPage(api(), <BoardPage />, '/pool/board?state=waiting');
    const failed = await screen.findByRole('button', { name: /Failed/ });
    expect(failed.getAttribute('aria-pressed')).toBe('false');
  });

  it('History shows finished runs and, with ?show=jobs, finished jobs', async () => {
    renderPage(api(), <HistoryPage />, POOL_HISTORY);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Runs');
    cleanup();
    renderPage(api(), <HistoryPage />, `${POOL_HISTORY}?show=jobs`);
    await waitFor(async () =>
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Jobs'),
    );
  });
});
