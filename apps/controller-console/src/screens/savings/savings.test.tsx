// CRSP256: the editable savings rates in Settings (observability R5.15 to R5.19). The Analytics Savings and Compare
// pages are tested in screens/analytics (CRSP746).
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';

afterEach(cleanup);

const rates = (over: Partial<Schemas['SavingsRates']> = {}): Schemas['SavingsRates'] => ({
  source_url: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
  copied_on: '2026-11-15',
  changed: false,
  rates: [
    { os: 'linux', size: 'arm', per_minute: 0.005 },
    { os: 'linux', size: 'standard', per_minute: 0.008 },
  ],
  machine_sizes: {},
  ...over,
});

describe('minutes and money saved', () => {
  it('Settings shows the rate table with its source and date and a reset that is off while the rates are shipped', async () => {
    const mock = jobsApi().on('GET', '/api/v1/savings/rates', rates());
    renderApp(mock, '/settings/budgets');
    expect(
      await screen.findByText(
        /Rates copied from https:\/\/docs\.github\.com.*2026-11-15/,
      ),
    ).toBeTruthy();
    expect(screen.getByText('linux standard, dollars per minute')).toBeTruthy();
    const reset = screen.getByRole('button', { name: 'Reset to shipped rates' });
    expect(
      reset.hasAttribute('disabled') || reset.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
  });
});
