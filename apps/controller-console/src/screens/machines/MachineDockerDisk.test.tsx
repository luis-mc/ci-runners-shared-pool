// caches R5.51 to R5.54: the Machine page shows the Docker disk compact policy, holds each control for the one Save bar, and says when the agent cannot compact.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const GIB = 1024 ** 3;

const windows = (
  over: Record<string, unknown> = {},
  status: Record<string, unknown> = {},
): Schemas['Machine'] => {
  const m = machine({
    os: 'windows',
    docker_compact_status: {
      enabled: true,
      running: false,
      disk_present: true,
      can_compact: true,
      file_bytes: 236 * GIB,
      used_bytes: 71 * GIB,
      reclaimable_bytes: 165 * GIB,
      reason: 'busy',
      ...status,
    },
  });
  return {
    ...m,
    settings: {
      ...m.settings,
      docker_compact: 'auto' as const,
      docker_compact_threshold_gib: 30,
      docker_compact_idle_minutes: 30,
      ...over,
    },
  };
};

const detail = (m = windows()) =>
  signedIn().on('GET', '/api/v1/machines/:id', m).on('PATCH', '/api/v1/machines/:id', m);

const lastPatch = (api: ReturnType<typeof detail>) =>
  api.calls.filter((c) => c.method === 'PATCH').pop()?.body as Record<string, unknown>;

describe('Docker disk section', () => {
  it('shows the numbers, the state and the policy', async () => {
    renderApp(detail(), '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.getByRole('heading', { name: 'Docker disk' })).toBeTruthy();
    expect(screen.getByText('Waiting: jobs run or wait here')).toBeTruthy();
    expect(screen.getByText('Can be reclaimed')).toBeTruthy();
    const section = within(
      screen
        .getByRole('heading', { name: 'Docker disk' })
        .closest('section') as HTMLElement,
    );
    expect(
      section.getByRole<HTMLInputElement>('radio', { name: /Automatic/ }).checked,
    ).toBe(true);
    expect(screen.queryByText(/Quiet hours/)).toBeNull();
    expect(screen.getByText(/at most once a day/)).toBeTruthy();
  });

  it('holds the mode until Save, then sends only the Docker fields that changed', async () => {
    const api = detail();
    renderApp(api, '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    fireEvent.click(screen.getByRole('radio', { name: /^Off/ }));
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = lastPatch(api);
    expect(body).toMatchObject({ docker_compact: 'off' });
    expect(body).not.toHaveProperty('docker_compact_threshold_gib');
    expect(body).not.toHaveProperty('docker_compact_idle_minutes');
  });

  it('sends the threshold and the idle minutes with Save', async () => {
    const api = detail();
    renderApp(api, '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    // A number is set on the keypad: the field opens it, Done closes it, nothing is sent.
    const key = async (field: RegExp, digits: string[]) => {
      fireEvent.click(screen.getByRole('button', { name: field }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));
      for (const k of digits)
        fireEvent.click(within(dialog).getByRole('button', { name: k }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    };
    await key(/Start when this much can be reclaimed/, ['5', '0']);
    await key(/Wait until the machine has been idle for/, ['4', '5']);
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = lastPatch(api);
    expect(body).toMatchObject({
      docker_compact_threshold_gib: 50,
      docker_compact_idle_minutes: 45,
    });
    expect(body).not.toHaveProperty('docker_compact');
  });

  it('says when the agent cannot make the disk smaller; Turn off sets the mode field and waits for Save', async () => {
    const api = detail(windows({}, { can_compact: false, reason: 'no_admin' }));
    renderApp(api, '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.getByText(/does not run as administrator/)).toBeTruthy();
    expect(
      screen.getByText('Cannot: the agent has no administrator rights'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Off/ }).checked).toBe(
      true,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toMatchObject({ docker_compact: 'off' });
  });

  it('shows nothing for a machine without a Docker Desktop disk file', async () => {
    renderApp(detail(machine()), '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.queryByRole('heading', { name: 'Docker disk' })).toBeNull();
  });
});
