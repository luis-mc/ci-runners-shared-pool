// CRSP746: Analytics > Suggestions (a Table with Status chips and one action a row) and one suggestion (the panes
// Measured and Steps, Hide 7 days). The pages run in the whole console over the mocked insights API.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { MOCK_FINDINGS } from '../../testing/insightsData';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';

beforeEach(() => window.localStorage.removeItem('crsp.analytics.days'));
afterEach(cleanup);

type Finding = Schemas['InsightFinding'];
const [wait, timeout, guard, limit] = MOCK_FINDINGS as [
  Finding,
  Finding,
  Finding,
  Finding,
];
const hiddenOne: Finding = { ...guard, dismissed_until: '2999-01-01T00:00:00Z' };
const appliedOne: Finding = { ...limit, resolved_at: '2026-11-18T09:00:00Z' };

/** open: wait and timeout; hidden: guard; resolved: limit. */
function stateful() {
  return jobsApi().on('GET', '/api/v1/insights/findings', (c) => {
    const st = c.query.get('state');
    const items =
      st === 'hidden' ? [hiddenOne] : st === 'resolved' ? [appliedOne] : [wait, timeout];
    return { items, total: items.length };
  });
}

const table = () => screen.findByRole('table', { name: 'Suggestions' });
const rowOf = (t: HTMLElement, title: RegExp) =>
  within(t)
    .getAllByRole('row')
    .find((r) => title.test(r.textContent ?? ''))!;

describe('Suggestions', () => {
  it('lists the open suggestions ranked by minutes saved, one action each', async () => {
    renderApp(stateful(), '/analytics/suggestions');
    const t = await table();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(
      screen.queryByText(
        'Ranked by minutes saved a week. Nothing changes until you press its action.',
      ),
    ).toBeNull();
    const rows = within(t).getAllByRole('row');
    expect(rows[1]?.textContent).toContain('Jobs wait a median of 4 min');
    expect(rows[1]?.textContent).toContain('190 min');
    expect(rows[2]?.textContent).toContain('Jobs in ci.yml have no timeout');
    expect(within(rows[1]!).getByRole('button', { name: /Apply/ })).toBeTruthy();
    // a fix crsp cannot make has Details instead of Apply
    expect(within(rows[2]!).queryByRole('button', { name: /Apply/ })).toBeNull();
    expect(within(rows[2]!).getByRole('link', { name: 'Details' })).toBeTruthy();
  });

  it('has the Status chips All, open, applied, hidden with their counts, open first', async () => {
    renderApp(stateful(), '/analytics/suggestions');
    await table();
    for (const name of ['All 4', 'open 2', 'applied 1', 'hidden 1'])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    expect(screen.getByText('2 suggestions')).toBeTruthy();
  });

  it('shows hidden suggestions with Show again, and applied ones with the applied mark', async () => {
    const api = stateful().on(
      'POST',
      '/api/v1/insights/findings/:findingId/unhide',
      () => ({
        ...hiddenOne,
        dismissed_until: undefined,
      }),
    );
    renderApp(api, '/analytics/suggestions');
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'hidden 1' }));
    await waitFor(() => expect(screen.getByText('1 suggestion')).toBeTruthy());
    fireEvent.click(await screen.findByRole('button', { name: /Show again/ }));
    await waitFor(() =>
      expect(api.calls.some((c) => c.path.endsWith('/unhide'))).toBe(true),
    );
    fireEvent.click(screen.getByRole('button', { name: 'applied 1' }));
    const t = await table();
    await waitFor(() =>
      expect(
        within(t).getByText(
          'octo/app waited for its parallel limit while slots were free',
        ),
      ).toBeTruthy(),
    );
    expect(within(t).getByText('applied')).toBeTruthy();
    expect(within(t).queryByRole('button', { name: /Apply/ })).toBeNull();
  });

  it('shows every suggestion under All', async () => {
    renderApp(stateful(), '/analytics/suggestions?status=all');
    const t = await table();
    expect(within(t).getAllByRole('row')).toHaveLength(5);
  });

  it('applies with Apply and reads the list again', async () => {
    const api = stateful();
    renderApp(api, '/analytics/suggestions');
    const t = await table();
    fireEvent.click(
      within(rowOf(t, /Jobs wait a median/)).getByRole('button', { name: /Apply/ }),
    );
    await waitFor(() =>
      expect(api.calls.some((c) => c.path.endsWith('/plans'))).toBe(true),
    );
    await waitFor(() =>
      expect(api.calls.some((c) => c.path.endsWith('/start'))).toBe(true),
    );
  });

  it('shows the facts of a suggestion in its row detail', async () => {
    renderApp(stateful(), '/analytics/suggestions');
    const t = await table();
    fireEvent.click(
      within(rowOf(t, /no timeout/)).getAllByRole('button', { name: /Details/ })[0]!,
    );
    expect(
      await screen.findByText(
        /Give each job a timeout-minutes so a stuck job frees its slot\./,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/workflow ci\.yml; jobs test, lint; line 12/)).toBeTruthy();
  });

  it('says so when no suggestion matches the chip', async () => {
    const api = jobsApi().on('GET', '/api/v1/insights/findings', { items: [], total: 0 });
    renderApp(api, '/analytics/suggestions');
    expect(await screen.findByText('No suggestion matches. Choose All.')).toBeTruthy();
  });
});

