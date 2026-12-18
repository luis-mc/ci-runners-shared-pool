// CRSP746: Analytics > Overview (the landing): title and facts, the four tiles, the Suggestions pane (at most three
// rows), the panes Slower, Waiting why and Runner or code, the More fold and the empty state.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { MOCK_FINDINGS } from '../../testing/insightsData';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';

beforeEach(() => window.localStorage.removeItem('crsp.analytics.days'));
afterEach(cleanup);

const day = (d: string, jobs: number) => ({
  day: d,
  jobs,
  failed: 0,
  wait_p50: 10,
  wait_p90: 30,
  run_p50: 200,
  run_p90: 300,
});
const stats = (jobs: number): Schemas['JobStats'] => ({
  days: [day('2026-11-17', jobs), day('2026-11-18', jobs)],
  hours: [],
  forecast_points: [],
});

const trend = (
  id: number,
  repository: string,
  change?: number,
): Schemas['InsightTrendRepository'] => ({
  repository_id: id,
  repository,
  jobs: 20,
  median_seconds: 120,
  previous_jobs: 20,
  previous_median_seconds: 100,
  ...(change === undefined ? {} : { change_percent: change }),
  flaky: 0,
  points: [],
});

const dur = (p50: number, p90: number): Schemas['DurationStats'] => ({
  total_seconds: 600,
  known: 5,
  p50_seconds: p50,
  p90_seconds: p90,
});
const waitRow = (key: string, p90: number): Schemas['WaitSplitRow'] => ({
  key,
  jobs: 6,
  wait: dur(p90 / 2, p90),
  hold: { total_seconds: 0, known: 0 },
  run: { total_seconds: 0, known: 0 },
});

function overviewApi(jobs = 40) {
  return jobsApi({ stats: stats(jobs) })
    .on('GET', '/api/v1/savings', {
      range: '14d',
      from: '2026-11-04T00:00:00Z',
      to: '2026-11-18T00:00:00Z',
      total: { key: 'total', jobs: 40, minutes: 300, money: 12.5, public_minutes: 0 },
      by_repository: [],
      by_os: [],
      by_machine: [],
      not_priced: 0,
      note: '',
      source_url: '',
      copied_on: '',
      rates_changed: false,
    })
    .on('GET', '/api/v1/insights/failure-causes', {
      days: 14,
      covered_days: 14,
      total: 8,
      code: 2,
      flaky: 1,
      runner: 4,
      cancelled: 1,
    })
    .on('GET', '/api/v1/insights/trends', {
      days: 14,
      covered_days: 14,
      repositories: [trend(7, 'octo/app', 25), trend(8, 'octo/api', 1)],
    })
    .on('GET', '/api/v1/insights/waits', (c) => ({
      days: 14,
      group: c.query.get('group') ?? 'os_arch',
      hold_cap_seconds: 120,
      rows:
        c.query.get('group') === 'label'
          ? [waitRow('crsp-small-4c1d', 60), waitRow('crsp-build-c4a7', 600)]
          : [waitRow('linux-x64', 300), waitRow('windows-x64', 900)],
    }));
}

const pane = (name: string) => screen.findByRole('region', { name });

