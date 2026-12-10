// CRSP746: Analytics > Savings: three tiles, the By repository / By machine view kept in `?view=`, and the rates
// footer. The range is the first filter of the page's filter row.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';
import { ratesFooter } from './Savings';

beforeEach(() => window.localStorage.removeItem('crsp.analytics.days'));
afterEach(cleanup);

const row = (key: string, jobs: number, minutes: number, money: number) => ({
  key,
  jobs,
  minutes,
  money,
  public_minutes: 0,
});
const report = (
  over: Partial<Schemas['SavingsReport']> = {},
): Schemas['SavingsReport'] => ({
  range: '14d',
  from: '2026-11-04T00:00:00Z',
  to: '2026-11-18T00:00:00Z',
  total: row('total', 30, 250.4, 12.5),
  by_repository: [row('octo/app', 20, 180, 9), row('octo/api', 10, 70.4, 3.5)],
  by_os: [],
  by_machine: [row('build-1', 30, 250.4, 12.5)],
  not_priced: 0,
  note: '',
  source_url: '',
  copied_on: '',
  rates_changed: false,
  ...over,
});
const rates: Schemas['SavingsRates'] = {
  source_url: '',
  copied_on: '',
  changed: false,
  machine_sizes: {},
  rates: [
    { os: 'linux', size: 'standard', per_minute: 0.008 },
    { os: 'windows', size: 'standard', per_minute: 0.016 },
    { os: 'macos', size: 'standard', per_minute: 0.08 },
  ],
};

const api = (r = report()) =>
  jobsApi().on('GET', '/api/v1/savings', r).on('GET', '/api/v1/savings/rates', rates);

describe('Savings', () => {
  it('says the range in the lead and shows the three tiles', async () => {
    renderApp(api(), '/analytics/savings');
    expect(await screen.findByText('$12.50')).toBeTruthy();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(
      screen.queryByText('Against GitHub-hosted runners, the last 14 days.'),
    ).toBeNull();
    expect(screen.getByText('250')).toBeTruthy();
    expect(screen.getByText('30')).toBeTruthy();
    for (const name of ['Saved', 'Minutes', 'Jobs'])
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  });

  it('opens By repository, and switches to By machine with ?view=machine', async () => {
    renderApp(api(), '/analytics/savings');
    const byRepo = await screen.findByRole('table', { name: 'By repository' });
    expect(within(byRepo).getByText('app')).toBeTruthy();
    expect(within(byRepo).getByText('$9.00')).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'By repository' }).getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'By machine' }));
    const byMachine = await screen.findByRole('table', { name: 'By machine' });
    expect(within(byMachine).getByText('build-1')).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'By repository' })).toBeNull();
  });

  it('reads the view from the address', async () => {
    renderApp(api(), '/analytics/savings?view=machine');
    expect(await screen.findByRole('table', { name: 'By machine' })).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'By machine' }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('links a machine to its page when the machine is known', async () => {
    renderApp(api(), '/analytics/savings?view=machine');
    const t = await screen.findByRole('table', { name: 'By machine' });
    await waitFor(() =>
      expect(within(t).getByRole('link', { name: 'build-1' })).toBeTruthy(),
    );
  });

  it('has the rates as the footer of the pane', async () => {
    renderApp(api(), '/analytics/savings');
    expect(
      await screen.findByText(
        'Rates: Linux $0.008, Windows $0.016, macOS $0.08 a minute. Public repositories count minutes, not money.',
      ),
    ).toBeTruthy();
  });

  it('says the rates footer without rates while they load', () => {
    expect(ratesFooter(undefined)).toBe('Public repositories count minutes, not money.');
  });

  it('follows the Range filter', async () => {
    const mock = api();
    renderApp(mock, '/analytics/savings');
    await screen.findByRole('table', { name: 'By repository' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Range' }), {
      target: { value: '90' },
    });
    await waitFor(() =>
      expect(
        mock.calls
          .filter((c) => c.path === '/api/v1/savings')
          .at(-1)
          ?.query.get('days'),
      ).toBe('90'),
    );
    expect(
      screen.queryByText('Against GitHub-hosted runners, the last 90 days.'),
    ).toBeNull();
  });

  it('says No finished job yet when the pool saved nothing for lack of jobs', async () => {
    renderApp(
      api(report({ total: row('total', 0, 0, 0), by_repository: [], by_machine: [] })),
      '/analytics/savings',
    );
    expect(await screen.findByText(/No finished job yet/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
