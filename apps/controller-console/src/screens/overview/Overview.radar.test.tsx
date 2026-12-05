// CRSP508 wave 3: under a layout that arranges the Overview, the console also loads the jobs that finished in the last day,
// the pool's repositories and the jobs over time and hands them to the layout; its own Overview does not ask for them.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import { machine, overview, renderApp, signedIn } from '../../testing/mock';
import { withExtras } from './Overview';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const timeline = {
  now: '2026-11-29T14:32:00Z',
  from: '2026-11-29T12:00:00Z',
  to: '2026-11-29T17:00:00Z',
  more_before: false,
  rows: [
    { key: 'm1:0', machine_id: 'm1', machine_name: 'build-1', slot: 0, label: 'slot 1' },
  ],
  bars: [
    {
      id: 'b1',
      row_id: 'm1:0',
      state: 'done' as const,
      label: 'lint',
      start: '2026-11-29T12:30:00Z',
      end: '2026-11-29T13:00:00Z',
    },
  ],
};

const api = (layout: string) =>
  signedIn()
    .on('GET', '/api/v1/me/preferences', {
      layout,
      theme: layout === 'radar' ? 'radar-default' : 'default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/overview', overview({ machines: [machine()] }))
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/timeline', timeline)
    .on('GET', '/api/v1/github/repositories', {
      items: [{ full_name: 'octo/zeta' }, { full_name: 'octo/app' }],
    })
    .on('GET', '/api/v1/jobs', {
      items: [job({ id: 7, state: 'done', repository: 'octo/app', job_name: 'lint' })],
      total: 1,
      stale: { stale: false },
    })
    .on('GET', '/api/v1/savings', savings)
    .on('GET', '/api/v1/doctor/findings', {
      items: [finding('fail'), finding('warn'), finding('info')],
      last_run_at: '2026-11-29T14:31:00Z',
    });

const savings = {
  range: 'today',
  copied_on: '2026-11-01',
  total: { minutes: 1384, money: { cents: 1107, currency: 'USD' } },
};

const finding = (severity: string) => ({
  check: `c.${severity}`,
  subject: { kind: 'machine', id: `m-${severity}`, name: severity },
  severity,
  title: severity,
  fix: { text: 'Open' },
  needs_admin: false,
  milestone: 1,
  checked_at: '2026-11-29T14:31:00Z',
});

describe('the Overview extras of a layout (CRSP508)', () => {
  // The console Overview first: the layout a test picks stays for the next test of the file.
  it('does not ask for them on the console Overview', async () => {
    const a = api('current');
    renderApp(a, '/');
    await waitFor(() => expect(a.count('GET', '/api/v1/overview')).toBeGreaterThan(0));
    expect(
      a.calls.some((c) => c.path === '/api/v1/jobs' && c.query.get('state') === 'done'),
    ).toBe(false);
  });

  it('shows no Needs you count, no Minutes saved and asks no doctor findings (wave 4)', async () => {
    const a = api('current');
    renderApp(a, '/');
    await waitFor(() => expect(a.count('GET', '/api/v1/overview')).toBeGreaterThan(0));
    expect(screen.queryByText(/Needs you \d/)).toBeNull();
    // Only the Overview's top finding reads the findings (CRSP665); the header asks none for this layout.
    expect(a.count('GET', '/api/v1/doctor/findings')).toBeLessThanOrEqual(1);
    expect(screen.queryByText('Minutes saved')).toBeNull();
  });

  it('loads the finished jobs, the repositories and the timeline for the Radar Overview', async () => {
    const a = api('radar');
    renderApp(a, '/');
    expect(await screen.findByRole('heading', { name: 'Jobs over time' })).toBeTruthy();
    await screen.findByText(/1 finished/);
    const done = a.calls.find(
      (c) => c.path === '/api/v1/jobs' && c.query.get('state') === 'done',
    );
    expect(done?.query.get('limit')).toBe('100');
    expect(done?.query.get('from')).toBeTruthy();
    expect(a.count('GET', '/api/v1/github/repositories')).toBeGreaterThan(0);
  });

  // CRSP508 wave 4: the map's control row, the header and the tiles as the prototype draws them.
  it('shows Minutes saved and Pause by the map, Needs you in the header and the tile links as lines', async () => {
    const a = api('radar');
    renderApp(a, '/');
    expect(await screen.findByText('Minutes saved')).toBeTruthy();
    expect(screen.getByText('1384')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Pause/ }).getAttribute('aria-pressed'),
    ).toBe('false');
    // fail and warn need the user, info does not (the Doctor's own rule).
    expect(await screen.findByText(/Needs you 2/)).toBeTruthy();
    expect(screen.getByText('Open the running jobs')).toBeTruthy();
  });
});

describe('withExtras', () => {
  it('adds the extras to the data and leaves no data as none', () => {
    const extras = {
      finished: undefined,
      repositories: ['octo/app'],
      timeline: undefined,
      savedMinutes: 12,
    };
    expect(withExtras(undefined, extras)).toBeUndefined();
    const data = {
      machines: [],
      running: [],
      queued: [],
      queuedCount: 0,
      asOf: 1,
    } as unknown as Parameters<typeof withExtras>[0];
    expect(withExtras(data, extras)?.repositories).toEqual(['octo/app']);
    expect(withExtras(data, extras)?.savedMinutes).toBe(12);
  });
});
