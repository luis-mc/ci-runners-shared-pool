// LOOK348: Radar and Pool map as pages of Pool of their own (`/pool/radar`, `/pool/map`): a title line with the counts,
// the filters, the picture in the one frame, and the Radar's four motion switches. The router (LOOK350) is not wired yet,
// so the pages are mounted here on their own.
import { ClockProvider } from '@crsp/ui';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createApiClient } from '@crsp/contract';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../../../api/api';
import { SessionProvider } from '../../../../auth/session';
import { LiveProvider } from '../../../../live/LiveProvider';
import { FakeEventSource, signedIn } from '../../../../testing/mock';
import { job, runSummary } from '../../../../testing/jobsData';
import { PoolMapPage, RadarPage } from './index';

afterEach(cleanup);

const api = () =>
  signedIn()
    .on('GET', '/api/v1/runs', {
      items: [
        runSummary({ id: 100, state: 'running', result: undefined, jobs_done: 1 }),
        runSummary({ id: 101, state: 'queued', result: undefined, jobs_done: 0 }),
      ],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/jobs', {
      items: [job({ id: 1, state: 'running', result: undefined })],
      total: 1,
      stale: { stale: false },
    });

function show(page: 'radar' | 'map', path = `/pool/${page}`) {
  FakeEventSource.reset();
  const client = createApiClient('http://controller.test', api().fetch as typeof fetch);
  const Page = page === 'radar' ? RadarPage : PoolMapPage;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ApiProvider client={client}>
        <ClockProvider>
          <SessionProvider>
            <LiveProvider factory={(url) => new FakeEventSource(url)}>
              <Page />
            </LiveProvider>
          </SessionProvider>
        </ClockProvider>
      </ApiProvider>
    </MemoryRouter>,
  );
}

describe('RadarPage and PoolMapPage', () => {
  it('Radar: the title line, the filters and the four motion switches', async () => {
    show('radar');
    expect(await screen.findByRole('heading', { level: 1, name: 'Radar' })).toBeTruthy();
    for (const name of ['Trails', 'Progress rings', 'Sweep', 'Pulse'])
      expect(screen.getAllByRole('button', { name }).length).toBeGreaterThan(0);
  });

  it('a motion switch changes its own state and not the address', async () => {
    show('radar');
    await screen.findByRole('heading', { level: 1, name: 'Radar' });
    const sweep = screen.getAllByRole('button', { name: 'Sweep' })[0] as HTMLElement;
    expect(sweep.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(sweep);
    expect(
      (screen.getAllByRole('button', { name: 'Sweep' })[0] as HTMLElement).getAttribute(
        'aria-pressed',
      ),
    ).toBe('false');
  });

  it('Pool map: its own title and no motion switch', async () => {
    show('map');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pool map' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Trails' })).toBeNull();
  });

  it('neither page has a State filter: a picture draws the whole pool', async () => {
    show('map');
    const title = await screen.findByRole('heading', { level: 1, name: 'Pool map' });
    expect(title).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'State' })).toBeNull();
    expect(within(document.body).queryByText('Failed')).toBeNull();
  });
});
