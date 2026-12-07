// CRSP522 (CRSP736: in the More section of the run page): a run whose job waits for a pool layer says so and has the same button as the Needs row; the All list
// shows the wait reason in words.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { job, jobsApi, runItem } from '../../testing/jobsData';
import { waitWords } from './words';

afterEach(cleanup);

const wait_layer = {
  layer: 'browsers',
  title: 'Browsers for Playwright',
  repository_id: 7,
  need_id: 'pw',
  route: 'files',
  state: 'off',
} as const;

describe('Run page, a job waits for a layer', () => {
  it('shows the wait reason, the line and a button that posts add-layer for that need', async () => {
    const run = runItem({
      state: 'queued',
      overall_state: 'queued',
      jobs: [
        job({
          id: 21,
          job_name: 'e2e',
          node_id: 'e2e',
          state: 'queued',
          queued_at: '2026-11-18T09:00:00Z',
          wait_reason: 'missing_layer',
          wait_layer,
        }),
      ],
    });
    const api = jobsApi({ run }).on(
      'POST',
      '/api/v1/repositories/:id/needs/:needId/add-layer',
      {
        outcome: 'adding',
        mode: 'offer',
        needs: {
          repository_id: 7,
          full_name: 'octo/app',
          status: 'needs_fix',
          items: [],
        },
      },
    );
    renderApp(api, '/runs/100');
    // The wait lives in the folded More section of the run page.
    const more = await screen.findByRole('region', { name: 'More' });
    fireEvent.click(within(more).getByText('More'));
    expect(
      (await screen.findAllByText('Waits for: browsers layer')).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByText('A job of this run needs browsers layer, which this pool lacks.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add browsers layer' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/repositories/7/needs/pw/add-layer')).toBe(1),
    );
    expect(api.calls.find((c) => c.method === 'POST')?.body).toEqual({ always: false });
  });

  it('says the wait reason in words for the All list', () => {
    expect(waitWords({ state: 'queued', wait_reason: 'missing_layer', wait_layer })).toBe(
      'Waits for: browsers layer',
    );
  });
});
