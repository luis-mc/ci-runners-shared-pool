// LOOK476, CRSP975: the machine page says the WSL cap under the share slider. The agent only reads it now; the pending,
// restarting and failed lines are what an older agent, which still wrote `.wslconfig`, reports. Shown only when the machine reports `policy.wsl_cap` (never on Mac or a machine without WSL).
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../../../testing/mock';
import type { Schemas } from '../../../../api/api';

afterEach(cleanup);

type Cap = NonNullable<NonNullable<Schemas['Machine']['policy']>['wsl_cap']>;

const page = (wsl_cap?: Cap) => {
  const m = machine({
    facts: { cores: 8, memory_bytes: 16 * 2 ** 30 },
    policy: wsl_cap ? { wsl_cap } : {},
  } as Partial<Schemas['Machine']>);
  const api = signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/audit', { items: [] })
    .on('GET', '/api/v1/doctor/findings', { items: [] });
  renderApp(api, '/pool/machines/m1?tab=settings');
  return api;
};

const cap = (over: Partial<Cap>): Cap => ({
  state: 'applied',
  desired_memory_gib: 12,
  desired_processors: 4,
  running_linux_jobs: 0,
  restarted_idle: false,
  ...over,
});

describe('Machine page WSL memory cap line (CRSP975)', () => {
  it('says when WSL restarts, for one running Linux job', async () => {
    page(cap({ state: 'pending_idle', running_linux_jobs: 1 }));
    expect(
      await screen.findByText(
        'WSL memory cap set to 12 GB; WSL restarts when the 1 running Linux job ends',
      ),
    ).toBeTruthy();
  });

  it('says jobs end for several running Linux jobs', async () => {
    page(cap({ state: 'pending_idle', running_linux_jobs: 3 }));
    expect(
      await screen.findByText(
        'WSL memory cap set to 12 GB; WSL restarts when the 3 running Linux jobs end',
      ),
    ).toBeTruthy();
  });

  it('says WSL restarted when it was idle', async () => {
    page(cap({ applied_memory_gib: 12, restarted_idle: true }));
    expect(
      await screen.findByText(
        'WSL memory cap set to 12 GB; WSL restarted, no Linux job was running',
      ),
    ).toBeTruthy();
  });

  it('says the applied cap otherwise', async () => {
    page(cap({ applied_memory_gib: 10 }));
    expect(await screen.findByText('WSL memory cap is 10 GB')).toBeTruthy();
  });

  it('says WSL is restarting, and the page reads again while it does', async () => {
    const api = page(cap({ state: 'restarting' }));
    expect(
      await screen.findByText('Restarting WSL to set the memory cap to 12 GB.'),
    ).toBeTruthy();
    await waitFor(
      () => expect(api.count('GET', '/api/v1/machines/m1')).toBeGreaterThan(1),
      {
        timeout: 4000,
      },
    );
  });

  it('says the cap was not set, with the reason', async () => {
    page(cap({ state: 'failed', detail: 'wsl.exe is not answering.' }));
    expect(
      await screen.findByText(
        'The WSL memory cap was not set. wsl.exe is not answering.',
      ),
    ).toBeTruthy();
  });

  it('says only what the file holds while a change waits for approval or idle', async () => {
    page(cap({ state: 'approved_waiting', applied_memory_gib: 10 }));
    expect(await screen.findByText('WSL memory cap is 10 GB')).toBeTruthy();
  });

  it('shows no line while crsp is still measuring and the file sets no cap', async () => {
    page(cap({ state: 'measuring' }));
    await screen.findByRole('slider', { name: 'CPUs for jobs' });
    expect(screen.queryByText(/WSL/)).toBeNull();
  });

  it('shows no line when the machine reports no WSL cap', async () => {
    page();
    await screen.findByRole('slider', { name: 'CPUs for jobs' });
    expect(screen.queryByText(/WSL/)).toBeNull();
  });
});
