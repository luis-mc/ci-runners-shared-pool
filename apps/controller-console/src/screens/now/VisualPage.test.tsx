// LOOK167 (P14): the visual page. Every one of the 16 layouts draws its visual at its own address, the page title is
// the visual's name, the Freshness line and the empty state show, and an address that is not the layout's is not found.
import { createApiClient } from '@crsp/contract';
import { ClockProvider, LAYOUTS, LayoutProvider, type LayoutInfo } from '@crsp/ui';
import { VISUALS } from '@crsp/ui/visuals';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../api/api';
import { LiveProvider } from '../../live/LiveProvider';
import { job } from '../../testing/jobsData';
import { FakeEventSource, MockApi, machine, overview } from '../../testing/mock';
import { visualRoute } from './visualRoutes';

afterEach(cleanup);

const api = (o: ReturnType<typeof overview>) =>
  new MockApi()
    .on('GET', '/api/v1/overview', o)
    .on('GET', '/api/v1/machines', { items: o.machines, total: o.machines.length })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/github/repositories', { items: [], total: 0 })
    .on('GET', '/api/v1/timeline', { rows: [], bars: [], from: '', to: '' });

function page(layout: LayoutInfo, path: string, mock: MockApi) {
  FakeEventSource.reset();
  const client = createApiClient('http://controller.test', mock.fetch as typeof fetch);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ApiProvider client={client}>
        <LayoutProvider layout={layout}>
          <ClockProvider>
            <LiveProvider factory={(url) => new FakeEventSource(url)}>
              <Routes>{visualRoute}</Routes>
            </LiveProvider>
          </ClockProvider>
        </LayoutProvider>
      </ApiProvider>
    </MemoryRouter>,
  );
}

const busy = overview({
  machines: [machine({ slots_used: 1 })],
  running: [
    job({
      id: 1,
      state: 'running',
      result: undefined,
      started_at: new Date(Date.now() - 60_000).toISOString(),
    }),
  ],
  queued: [
    job({ id: 2, state: 'queued', result: undefined, wait_text: 'waits for a slot' }),
  ],
  queued_count: 1,
});

describe('the visual page of every layout', () => {
  it.each(LAYOUTS.map((l) => [l.slug, l] as const))(
    '%s: title, lead and Freshness at its own address',
    async (slug, layout) => {
      const v = VISUALS[slug];
      page(layout, `/pool/${v.path}`, api(busy));
      expect(await screen.findByRole('heading', { level: 1, name: v.name })).toBeTruthy();
      expect(screen.getByText(v.lead)).toBeTruthy();
      expect(
        await screen.findByText(/Live\. Last change \d\d:\d\d:\d\d, from the runner/),
      ).toBeTruthy();
    },
  );
});

describe('the visual page states', () => {
  const radar = LAYOUTS.find((l) => l.slug === 'radar') as LayoutInfo;
  it('says so and links to Add a machine when the pool has no machine', async () => {
    page(radar, '/pool/radar', api(overview({ machines: [] })));
    expect(await screen.findByText(/No machine is in the pool yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add a machine' })).toBeTruthy();
    expect(screen.queryByText(/Last change/)).toBeNull();
  });
  it('is not found at the address of another layout’s visual', async () => {
    page(radar, '/pool/map', api(busy));
    expect(await screen.findByText(/not found|isn.t here|no page/i)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1, name: 'Radar' })).toBeNull();
  });
});
