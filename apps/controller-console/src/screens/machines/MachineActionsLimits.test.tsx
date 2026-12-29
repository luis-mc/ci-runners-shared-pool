// LOOK185: the machine page rows: Machine actions (inline, no dialog), Limits (each saves alone), Runners and Add runners.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiError,
  machine,
  renderApp,
  runner,
  signedIn,
  viewer,
} from '../../testing/mock';

afterEach(cleanup);

const page = (m = machine()) =>
  signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('PATCH', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/runners', {
      items: [
        runner({ id: 'r1', name: 'crsp-1', machine_id: 'm1', state: 'idle' }),
        runner({ id: 'r2', name: 'crsp-2', machine_id: 'm1', state: 'busy' }),
      ],
    });

describe('Machine actions', () => {
  it('removes: asks in the question card, says what goes, then removes (D771)', async () => {
    const api = page().on('DELETE', '/api/v1/machines/:id', (call) =>
      call.query.get('confirm') === 'true'
        ? {}
        : apiError(409, 'needs_confirmation', 'Confirm.', [
            { id: 'a', text: 'crsp-2 is running a job.' },
          ]),
    );
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove from pool' }));
    expect(await screen.findByText('Remove build-1?')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Remove build-1?' })).toBeTruthy();
    // LOOK339: the question says what goes, in fixed words, and never names a running job.
    expect(
      screen.getByText('Running jobs finish first. A running job is never cut.'),
    ).toBeTruthy();
    expect(
      screen.getByText('Its runners, images, caches, settings and key go.'),
    ).toBeTruthy();
    expect(screen.queryByText('crsp-2 is running a job.')).toBeNull();
    expect(api.count('DELETE', '/api/v1/machines/m1')).toBe(1);
  });

  it('locks the Actions menu for a viewer and says why', async () => {
    const api = signedIn(viewer)
      .on('GET', '/api/v1/machines/:id', machine())
      .on('GET', '/api/v1/runners', { items: [] });
    renderApp(api, '/pool/machines/m1');
    const actions = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Actions',
    });
    expect(actions.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
  });
});

describe('Limits save at once (D770)', () => {
  it('saves the CPU cap from its Advanced row at once, sending only that field', async () => {
    const api = page();
    renderApp(api, '/pool/machines/m1?tab=settings');
    const row = (await screen.findByText('CPU cap while someone uses the PC')).closest(
      'tr',
    ) as HTMLElement;
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: 'Change' }));
    // Nothing is sent before a choice is pressed.
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: '25%' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = api.calls.find((c) => c.method === 'PATCH')?.body as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({ cpu_cap_pct: 25 });
    for (const k of ['mode', 'pause_on_battery', 'gate_max_wait_minutes'])
      expect(body).not.toHaveProperty(k);
    expect(await screen.findByText(/^Saved/)).toBeTruthy();
  });

  it('has no Limits pane and no runner limit any more (LOOK327)', async () => {
    const m = { ...machine(), limits: { runner_limit: 8 } };
    renderApp(page(m), '/pool/machines/m1?tab=settings');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    expect(screen.queryByText('8 runners at most')).toBeNull();
    expect(screen.queryByText('Runner limit')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Limits' })).toBeNull();
  });
});

describe('Runners of the machine', () => {
  it('lists the runners in the shared runner table, the name opening the runner page (LOOK388)', async () => {
    const api = page().on(
      'GET',
      '/api/v1/runners/:id',
      runner({ id: 'r1', name: 'crsp-1', machine_id: 'm1', state: 'idle' }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    const row = (await screen.findByText('crsp-1')).closest('tr') as HTMLElement;
    expect(within(row).getByRole('link', { name: 'crsp-1' }).getAttribute('href')).toBe(
      '/pool/runners/r1',
    );
    expect(within(row).queryByRole('button', { name: 'Pause' })).toBeNull();
  });

  // LOOK-RUNNERS: no Add form; the tab holds crsp's suggestion and the list.
  it('has no Add runners form on the Runners tab', async () => {
    renderApp(page(), '/pool/machines/m1?tab=runners');
    await screen.findByRole('region', { name: 'Made on this machine' });
    expect(screen.queryByRole('button', { name: /^Review \d runner/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Add runners' })).toBeNull();
  });
});
