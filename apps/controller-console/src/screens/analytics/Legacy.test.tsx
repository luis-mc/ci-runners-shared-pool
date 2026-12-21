// The Legacy tab (CRSP754, D394): the last tab of Analytics lists the console-only pages, each with its address;
// Insights lists the findings so a finding page stays reachable.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import { analyticsArea } from '../../shell/areas/analytics';

afterEach(cleanup);

describe('Legacy', () => {
  it('is the last page of the Analytics tab row', () => {
    const pages = analyticsArea.pages ?? [];
    expect(pages.at(-1)).toEqual({ to: '/analytics/legacy', label: 'Legacy' });
    expect(pages).toHaveLength(10);
  });

  it('has Queue analysis and Insights as tabs, reachable without typing the address (compare 112)', () => {
    const to = (analyticsArea.pages ?? []).map((p) => p.to);
    expect(to).toContain('/analytics/queue');
    expect(to).toContain('/analytics/insights');
  });

  it('lists Tests, Guardrails, Insights and Queue analysis, one row each', async () => {
    renderApp(jobsApi(), '/analytics/legacy');
    for (const name of ['Tests', 'Guardrails', 'Insights', 'Queue analysis']) {
      expect(await screen.findByText(name)).toBeTruthy();
    }
  });

  it('opens a legacy page at its own address', async () => {
    renderApp(jobsApi(), '/analytics/legacy');
    fireEvent.click(await screen.findByText('Guardrails'));
    expect(await screen.findByRole('heading', { name: 'Guardrails' })).toBeTruthy();
  });

  it('Insights lists the findings, each linking to its page', async () => {
    renderApp(jobsApi(), '/analytics/insights');
    const list = await screen.findByRole('region', { name: 'Findings' });
    const links = await within(list).findAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]?.getAttribute('href')).toMatch(/^\/analytics\/finding\/\d+$/);
  });
});
