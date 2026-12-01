// Machines R5.40 to R5.42: remove a machine from the pool. The first press changes nothing and asks what goes;
// the yes sends confirm=true. The controller's own PC only leaves the pool, guarded, and never through
// POST /api/v1/remove (CRSP496).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const deletes = (api: ReturnType<typeof signedIn>) =>
  api.calls.filter((c) => c.method === 'DELETE' && c.path === '/api/v1/machines/m1');

describe('Remove from the pool', () => {
  it('asks what goes first and removes only after the yes', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', machine({ is_controller: false }))
      .on('GET', '/api/v1/machines', { items: [machine({ is_controller: false })] })
      .on('DELETE', '/api/v1/machines/:id', (call) =>
        call.query.get('confirm') === 'true'
          ? {
              id: 'ch1',
              machine_id: 'm1',
              kind: 'remove',
              state: 'waiting',
              waiting_for: [],
            }
          : apiError(409, 'needs_confirmation', 'removing build-1 drains it first', [
              { kind: 'item', text: 'the machine build-1' },
              { kind: 'item', text: 'runner crsp-a (deregistered from GitHub)' },
              { kind: 'item', text: 'its key (revoked at once)' },
            ]),
      );
    renderApp(api, '/setup/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove from the pool' }));
    expect(
      await screen.findByText('runner crsp-a (deregistered from GitHub)'),
    ).toBeTruthy();
    expect(deletes(api).length).toBe(1); // the look changed nothing
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(deletes(api).length).toBe(2));
    expect((deletes(api)[1]?.query as URLSearchParams).get('confirm')).toBe('true');
  });

  it("takes the controller's own PC out of the pool, saying what stays, and never removes crsp", async () => {
    const api = signedIn()
      .on(
        'GET',
        '/api/v1/machines/:id',
        machine({ is_controller: true, name: 'GameRoomPC' }),
      )
      .on('GET', '/api/v1/machines', { items: [machine({ is_controller: true })] })
      .on('POST', '/api/v1/remove', {})
      .on('DELETE', '/api/v1/machines/:id', (call) =>
        call.query.get('confirm') === 'true'
          ? {
              id: 'ch1',
              machine_id: 'm1',
              kind: 'remove',
              state: 'waiting',
              waiting_for: [],
            }
          : apiError(
              409,
              'needs_confirmation',
              'removing GameRoomPC (this PC) drains it first',
              [
                { kind: 'item', text: 'the machine GameRoomPC' },
                {
                  kind: 'item',
                  text: 'stays: the controller keeps running, with its database, its GitHub App and this console',
                },
              ],
            ),
      );
    renderApp(api, '/setup/machines/m1');
    expect(
      await screen.findByText(
        /The controller keeps running with its database, GitHub App and this console/,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove crsp' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove from the pool' }));
    const dialog = await screen.findByRole('dialog', {
      name: "Take GameRoomPC, the controller's own PC, out of the pool?",
    });
    expect(within(dialog).getByText(/stays: the controller keeps running/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(deletes(api).length).toBe(2));
    expect(api.count('POST', '/api/v1/remove')).toBe(0);
  });

  it('shows why a remove failed and keeps the question open', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', machine({ is_controller: false }))
      .on('GET', '/api/v1/machines', { items: [machine({ is_controller: false })] })
      .on('DELETE', '/api/v1/machines/:id', (call) =>
        call.query.get('confirm') === 'true'
          ? apiError(409, 'conflict', 'a change is already waiting on this machine')
          : apiError(409, 'needs_confirmation', 'removing build-1 drains it first', [
              { kind: 'item', text: 'the machine build-1' },
            ]),
      );
    renderApp(api, '/setup/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove from the pool' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    expect(
      await screen.findByText(/a change is already waiting on this machine/),
    ).toBeTruthy();
  });

  it('opens the list fresh after a remove, without the removed row', async () => {
    let removed = false;
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', machine({ is_controller: false }))
      .on('GET', '/api/v1/machines', () => ({
        items: removed ? [] : [machine({ is_controller: false })],
      }))
      .on('DELETE', '/api/v1/machines/:id', (call) => {
        if (call.query.get('confirm') !== 'true')
          return apiError(409, 'needs_confirmation', 'removing build-1', [
            { kind: 'item', text: 'the machine build-1' },
          ]);
        removed = true;
        return {
          id: 'ch1',
          machine_id: 'm1',
          kind: 'remove',
          state: 'done',
          waiting_for: [],
        };
      });
    renderApp(api, '/setup/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove from the pool' }));
    const dialog = await screen.findByRole('dialog');
    const before = api.count('GET', '/api/v1/machines');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/machines')).toBeGreaterThan(before),
    );
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'build-1' })).toBeNull(),
    );
  });
});
