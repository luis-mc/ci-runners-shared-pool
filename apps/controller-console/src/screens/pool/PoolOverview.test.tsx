import { MachineCardFormContext } from '@crsp/ui';
// LOOK70: Pool > Overview is the four counts, Queue plan and Running, as the approved prototype; no slot timeline.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, overview, renderApp, signedIn } from '../../testing/mock';
import { job } from '../../testing/jobsData';

afterEach(cleanup);

describe('Pool Overview', () => {
  it('shows the counts, the queue plan and the running jobs, and no Jobs over time', async () => {
    renderApp(
      signedIn().on(
        'GET',
        '/api/v1/overview',
        overview({
          queued: [job({ id: 1, state: 'queued', job_name: 'plain', queue_position: 1 })],
          queued_count: 1,
        }),
      ),
      '/pool',
    );
    await screen.findByRole('region', { name: 'Queue plan' });
    expect(screen.getByText('Starting')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Running' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Jobs over time' })).toBeNull();
  });

  it('lists the machines above the queue plan in a layout that asks for the terminal form (LOOK93)', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/overview', overview({ queued: [], queued_count: 0 }))
        .on('GET', '/api/v1/machines', { items: [machine({ name: 'build-1' })] }),
      '/pool',
      {
        wrap: (page) => (
          <MachineCardFormContext.Provider value="terminal">
            {page}
          </MachineCardFormContext.Provider>
        ),
      },
    );
    const pane = await screen.findByRole('region', { name: 'Machines' });
    expect(within(pane).getByRole('link', { name: 'build-1' })).toBeTruthy();
    expect(within(pane).getByText('Slots in use')).toBeTruthy();
  });
});
