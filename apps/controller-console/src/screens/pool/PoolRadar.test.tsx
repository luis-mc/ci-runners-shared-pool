// CRSP508: the Pool, Jobs and Run routes hand their data and parts to a layout's own template; with no template
// (Terminal and every other layout) they draw the console's own page, as before.
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { job, jobsApi, runItem } from '../../testing/jobsData';
import {
  FakeEventSource,
  machine,
  overview,
  renderApp,
  signedIn,
} from '../../testing/mock';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const radar = () =>
  signedIn()
    .on('GET', '/api/v1/me/preferences', {
      layout: 'radar',
      theme: 'radar-default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on(
      'GET',
      '/api/v1/overview',
      overview({
        machines: [machine()],
        queued: [job({ id: 1, state: 'queued', job_name: 'plain', queue_position: 1 })],
        queued_count: 1,
      }),
    )
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } });

describe('the Radar template of Pool', () => {
  it('draws the map over the tabs and the sections, with the command that reads each section', async () => {
    const { container } = renderApp(radar(), '/pool');
    await screen.findByRole('region', { name: 'Queue plan' });
    await waitFor(() => expect(container.querySelector('svg.rdr-svg')).not.toBeNull());
    expect(
      container.querySelector('.rdr-sections [aria-label="Queue plan"]'),
    ).not.toBeNull();
    expect(screen.getByText('crsp job list --state queued')).toBeTruthy();
    expect(screen.getByText('crsp job list --state running')).toBeTruthy();
  });
  it('draws the seven gates over the jobs list on the Jobs tab, and no map', async () => {
    const { container } = renderApp(radar(), '/pool/jobs');
    // The Jobs tab does not read the overview itself: the live stream brings it.
    await waitFor(() => FakeEventSource.latest());
    act(() =>
      FakeEventSource.latest().emit({
        id: '1',
        type: 'snapshot',
        at: '2026-11-14T10:00:00Z',
        snapshot: overview({ machines: [machine()] }),
      }),
    );
    await waitFor(() => expect(container.querySelector('ol.rdr-gates')).not.toBeNull());
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
  });
  it('draws the console page unchanged in a layout with no template', async () => {
    const { container } = renderApp(
      signedIn().on('GET', '/api/v1/overview', overview({ machines: [machine()] })),
      '/pool',
    );
    await screen.findByRole('region', { name: 'Queue plan' });
    expect(container.querySelector('.rdr-sections')).toBeNull();
    expect(container.querySelector('svg.rdr-svg')).toBeNull();
    expect(screen.queryByText('crsp job list --state queued')).toBeNull();
  });
});

describe('the Radar template of a run', () => {
  it('draws the board of the run between its head and its details, and the console page without a template', async () => {
    const api = jobsApi({ run: runItem() }).on('GET', '/api/v1/me/preferences', {
      layout: 'radar',
      theme: 'radar-default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    });
    const { container } = renderApp(api, '/pool/now/runs/100');
    await screen.findByText('ci.yml on OPS34-jobs-section');
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Where the jobs are' })).toBeTruthy(),
    );
    expect(container.querySelectorAll('.ds-stepboard__cell').length).toBe(6);
    expect(container.querySelector('.rdr-board__status')?.textContent).toMatch(
      /^Run 100 on octo\/app/,
    );
    cleanup();
    const plain = renderApp(jobsApi({ run: runItem() }), '/pool/now/runs/100', {
      layout: 'neon',
    });
    await screen.findByText('ci.yml on OPS34-jobs-section');
    expect(plain.container.querySelector('.ds-stepboard')).toBeNull();
  });
});
