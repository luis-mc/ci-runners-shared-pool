// LOOK64: Setup > Size and backends: the Size classes table, the Backends table, then Demand.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { withInsights } from '../../testing/jobsData';
import { renderApp, signedIn } from '../../testing/mock';
import { backendRows } from './SizePage';
import { headName } from '../../testing/table';

afterEach(cleanup);

const backend = (name: string, over: Record<string, unknown> = {}) => ({
  name,
  present: true,
  usable: true,
  allowed: true,
  ...over,
});

describe('backendRows', () => {
  it('counts the machines a backend is usable and allowed on, with its version', () => {
    const rows = backendRows([
      {
        backends: [
          backend('docker', { version: '27' }),
          backend('firecracker', { usable: false, present: false }),
        ],
      },
      { backends: [backend('docker', { allowed: false })] },
    ] as never);
    expect(rows).toEqual([
      { name: 'docker', allowed: 1, usable: 2, machines: 2, version: '27' },
    ]);
  });
});

describe('Size and backends', () => {
  it('shows the Size classes and the Cost table above Demand, and no Backends table', async () => {
    const api = withInsights(signedIn())
      .on('GET', '/api/v1/job-sizes', {
        repository: '',
        items: [],
        cost_table: [],
        file_error: '',
      })
      .on('GET', '/api/v1/runner-classes', {
        preset: 'standard',
        presets: ['standard', 'compact', 'memory-heavy', 'custom'],
        classes: [
          { class: 'small', cpus: 2, memory_gib: 4, good_for: 'Linting and small tests' },
          { class: 'xl', cpus: 16, memory_gib: 32 },
        ],
        hints: [],
        unheld: [],
        reserve_after_passes: 3,
        reserve_after_minutes: 10,
      });
    renderApp(api, '/pool/configuration/sizes');
    const sizes = await screen.findByRole('table', { name: 'Size classes' });
    expect(
      within(sizes)
        .getAllByRole('columnheader')
        .map((h) => headName(h)),
    ).toEqual(['Class', 'CPU', 'Memory', 'Good for']);
    expect(within(sizes).getByText('Linting and small tests')).toBeTruthy();
    expect(within(sizes).getByText('16')).toBeTruthy();
    expect(within(sizes).getByText('32 GiB')).toBeTruthy();
    // LOOK460 (D819): the backends and the machines are on each machine's page, not on Job sizes.
    expect(screen.queryByRole('table', { name: 'Backends' })).toBeNull();
    const order = [
      sizes,
      await screen.findByRole('region', { name: 'Cost table' }),
      await screen.findByRole('region', { name: 'Demand' }),
    ];
    for (let i = 1; i < order.length; i++)
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
  });

  it('shows the whole cost table, read only, pool-wide', async () => {
    const cost = (key: string, assumption: boolean) => ({
      kind: 'service' as const,
      key,
      class: 'normal' as const,
      cpu: 1,
      gib: 2,
      assumption,
    });
    const api = withInsights(signedIn()).on('GET', '/api/v1/job-sizes', {
      repository: '',
      items: [],
      cost_table: [cost('kafka', true), cost('redis', false), cost('postgres', true)],
      file_error: '',
    });
    renderApp(api, '/pool/configuration/sizes');
    // LOOK188 (Q-S6): the cost table is a folded pane; the link #cost-table opens it.
    window.location.hash = '#cost-table';
    const t = await screen.findByRole('region', { name: 'Cost table' });
    for (const k of ['kafka', 'redis', 'postgres'])
      expect(within(t).getByText(k)).toBeTruthy();
    expect(within(t).getAllByRole('row')).toHaveLength(4);
    expect(
      screen.getByText(/Every row is an assumption until measured sizes replace it/),
    ).toBeTruthy();
  });
});
