// caches R5.51 to R5.54: the Docker disk section of Settings > Advanced shows the compact policy, saves each control at once with Saved and Undo (LOOK430, D770), and says when the agent cannot compact.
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

const SETTINGS = '/pool/machines/m1?tab=settings';
// A typed number is saved when the person stops (800 ms), so the wait is longer than the default.
const SLOW = { timeout: 4000 };

describe('Docker disk section', () => {
  it('shows the numbers, the state and the policy', async () => {
    renderApp(detail(), SETTINGS);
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
    // CRSP975: a Windows compact restarts WSL, so the page says crsp does not start it and has no idle field.
    expect(screen.getByText(/does not start this by itself on Windows/)).toBeTruthy();
    expect(screen.queryByText(/idle for/)).toBeNull();
  });

  it('saves the mode at once, sends only the mode, and says Saved with Undo', async () => {
    const api = detail();
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    fireEvent.click(screen.getByRole('radio', { name: /^Off/ }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = lastPatch(api);
    expect(body).toEqual({ docker_compact: 'off' });
    expect(await screen.findByText(/^Saved · .*: off$/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    expect(lastPatch(api)).toEqual({ docker_compact: 'auto' });
  });

  it('saves the threshold and the idle minutes when each is set, one field per change', async () => {
    const api = detail({ ...windows(), os: 'linux' });
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    // A number is set on the keypad: the field opens it, Done closes it, the change is saved shortly after.
    const key = async (field: RegExp, digits: string[]) => {
      fireEvent.click(screen.getByRole('button', { name: field }));
      const dialog = await screen.findByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));
      for (const k of digits)
        fireEvent.click(within(dialog).getByRole('button', { name: k }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    };
    await key(/Start when this much can be reclaimed/, ['5', '0']);
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1), SLOW);
    expect(lastPatch(api)).toEqual({ docker_compact_threshold_gib: 50 });
    await key(/Wait until the machine has been idle for/, ['4', '5']);
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2), SLOW);
    expect(lastPatch(api)).toEqual({ docker_compact_idle_minutes: 45 });
  });

  it('says it waits for Compact now on Windows, and asks for the threshold', async () => {
    renderApp(detail(windows({}, { reason: 'needs_approval' })), SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.getByText('Waiting for you: press Compact now')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Ask me when this much can be reclaimed/ }),
    ).toBeTruthy();
  });

  it('says when the agent cannot make the disk smaller; Turn off saves the mode at once', async () => {
    const api = detail(windows({}, { can_compact: false, reason: 'no_admin' }));
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.getByText(/does not run as administrator/)).toBeTruthy();
    expect(
      screen.getByText('Cannot: the agent has no administrator rights'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toEqual({ docker_compact: 'off' });
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Off/ }).checked).toBe(
      true,
    );
  });

  it('shows nothing for a machine without a Docker Desktop disk file', async () => {
    renderApp(detail(machine()), SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.queryByRole('heading', { name: 'Docker disk' })).toBeNull();
  });
});
