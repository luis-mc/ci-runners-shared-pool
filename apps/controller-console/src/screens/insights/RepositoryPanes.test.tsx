// The Demand section of Size and backends (spec 4.3).
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { withInsights } from '../../testing/jobsData';
import { renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

// D726, D763 (LOOK429): the repository page is one tab per topic and no longer holds the CI checks, Guardrails or Job slots panes; the
// tests that opened them on that page are deleted with them.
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
