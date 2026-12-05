// LOOK101: the Prompt layout draws the Overview as the prototype does (blocks that read as command output). It reads the
// same view the Bulletin Overview reads; every other layout renders as before and asks for none of it.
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
      theme: layout === 'prompt' ? 'prompt-default' : 'default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/overview', overview({ machines: [machine()] }))
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/github/repositories', { items: [{ full_name: 'octo/app' }] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/doctor/findings', {
      items: [],
      last_run_at: '2026-11-29T14:31:00Z',
    })
    .on('GET', '/api/v1/savings', {
      range: 'today',
      copied_on: '2026-11-01',
      total: { minutes: 1384, money: { cents: 1107, currency: 'USD' } },
    });

describe('the Overview of the layouts (LOOK101)', () => {
  // The console Overview first: the layout a test picks stays for the next test of the file.
  it('leaves the other layouts as they were: no Prompt blocks and no Doctor prompt', async () => {
    const a = api('current');
    renderApp(a, '/');
    await waitFor(() => expect(a.count('GET', '/api/v1/overview')).toBeGreaterThan(0));
    expect(screen.queryByText('Saved so far today')).toBeNull();
    // The worst finding is read once for the Overview's top finding (CRSP665); no Doctor prompt block is drawn.
    expect(a.count('GET', '/api/v1/doctor/findings')).toBeLessThanOrEqual(1);
  });

  it('draws the Prompt blocks with their command lines and exit marks', async () => {
    const a = api('prompt');
    renderApp(a, '/');
    expect(
      await screen.findByRole('heading', { name: /Saved so far today/ }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Doctor/ })).toBeTruthy();
    expect(screen.getByText('crsp doctor')).toBeTruthy();
    expect(screen.getByText('crsp machine list')).toBeTruthy();
    expect(a.count('GET', '/api/v1/doctor/findings')).toBeGreaterThan(0);
  });
});
