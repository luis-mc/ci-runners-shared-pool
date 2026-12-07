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
  it('removes inline: reads what goes, asks in the row, then removes', async () => {
    const api = page().on('DELETE', '/api/v1/machines/:id', (call) =>
      call.query.get('confirm') === 'true'
        ? {}
        : apiError(409, 'needs_confirmation', 'Confirm.', [
            { id: 'a', text: '2 runners are deleted from GitHub.' },
          ]),
    );
    renderApp(api, '/setup/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove from pool' }));
    expect(await screen.findByText('Remove build-1?')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('2 runners are deleted from GitHub.')).toBeTruthy();
  });

  it('locks the actions for a viewer and says why', async () => {
    const api = signedIn(viewer)
      .on('GET', '/api/v1/machines/:id', machine())
      .on('GET', '/api/v1/runners', { items: [] });
    renderApp(api, '/setup/pool/machines/m1');
    const actions = await screen.findByRole('region', { name: 'Machine actions' });
    expect(
      within(actions).getByRole<HTMLButtonElement>('button', { name: 'Remove from pool' })
        .disabled,
    ).toBe(true);
    expect(
      within(actions).getByRole<HTMLButtonElement>('button', { name: 'Pause' }).disabled,
    ).toBe(true);
  });
});

describe('Limits', () => {
  it('saves the CPU cap alone, with only that field', async () => {
    const api = page();
    renderApp(api, '/setup/pool/machines/m1');
    const save = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Save CPU cap',
    });
    expect(save.disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: '25%' }));
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(api.calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      cpu_cap_pct: 25,
    });
  });

  it('shows the runner limit the controller reports', async () => {
    const m = { ...machine(), limits: { runner_limit: 8 } };
    renderApp(page(m), '/setup/pool/machines/m1');
    expect(await screen.findByText('8 runners at most')).toBeTruthy();
  });
});

describe('Runners of the machine', () => {
  it('lists the runners with one row action, Open, and Pause, Drain and Remove are on the runner page', async () => {
    const api = page().on(
      'GET',
      '/api/v1/runners/:id',
      runner({ id: 'r1', name: 'crsp-1', machine_id: 'm1', state: 'idle' }),
    );
    renderApp(api, '/setup/pool/machines/m1');
    const row = (await screen.findByText('crsp-1')).closest('tr') as HTMLElement;
    expect(within(row).getByRole('button', { name: 'Open' })).toBeTruthy();
    expect(within(row).queryByRole('button', { name: 'Pause' })).toBeNull();
    cleanup();
    renderApp(api, '/setup/pool/runners/r1');
    const actions = await screen.findByRole('region', { name: 'Runner actions' });
    expect(within(actions).getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(within(actions).getByRole('button', { name: 'Drain' })).toBeTruthy();
    fireEvent.click(within(actions).getByRole('button', { name: 'Remove' }));
    expect(screen.getByText('Remove crsp-1?')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Remove crsp-1?')).toBeNull();
  });

  // CRSP712: the state `paused` is a paused runner; `stopped` is a stopped service, a different state.
  it('offers Resume on a paused runner and Pause on a stopped one', async () => {
    const api = page().on(
      'GET',
      '/api/v1/runners/:id',
      runner({ id: 'r1', name: 'crsp-1', machine_id: 'm1', state: 'paused' }),
    );
    renderApp(api, '/setup/pool/runners/r1');
    let actions = await screen.findByRole('region', { name: 'Runner actions' });
    expect(within(actions).getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(within(actions).queryByRole('button', { name: 'Pause' })).toBeNull();
    cleanup();
    renderApp(
      page().on(
        'GET',
        '/api/v1/runners/:id',
        runner({ id: 'r1', name: 'crsp-1', machine_id: 'm1', state: 'stopped' }),
      ),
      '/setup/pool/runners/r1',
    );
    actions = await screen.findByRole('region', { name: 'Runner actions' });
    expect(within(actions).queryByRole('button', { name: 'Resume' })).toBeNull();
    expect(
      within(actions).getByRole<HTMLButtonElement>('button', { name: 'Pause' }).disabled,
    ).toBe(true);
  });

  it('reviews the steps inside the pane before it creates runners', async () => {
    const plan = {
      id: 'p1',
      area: 'runners',
      state: 'planned',
      created_at: 'x',
      created_by: 'luis-mc',
      steps: [
        {
          id: 's1',
          action: 'add_runner',
          text: 'Add runner crsp-3',
          needs_yes: false,
          state: 'planned',
        },
      ],
    };
    const api = page().on('POST', '/api/v1/runner-plans', plan);
    renderApp(api, '/setup/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: /^Review 1 runner/ }));
    expect(await screen.findByText('Add runner crsp-3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create 1 runner' })).toBeTruthy();
    expect(api.count('POST', '/api/v1/runner-plans/p1/apply')).toBe(0);
  });
});
