// CRSP522: Settings, Pool: Layers from job needs, Automatic (default) or Ask first, saved with the pool settings and keeping the
// other fields.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { owner, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const pool = {
  budget_memory_pct: 85,
  budget_cpu_pct: 60,
  size_slots_from_machine: true,
  default_job_slots: 2,
  drain_timeout_minutes: 60,
  layers_from_job_needs: 'automatic',
} as const;
const queue: Schemas['QueueSettings'] = {
  order: ['priority', 'event_class', 'fair_share', 'queued_at'],
  fair_share: true,
  no_runner_wait_minutes: 2,
};

describe('Layers from job needs setting', () => {
  it('shows both choices with their meaning and the help line, and saves Automatic with the other fields', async () => {
    const a = signedIn(owner)
      .on('GET', '/api/v1/settings/pool', pool)
      .on('GET', '/api/v1/settings/queue', queue)
      .on('PUT', '/api/v1/settings/pool', pool)
      .on('PUT', '/api/v1/settings/queue', queue);
    renderApp(a, '/settings/budgets');
    expect(await screen.findByText('Layers from job needs')).toBeTruthy();
    expect(
      screen.getByText(
        'crsp reads the workflows of each repository to find the layers its jobs need. In Automatic crsp adds what they need itself; in Ask first you press to add it.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "crsp shows what a repository's jobs need and you press to add it",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Ask first/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/settings/pool')).toBe(1));
    expect(
      a.calls.find((c) => c.method === 'PUT' && c.path === '/api/v1/settings/pool')?.body,
    ).toEqual({
      ...pool,
      layers_from_job_needs: 'offer',
    });
  });
});
