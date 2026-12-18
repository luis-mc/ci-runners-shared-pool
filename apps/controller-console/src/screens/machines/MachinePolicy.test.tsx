// R5.61 to R5.64 (LOOK430, D770, D771): Settings shows the one pause control ("When it takes jobs") and the CPU cap row of Advanced, saves
// each change at once with "Saved · Undo", and the Machines list says why a machine takes no job.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn, viewer } from '../../testing/mock';

afterEach(cleanup);

const SETTINGS = '/pool/machines/m1?tab=settings';

const withSettings = (over: Record<string, unknown>, rest = {}) => {
  const m = machine(rest);
  return { ...m, settings: { ...m.settings, ...over } };
};

const detail = (m = machine()) =>
  signedIn().on('GET', '/api/v1/machines/:id', m).on('PATCH', '/api/v1/machines/:id', m);

const lastPatch = (api: ReturnType<typeof detail>) =>
  api.calls.filter((c) => c.method === 'PATCH').pop()?.body as Record<string, unknown>;

const radio = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });
const capRow = async () =>
  within(
    (await screen.findByText('CPU cap while someone uses the PC')).closest(
      'tr',
    ) as HTMLElement,
  );

describe('Machine policy section', () => {
  it('shows the pause control and the CPU cap of the machine in Settings', async () => {
    renderApp(
      detail(
        withSettings({ mode: 'automatic', pause_on_battery: false, cpu_cap_pct: 50 }),
      ),
      SETTINGS,
    );
    await screen.findByRole('heading', { name: 'build-1' });
    expect(radio(/^Take jobs/).checked).toBe(true);
    expect(radio(/^Pause on battery/).checked).toBe(false);
    expect((await capRow()).getByText('50%')).toBeTruthy();
    // D770: nothing is held for a Save bar.
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('pauses at once for an hour, sending only the pause, and says Saved', async () => {
    const api = detail();
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    fireEvent.click(radio(/^Pause until/));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = lastPatch(api);
    expect(body).toEqual({ mode: 'automatic', pause: 'one_hour' });
    for (const k of ['pause_on_battery', 'cpu_cap_pct', 'gate_max_wait_minutes'])
      expect(body).not.toHaveProperty(k);
    expect(await screen.findByText('Saved · Paused for 1 hour')).toBeTruthy();
  });

  it('saves the pause control and the CPU cap each at once, in their own PATCH', async () => {
    const api = detail();
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    fireEvent.click(radio(/^Take jobs/));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toEqual({
      mode: 'automatic',
      pause_on_battery: false,
      pause: 'none',
    });
    fireEvent.click(screen.getByTitle('Change: CPU cap while someone uses the PC'));
    fireEvent.click(await screen.findByRole('button', { name: '25%' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    expect(lastPatch(api)).toEqual({ cpu_cap_pct: 25 });
    expect(
      await screen.findByText('Saved · CPU cap while someone uses the PC: 25%'),
    ).toBeTruthy();
  });

  it('puts Pause on battery on and takes the pause back with Undo', async () => {
    const api = detail(withSettings({ pause_on_battery: false }));
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    fireEvent.click(radio(/^Pause on battery/));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toEqual({
      mode: 'automatic',
      pause_on_battery: true,
      pause: 'none',
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    expect(lastPatch(api)).toEqual({
      mode: 'automatic',
      pause_on_battery: false,
      pause: 'none',
    });
  });

  it('names the pause until a time and Take jobs ends it', async () => {
    const api = detail(
      withSettings(
        { pause_until: new Date(Date.now() + 3_600_000).toISOString() },
        {
          accepting: false,
          pause_reason: 'paused',
          taking: { taking_jobs: false, reason: 'tray_paused' },
        },
      ),
    );
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    expect(radio(/^Pause until/).checked).toBe(true);
    expect(screen.getByText(/^Paused until /)).toBeTruthy();
    fireEvent.click(radio(/^Take jobs/));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toEqual({
      mode: 'automatic',
      pause_on_battery: false,
      pause: 'none',
    });
  });

  it('shows the Paused mode as a pause until the person resumes, and Take jobs returns it to Automatic', async () => {
    const api = detail(
      withSettings(
        { mode: 'paused' },
        {
          accepting: false,
          pause_reason: 'paused',
          taking: { taking_jobs: false, reason: 'mode_paused' },
        },
      ),
    );
    renderApp(api, SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    expect(radio(/^Pause until/).checked).toBe(true);
    expect(screen.getByText('I resume it')).toBeTruthy();
    fireEvent.click(radio(/^Take jobs/));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(lastPatch(api)).toMatchObject({ mode: 'automatic', pause: 'none' });
  });

  it('reads Pause on battery from a machine that reports a battery, Take jobs from one that does not', async () => {
    renderApp(
      detail(
        withSettings(
          { pause_on_battery: undefined },
          { policy: { on_battery: false, battery_known: true } },
        ),
      ),
      SETTINGS,
    );
    await screen.findByRole('heading', { name: 'build-1' });
    expect(radio(/^Pause on battery/).checked).toBe(true);
    cleanup();
    renderApp(
      detail(
        withSettings(
          { pause_on_battery: undefined },
          { policy: { on_battery: false, battery_known: false } },
        ),
      ),
      SETTINGS,
    );
    await screen.findByRole('heading', { name: 'build-1' });
    expect(radio(/^Take jobs/).checked).toBe(true);
  });

  it('says the CPU cap is not supported on macOS and offers no value', async () => {
    renderApp(
      detail(
        machine({
          os: 'macos',
          policy: {
            on_battery: false,
            battery_known: false,
            cpu_cap_state: 'not_supported',
          },
        }),
      ),
      SETTINGS,
    );
    await screen.findByRole('heading', { name: 'build-1' });
    expect((await capRow()).getByText('Not supported on macOS yet')).toBeTruthy();
    expect(screen.queryByTitle('Change: CPU cap while someone uses the PC')).toBeNull();
  });

  it('shows a viewer the values and the reason the controls are off (UX-38)', async () => {
    renderApp(signedIn(viewer).on('GET', '/api/v1/machines/:id', machine()), SETTINGS);
    await screen.findByRole('heading', { name: 'build-1' });
    expect(radio(/^Pause until/).disabled).toBe(true);
    expect(radio(/^Take jobs/).disabled).toBe(true);
    const changes = screen.getAllByRole<HTMLButtonElement>('button', { name: 'Change' });
    expect(changes.length).toBeGreaterThan(0);
    for (const c of changes) expect(c.disabled).toBe(true);
  });
});

describe('Machines list: takes jobs', () => {
  it('says taking jobs, or why not, in a word (UX-58)', async () => {
    const api = signedIn().on('GET', '/api/v1/machines', {
      items: [
        machine({ slots_used: 0 }),
        machine({
          id: 'm2',
          name: 'laptop',
          accepting: false,
          pause_reason: 'on_battery',
          taking: { taking_jobs: false, reason: 'on_battery' },
        }),
        machine({
          id: 'm3',
          name: 'desk',
          accepting: false,
          pause_reason: 'paused',
          taking: { taking_jobs: false, reason: 'mode_paused' },
        }),
      ],
    });
    renderApp(api, '/pool/machines');
    const table = await screen.findByRole('table', { name: /Every machine/ });
    expect(within(table).getByText('Taking jobs')).toBeTruthy();
    expect(within(table).getByText('On battery')).toBeTruthy();
    expect(within(table).getByText('Paused')).toBeTruthy();
  });
});