describe('One suggestion', () => {
  it('has the panes Measured and Steps, the change to make and Hide 7 days', async () => {
    renderApp(stateful(), '/analytics/suggestions/1');
    const measured = await screen.findByRole('region', { name: 'Measured' });
    expect(
      screen.getByRole('heading', { name: /Jobs wait a median of 4 min/ }),
    ).toBeTruthy();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText('Saves about 190 min a week. Confidence sure.')).toBeNull();
    expect(within(measured).getByText(/Add 1 job slot to linux-box/)).toBeTruthy();
    // The page's one primary sits in the shared action bar, not in the pane (UX-4, UX-71).
    expect(within(measured).queryByRole('button', { name: /Apply/ })).toBeNull();
    const bar = screen.getByRole('region', { name: 'Apply' });
    expect(bar.classList.contains('ds-action-bar')).toBe(true);
    expect(within(bar).getByRole('button', { name: /Apply/ })).toBeTruthy();
    expect(within(measured).getByRole('button', { name: /Hide 7 days/ })).toBeTruthy();
    // Now and After in numbers, from the plan of the finding
    expect(await within(measured).findByText('linux-box')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Steps' })).toBeTruthy();
  });

  it('hides for 7 days with the button', async () => {
    const api = stateful().on(
      'POST',
      '/api/v1/insights/findings/:findingId/dismiss',
      () => ({
        ...wait,
        dismissed_until: '2999-01-01T00:00:00Z',
      }),
    );
    renderApp(api, '/analytics/suggestions/1');
    const measured = await screen.findByRole('region', { name: 'Measured' });
    fireEvent.click(within(measured).getByRole('button', { name: /Hide 7 days/ }));
    await waitFor(() =>
      expect(api.calls.some((c) => c.path.endsWith('/dismiss'))).toBe(true),
    );
  });

  it('says Hidden for 7 days and offers Show again for a hidden suggestion', async () => {
    const api = stateful().on('GET', '/api/v1/insights/findings/:findingId', hiddenOne);
    renderApp(api, '/analytics/suggestions/3');
    const measured = await screen.findByRole('region', { name: 'Measured' });
    expect(screen.getByText(/Hidden for 7 days\./)).toBeTruthy();
    expect(within(measured).getByRole('button', { name: /Show again/ })).toBeTruthy();
    expect(within(measured).queryByRole('button', { name: /Hide 7 days/ })).toBeNull();
  });

  it('says Applied for an applied suggestion and has no action', async () => {
    const api = stateful().on('GET', '/api/v1/insights/findings/:findingId', appliedOne);
    renderApp(api, '/analytics/suggestions/4');
    const measured = await screen.findByRole('region', { name: 'Measured' });
    expect(screen.getByText(/Applied\. crsp checks the saving/)).toBeTruthy();
    expect(within(measured).queryByRole('button', { name: /Apply|Hide/ })).toBeNull();
  });

  it('has Details, not Apply, for a fix in a repository', async () => {
    renderApp(stateful(), '/analytics/suggestions/2');
    const measured = await screen.findByRole('region', { name: 'Measured' });
    expect(within(measured).queryByRole('button', { name: /Apply/ })).toBeNull();
    expect(within(measured).getByText(/timeout-minutes: 15/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Steps' })).toBeTruthy();
  });

  it('says so for a suggestion that is not there', async () => {
    renderApp(stateful(), '/analytics/suggestions/999');
    expect(
      await screen.findByRole('heading', { name: 'No such suggestion' }),
    ).toBeTruthy();
  });
});
