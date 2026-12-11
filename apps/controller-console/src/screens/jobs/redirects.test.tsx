// CRSP773 (owner decision D432): an old address redirects to the page that replaced it, so a bookmark still works (it
// was Not found since LOOK56). The table is `doctor/serverLinks.ts`. An address no page ever had is still Not found.
// (Kept at this path: design rule UX-74 names it as a guard.)
import { cleanup, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';

afterEach(cleanup);

/** Shows the address the router is at, so a redirect can be seen without a browser. */
function Probe({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid="address">{pathname + search}</output>
      {children}
    </>
  );
}

async function opensTheNewAddress(from: string, to: string) {
  renderApp(jobsApi(), from, { wrap: (page) => <Probe>{page}</Probe> });
  await waitFor(() => {
    expect(screen.getByTestId('address').textContent).toBe(to);
  });
  expect(screen.queryByText('This page does not exist.')).toBeNull();
}

describe('old addresses: shared pool, machines, runners and images', () => {
  it.each([
    ['/shared-pool', '/overview'],
    ['/shared-pool/anything', '/overview'],
    ['/machines', '/pool/machines'],
    ['/machines/m1', '/pool/machines/m1'],
    ['/runners', '/pool/runners'],
    ['/runners/r-1', '/pool/runners/r-1'],
    ['/images', '/pool/shared'],
    ['/caches', '/pool/shared'],
    ['/repositories/12', '/pool/repositories'],
    ['/pool/images', '/pool/shared'],
    ['/pool/size', '/pool/configuration/sizes'],
  ])('%s opens %s', opensTheNewAddress);
});

describe('old addresses: Pool tabs with run and job links', () => {
  it.each([
    // LOOK176: the old Pool tabs, run and job links included.
    ['/pool/live', '/overview'],
    ['/pool/queue', '/analytics/queue'],
    ['/pool/insights', '/analytics/insights'],
    ['/pool/jobs', '/jobs'],
    ['/pool/jobs/12', '/jobs/12'],
    ['/pool/runs/12', '/runs/12'],
    ['/jobs/run/12', '/runs/12'],
  ])('%s opens %s', opensTheNewAddress);
});

describe('old addresses: Now, History and Setup tabs', () => {
  it.each([
    // The old Now, History and Setup tabs (serverLinks.ts OLD_TO_NEW).
    ['/pool/now', '/overview'],
    ['/pool/now/runs/12', '/runs/12'],
    ['/pool/now/jobs/9?line=3:12', '/jobs/9?line=3:12'],
    ['/pool/history', '/runs/history'],
    ['/setup/repositories', '/pool/repositories'],
    ['/setup/repositories/o/r', '/pool/repositories/o/r'],
    ['/setup/pool', '/pool/configuration'],
    ['/setup/pool/machines/m1', '/pool/machines/m1'],
    ['/setup/pool/runners/r-1', '/pool/runners/r-1'],
    ['/setup/shared', '/pool/shared'],
    ['/setup/sizes', '/pool/configuration/sizes'],
  ])('%s opens %s', opensTheNewAddress);
});

describe('addresses no page ever had', () => {
  it.each(['/pool/nothing', '/setup/nothing-here', '/nothing-here'])(
    '%s is not a page',
    async (path) => {
      renderApp(jobsApi(), path);
      expect(await screen.findByText('This page does not exist.')).toBeTruthy();
    },
  );
});

describe('new addresses', () => {
  it.each([
    // CRSP738: the screens of today carry the words of the CRSP layout (src/screens/crsp/routes.tsx).
    ['/', 'CRSP'],
    ['/overview', 'CRSP'],
    ['/pool', 'Repositories'],
    // CRSP770: History is a tab of the page; the title stays the page's name.
    ['/runs/history', 'Runs'],
    ['/jobs/issues', 'Jobs'],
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