describe('Overview', () => {
  it('has the title, the count of changes to make and the four tiles', async () => {
    renderApp(overviewApi(), '/analytics');
    expect(await screen.findByRole('heading', { name: 'Analytics' })).toBeTruthy();
    await pane('Suggestions');
    // 4 open findings in the mock
    expect(await screen.findByText('4 changes to make')).toBeTruthy();
    for (const name of ['Could save', 'Saved', 'Pass rate', 'Pool busy'])
      expect(await screen.findByText(name)).toBeTruthy();
    // 190 + 45 + 12 + 30 minutes
    expect(await screen.findByText('277')).toBeTruthy();
    expect(await screen.findByText('$12.50')).toBeTruthy();
    // 80 jobs, 7 failed by code, flaky or runner: 91%
    expect(await screen.findByText('91')).toBeTruthy();
    // the mock machine: 1 of 4 slots
    expect(await screen.findByText('1 of 4')).toBeTruthy();
  });

  it('links each tile to its page', async () => {
    renderApp(overviewApi(), '/analytics');
    const saved = (await screen.findByText('Saved')).closest('a');
    expect(saved?.getAttribute('href')).toBe('/analytics/savings');
    const could = screen.getByText('Could save').closest('a');
    expect(could?.getAttribute('href')).toBe('/analytics/suggestions');
  });

  it('shows at most 3 suggestions, the biggest saving first, each with one action', async () => {
    renderApp(overviewApi(), '/analytics');
    const p = await pane('Suggestions');
    const t = await within(p).findByRole('table', { name: 'Suggestions' });
    const rows = within(t).getAllByRole('row');
    expect(rows).toHaveLength(1 + 3);
    expect(rows[1]?.textContent).toContain('Jobs wait a median of 4 min');
    expect(MOCK_FINDINGS).toHaveLength(4);
    expect(within(rows[1]!).getByRole('button', { name: /Apply/ })).toBeTruthy();
    expect(within(p).getByRole('button', { name: 'All suggestions' })).toBeTruthy();
  });

  it('says so when every suggestion is applied or hidden', async () => {
    renderApp(
      overviewApi().on('GET', '/api/v1/insights/findings', { items: [], total: 0 }),
      '/analytics',
    );
    expect(
      await screen.findByText('Nothing to save: every suggestion is applied or hidden.'),
    ).toBeTruthy();
  });

  it('shows the repositories that got slower in the Slower pane', async () => {
    renderApp(overviewApi(), '/analytics');
    const p = await pane('Slower');
    const t = await within(p).findByRole('table', { name: 'Slower' });
    expect(within(t).getByText('app')).toBeTruthy();
    expect(within(t).getByText('25% slower')).toBeTruthy();
    // 1% is inside the 5% band
    expect(within(t).queryByText('api')).toBeNull();
  });

  it('says every repository is within 5% when none moved', async () => {
    renderApp(
      overviewApi().on('GET', '/api/v1/insights/trends', {
        days: 14,
        covered_days: 14,
        repositories: [trend(8, 'octo/api', 1)],
      }),
      '/analytics',
    );
    expect(await screen.findByText('Every repository within 5%')).toBeTruthy();
  });

  it('lists the systems by their slow end in Waiting why, and the causes in Runner or code', async () => {
    renderApp(overviewApi(), '/analytics');
    const waits = await pane('Waiting why');
    const bars = await within(waits).findAllByRole('link');
    expect(bars[0]?.textContent).toContain('Windows');
    expect(bars[0]?.textContent).toContain('slow end 15 min');
    expect(bars[1]?.textContent).toContain('Linux');
    const causes = await pane('Runner or code');
    for (const label of [
      'The code',
      'A flaky test',
      'The runner or machine',
      'Cancelled by a newer push',
    ])
      expect(await within(causes).findByText(label)).toBeTruthy();
  });

  it('folds the rest into More: waits by label, tests, guardrails and the other pages', async () => {
    renderApp(overviewApi(), '/analytics');
    // The fold's summary counts the label sets once the waits have loaded: query the pane afresh until it says 2.
    await waitFor(async () =>
      expect((await pane('More')).textContent).toContain(
        'Tests, guardrails, waits by 2 label sets',
      ),
    );
    const more = await pane('More');
    // LOOK458 (#429): a closed fold draws no body; open it to read it.
    fireEvent.click(within(more).getByText(/^Tests, guardrails, waits by/));
    const t = await within(more).findByRole('table', { name: 'Waits by runner label' });
    const rows = within(t).getAllByRole('row');
    expect(rows[1]?.textContent).toContain('crsp-build-c4a7');
    expect(
      within(more)
        .getByRole('link', { name: 'Which workflows fail most' })
        .getAttribute('href'),
    ).toBe('/analytics/failures');
  });

  it('follows the Range filter and sends it to every read', async () => {
    const api = overviewApi();
    renderApp(api, '/analytics');
    await pane('Suggestions');
    fireEvent.change(screen.getByRole('combobox', { name: 'Range' }), {
      target: { value: '30' },
    });
    await waitFor(() =>
      expect(
        api.calls.some(
          (c) => c.path === '/api/v1/insights/trends' && c.query.get('days') === '30',
        ),
      ).toBe(true),
    );
    expect(
      api.calls.some((c) => c.path === '/api/v1/savings' && c.query.get('days') === '30'),
    ).toBe(true);
    expect(
      api.calls.some(
        (c) =>
          c.path === '/api/v1/insights/failure-causes' && c.query.get('days') === '30',
      ),
    ).toBe(true);
  });

  it('names a pane that cannot load without losing the others', async () => {
    renderApp(
      overviewApi().on('GET', '/api/v1/insights/trends', () =>
        Response.json({ error: { code: 'internal', message: 'busy' } }, { status: 500 }),
      ),
      '/analytics',
    );
    expect(
      await screen.findByText(/Could not load the repositories that got slower/),
    ).toBeTruthy();
    await pane('Runner or code');
  });

  it('says No finished job yet when every day has 0 jobs, and shows no tiles', async () => {
    renderApp(overviewApi(0), '/analytics');
    expect(
      await screen.findByText(
        /No finished job yet\. Analytics fills in as jobs finish\./,
      ),
    ).toBeTruthy();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText('No history yet.')).toBeNull();
    expect(screen.queryByText('Pass rate')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Suggestions' })).toBeNull();
  });
});
