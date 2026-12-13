// The insight panes of a Repository page (spec 4.4) and the Demand section of Size and backends (spec 4.3).
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { withInsights } from '../../testing/jobsData';
import { apiError, renderApp, repository, signedIn } from '../../testing/mock';
import { jobDetail, jobsApi } from '../../testing/jobsData';
import { mockFindings } from '../../testing/insightsData';

afterEach(cleanup);

// CRSP738: Setup moved under /pool (serverLinks.ts OLD_TO_NEW): a repository is /pool/repositories/:owner/:name and Sizes is
// /pool/configuration/sizes; the job page is /jobs/:id.
describe('Repository insight panes', () => {
  it('shows CI checks, Guardrails and Job slots with a normal Review button', async () => {
    const r = repository({ id: 7, full_name: 'octo/app' });
    const api = withInsights(signedIn())
      .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
      .on('GET', '/api/v1/repositories/:id', r)
      .on('GET', '/api/v1/insights/findings', () => mockFindings({}));
    // CRSP772: CI checks and Job slots are in the Advice tab, Guardrails in the Rules tab.
    renderApp(api, '/pool/repositories/octo/app?tab=advice');
    expect(await screen.findByRole('region', { name: 'CI checks' })).toBeTruthy();
    expect(screen.getByText('The job has no timeout-minutes.')).toBeTruthy();
    expect(await screen.findByRole('region', { name: 'Job slots' })).toBeTruthy();
    const review = await screen.findByRole('button', { name: 'Review the change' });
    expect(review.getAttribute('data-kind')).toBe('default');
    fireEvent.click(
      within(screen.getByRole('tablist', { name: 'app sections' })).getByRole('tab', {
        name: 'Rules',
      }),
    );
    expect(await screen.findByRole('region', { name: 'Guardrails' })).toBeTruthy();
  });
});

describe('Repository insight panes the controller has not built', () => {
  it('says one sentence per pane and offers no Try again on a 501', async () => {
    const r = repository({ id: 7, full_name: 'octo/app' });
    const notBuilt = () =>
      apiError(501, 'not_implemented', 'this operation is not built yet');
    const api = withInsights(signedIn())
      .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
      .on('GET', '/api/v1/repositories/:id', r)
      .on('GET', '/api/v1/repositories/:repositoryId/workflow-checks', notBuilt)
      .on('GET', '/api/v1/insights/guardrails', notBuilt)
      .on('GET', '/api/v1/insights/findings', notBuilt);
    // CRSP772: CI checks and Job slots are in the Advice tab, Guardrails in the Rules tab.
    renderApp(api, '/pool/repositories/octo/app?tab=advice');
    expect(
      await screen.findByText('CI checks are not collected by this controller yet.'),
    ).toBeTruthy();
    expect(
      await screen.findByText('Job slot advice is not made by this controller yet.'),
    ).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole('tablist', { name: 'app sections' })).getByRole('tab', {
        name: 'Rules',
      }),
    );
    expect(
      await screen.findByText('Guardrails are not collected by this controller yet.'),
    ).toBeTruthy();
    for (const name of ['Guardrails']) {
      const pane = within(screen.getByRole('region', { name }));
      expect(pane.queryByRole('button', { name: 'Try again' })).toBeNull();
      expect(pane.queryByText(/not built yet/)).toBeNull();
    }
    fireEvent.click(
      within(screen.getByRole('tablist', { name: 'app sections' })).getByRole('tab', {
        name: /^Advice/,
      }),
    );
    for (const name of ['CI checks', 'Job slots']) {
      const pane = within(await screen.findByRole('region', { name }));
      expect(pane.queryByRole('button', { name: 'Try again' })).toBeNull();
      expect(pane.queryByText(/not built yet/)).toBeNull();
    }
  });

  it('keeps Try again for a failure that is not a 501', async () => {
    const r = repository({ id: 7, full_name: 'octo/app' });
    const api = withInsights(signedIn())
      .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
      .on('GET', '/api/v1/repositories/:id', r)
      .on('GET', '/api/v1/repositories/:repositoryId/workflow-checks', () =>
        apiError(500, 'internal', 'internal error'),
      );
    renderApp(api, '/pool/repositories/octo/app?tab=advice');
    expect(await screen.findByText(/Could not load the CI checks\./)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(
      0,
    );
  });
});

describe('Demand on Size and backends', () => {
  it('shows the demand and the estimates in words', async () => {
    renderApp(
      withInsights(signedIn()).on('GET', '/api/v1/machines', { items: [] }),
      '/pool/configuration/sizes',
    );
    expect(await screen.findByRole('region', { name: 'Demand' })).toBeTruthy();
    expect(screen.getByText(/with 1 more slot the p95 wait would be about/)).toBeTruthy();
    expect(screen.getAllByText(/An estimate from the last 7 days/).length).toBe(2);
  });
});
