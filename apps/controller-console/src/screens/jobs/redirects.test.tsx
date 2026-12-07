// LOOK56: the old addresses are removed with no redirects (owner decision 22 Nov 2026). Each one is a page that does
// not exist; the new addresses carry the screens. (Kept at this path: design rule UX-74 names it as a guard.)
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';

afterEach(cleanup);

describe('old addresses', () => {
  it.each([
    // CRSP738: /jobs, /repositories and /pool/runners are screens of today (see "new addresses" below), so they left this list.
    // NOT MOUNTED as not-found: /jobs/done, /jobs/live and /jobs/insights now match `jobs/:id` (the job page).
    '/jobs/done',
    '/jobs/live',
    '/jobs/insights',
    '/shared-pool',
    '/machines',
    '/runners',
    '/pool/images',
    // LOOK176 (Q-X2, owner 05 Dec): the old Pool addresses answer Not found too, run and job links included.
    '/pool/live',
    '/pool/queue',
    '/pool/jobs',
    '/pool/jobs/12',
    '/pool/runs/12',
    // CRSP738: the addresses of the old Now, History and Setup tabs (serverLinks.ts OLD_TO_NEW) answer Not found too.
    '/pool/now',
    '/pool/history',
    '/setup/repositories',
  ])('%s is not a page', async (path) => {
    renderApp(jobsApi(), path);
    expect(await screen.findByText('This page does not exist.')).toBeTruthy();
  });
});

describe('new addresses', () => {
  it.each([
    // CRSP738: the screens of today carry the words of the CRSP layout (src/screens/crsp/routes.tsx).
    ['/', 'CRSP'],
    ['/overview', 'CRSP'],
    ['/pool', 'Repositories'],
    ['/runs/history', 'Runs history'],
    ['/jobs', 'Jobs'],
    ['/repositories', 'Repositories'],
    ['/pool/repositories', 'Repositories'],
    ['/pool/runners', 'Runners'],
    ['/pool/machines', 'Machines'],
    ['/analytics/queue', 'Queue analysis'],
    ['/analytics', 'Analytics'],
  ])('%s opens its screen', async (path, title) => {
    renderApp(jobsApi(), path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy();
  });

  it('keeps the first-run page at /setup when the controller sends a code', async () => {
    renderApp(jobsApi(), '/setup?code=abc');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(window.location.pathname).not.toContain('/setup/summary');
  });
});
