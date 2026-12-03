// CRSP511: the Pool route under the Bulletin layout hands its counts, tabs and open tab to the layout's template;
// Terminal draws the same page with no template.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import { machine, overview, renderApp, signedIn } from '../../testing/mock';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const bulletin = {
  layout: 'bulletin',
  theme: 'bulletin-default',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};

const api = () =>
  signedIn().on(
    'GET',
    '/api/v1/overview',
    overview({
      machines: [machine()],
      queued: [job({ id: 1, state: 'queued', job_name: 'plain', queue_position: 1 })],
      queued_count: 1,
    }),
  );

describe('Pool under Bulletin', () => {
  it('draws the counts as large tiles, then the boxes, with the command that reads each box', async () => {
    const { container } = renderApp(
      api().on('GET', '/api/v1/me/preferences', bulletin),
      '/pool',
    );
    await waitFor(() =>
      expect(container.querySelector('.bulletin-counts')).not.toBeNull(),
    );
    const counts = container.querySelector('.bulletin-counts') as HTMLElement;
    expect(within(counts).getByText('Running')).toBeTruthy();
    const boxes = container.querySelector('.bulletin-pool') as HTMLElement;
    await screen.findByRole('region', { name: 'Queue plan' });
    expect(within(boxes).getByRole('region', { name: 'Queue plan' })).toBeTruthy();
    expect(within(boxes).getByText('crsp job list --state queued')).toBeTruthy();
    expect(within(boxes).getByText('crsp job list --state running')).toBeTruthy();
  });

  it('draws the plain page in Terminal', async () => {
    const { container } = renderApp(api(), '/pool');
    await screen.findByRole('region', { name: 'Queue plan' });
    expect(container.querySelector('.bulletin-counts')).toBeNull();
    expect(screen.queryByText('crsp job list --state queued')).toBeNull();
  });

  it('shows the command of the Machines tab under the title', async () => {
    renderApp(api().on('GET', '/api/v1/me/preferences', bulletin), '/pool/machines');
    await waitFor(() =>
      expect(screen.getAllByText('crsp machine list').length).toBeGreaterThan(0),
    );
  });
});
