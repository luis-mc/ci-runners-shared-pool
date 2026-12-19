// runners R5.83, OPS86: the Advanced row of Settings sets the free disk to keep, per machine; the change saves at once (LOOK430, D770).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const GB = 1024 ** 3;

const withDisk = (settings: Record<string, unknown>, policy: Record<string, unknown>) => {
  const m = machine();
  return {
    ...m,
    settings: { ...m.settings, ...settings },
    policy: { on_battery: false, battery_known: false, ...policy },
    facts: { ...m.facts, disk_free_bytes: 82 * GB },
  };
};

const open = (m: ReturnType<typeof withDisk>) =>
  signedIn().on('GET', '/api/v1/machines/:id', m).on('PATCH', '/api/v1/machines/:id', m);

const lastPatch = (api: ReturnType<typeof open>) =>
  api.calls.filter((c) => c.method === 'PATCH').pop()?.body as Record<string, unknown>;

const SETTINGS = '/pool/machines/m1?tab=settings';
const row = async () =>
  within((await screen.findByText('Free disk to keep')).closest('tr') as HTMLElement);

describe('Free disk to keep', () => {
  it('shows the value in force in its Advanced row', async () => {
    renderApp(open(withDisk({}, { disk_floor_gib: 10 })), SETTINGS);
    expect((await row()).getByText('10 GB')).toBeTruthy();
    expect(screen.getByTitle('Change: Free disk to keep')).toBeTruthy();
  });

  it('prefers the console value and saves a new one at once, with Saved and Undo', async () => {
    const api = open(withDisk({ disk_floor_gib: 100 }, { disk_floor_gib: 100 }));
    renderApp(api, SETTINGS);
    expect((await row()).getByText('100 GB')).toBeTruthy();
    fireEvent.click(screen.getByTitle('Change: Free disk to keep'));
    fireEvent.click(await screen.findByRole('button', { name: '50 GB' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toEqual({ disk_floor_gib: 50 });
    expect(await screen.findByText('Saved · Free disk to keep: 50 GB')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    expect(lastPatch(api)).toEqual({ disk_floor_gib: 100 });
  });

  it('does not send the floor when another Advanced row changed', async () => {
    const api = open(withDisk({}, { disk_floor_gib: 10 }));
    renderApp(api, SETTINGS);
    await row();
    fireEvent.click(screen.getByTitle('Change: Wait for the job-started hook'));
    fireEvent.click(await screen.findByRole('button', { name: '1 min' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).not.toHaveProperty('disk_floor_gib');
  });

  it('shows a floor that is off in config read-only', async () => {
    renderApp(open(withDisk({}, { disk_floor_off: true })), SETTINGS);
    expect((await row()).getByText('Off in config.toml on this machine')).toBeTruthy();
    expect(screen.queryByTitle('Change: Free disk to keep')).toBeNull();
  });
});
