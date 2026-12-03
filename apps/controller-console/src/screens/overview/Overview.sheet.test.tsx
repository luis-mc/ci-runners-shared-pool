// LOOK105: under the Sheet layout the Overview is drawn as the worksheet of the prototype (numbered rows, the Needs you
// band, the totals, the machines table); every other layout keeps its own page (the console's, Bulletin's, Radar's).
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, overview, renderApp, signedIn } from '../../testing/mock';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const api = (layout: string) =>
  signedIn()
    .on('GET', '/api/v1/me/preferences', {
      layout,
      theme: layout === 'sheet' ? 'sheet-default' : 'default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/overview', overview({ machines: [machine()] }))
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/timeline', {
      now: '2026-11-29T14:32:00Z',
      from: '2026-11-29T12:00:00Z',
      to: '2026-11-29T17:00:00Z',
      more_before: false,
      rows: [],
      bars: [],
    })
    .on('GET', '/api/v1/github/repositories', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/savings', {
      range: 'today',
      copied_on: '2026-11-01',
      total: { minutes: 1384, money: { cents: 1107, currency: 'USD' } },
    })
    .on('GET', '/api/v1/doctor/findings', {
      items: [],
      last_run_at: '2026-11-29T14:31:00Z',
    });

describe('the Sheet Overview (LOOK105)', () => {
  // The console Overview first: the layout a test picks stays for the next test of the file.
  it('leaves the console Overview as it was under another layout: no worksheet rows', async () => {
    const a = api('current');
    const { container } = renderApp(a, '/');
    await waitFor(() => expect(a.count('GET', '/api/v1/overview')).toBeGreaterThan(0));
    expect(container.querySelector('.sh-rows')).toBeNull();
    expect(
      a.calls.some((c) => c.path === '/api/v1/jobs' && c.query.get('state') === 'done'),
    ).toBe(false);
  });

  it('draws the worksheet rows and reads the extra data once', async () => {
    const a = api('sheet');
    const { container } = renderApp(a, '/');
    expect(await screen.findByText(/MACHINES \d/)).toBeTruthy();
    expect(container.querySelector('.sh-rows .sh-row')).not.toBeNull();
    expect(screen.getByText('Minutes saved today')).toBeTruthy();
    expect(a.count('GET', '/api/v1/doctor/findings')).toBeGreaterThan(0);
  });
});
