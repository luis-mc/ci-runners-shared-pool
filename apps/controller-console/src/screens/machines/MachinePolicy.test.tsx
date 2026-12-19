// R5.61 to R5.64 (LOOK430, D770, D771): Settings shows the one pause control ("When it takes jobs") and the CPU cap row of Advanced, saves
// each change at once with "Saved · Undo", and the Machines list says why a machine takes no job.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { machine, renderApp, signedIn, viewer } from '../../testing/mock';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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

  it('shows a cap that failed and why, in the Advanced row (restored; no decision removed it)', async () => {
    renderApp(
      detail(
        machine({
          policy: {
            on_battery: false,
            battery_known: true,
            cpu_cap_state: 'failed',
            cpu_cap_detail: '1 of 2 runner services could not be capped',
          },
        }),
      ),
      SETTINGS,
    );
    expect(
      await screen.findByText(/The CPU cap was not set\. 1 of 2 runner services/),
    ).toBeTruthy();
  });

  it('says Setting the CPU cap while it applies, reads again by itself, and settles', async () => {
    const pol = (state: string, detail?: string) => ({
      on_battery: false,
      battery_known: true,
      cpu_cap_state: state,
      ...(detail ? { cpu_cap_detail: detail } : {}),
    });
    const api = detail(
      withSettings({ cpu_cap_pct: 100 }, { policy: pol('failed', 'access denied') }),
    );
    renderApp(api, SETTINGS);
    expect(
      await screen.findByText(/The CPU cap was not set\. access denied/),
    ).toBeTruthy();
    // The controller answers applying (no old error) until the agent reports 50.
    const applying = withSettings({ cpu_cap_pct: 50 }, { policy: pol('applying') });
    api
      .on('GET', '/api/v1/machines/:id', applying)
      .on('PATCH', '/api/v1/machines/:id', applying);
    // Only the interval is faked: the page reads again every 2 s while applying.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    fireEvent.click(screen.getByTitle('Change: CPU cap while someone uses the PC'));
    fireEvent.click(await screen.findByRole('button', { name: '50%' }));
    expect(await screen.findByText('Setting the CPU cap.')).toBeTruthy();
    expect(screen.queryByText(/The CPU cap was not set/)).toBeNull();
    api.on(
      'GET',
      '/api/v1/machines/:id',
      withSettings({ cpu_cap_pct: 50 }, { policy: pol('applied') }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    vi.useRealTimers();
    await waitFor(() => expect(screen.queryByText('Setting the CPU cap.')).toBeNull());
    expect(screen.queryByText(/The CPU cap was not set/)).toBeNull();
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

// OPS29, restored (LOOK430, owner 18 Dec): the Overview and the Machines list read one computed state (`taking`); each reason says
// the same words wherever the page shows them.
describe('One state for taking jobs', () => {
  const cases = [
    [
      'stopped',
      'Paused',
      'You paused it from the console. The jobs that run finish. Resume takes jobs again.',
    ],
    [
      'mode_paused',
      'Paused',
      'The mode is Paused. It takes no new job. The jobs that run finish.',
    ],
    [
      'tray_paused',
      'Paused',
      'It was paused from the tray. It takes no new job. The jobs that run finish.',
    ],
    [
      'on_battery',
      'On battery',
      'It takes no new job while it runs on battery. The jobs that run finish.',
    ],
    [
      'base_image_missing',
      'Needs a base image',
      'A backend it may use has no runner base image on the machine.',
    ],
    [
      'disk_low',
      'Disk low',
      'Its disk is almost full. It takes no new job until there is room.',
    ],
  ] as const;
  const reasoned = (reason: (typeof cases)[number][0]) =>
    machine({
      state: reason === 'stopped' ? 'drained' : 'active',
      accepting: false,
      taking: { taking_jobs: false, reason },
    });

  it('says why a machine takes no new job, on the Overview', async () => {
    renderApp(detail(reasoned('on_battery')), '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    expect(
      await screen.findByText(
        'On battery. It takes no new job while it runs on battery. The jobs that run finish.',
      ),
    ).toBeTruthy();
  });

  for (const [reason, word, note] of cases) {
    it(`says ${reason} the same everywhere`, async () => {
      const m = reasoned(reason);
      renderApp(detail(m), '/pool/machines/m1');
      await screen.findByRole('heading', { name: 'build-1' });
      expect(await screen.findByText(`${word}. ${note}`)).toBeTruthy();
      expect(screen.queryByText('Taking jobs')).toBeNull();
      cleanup();
      const list = signedIn().on('GET', '/api/v1/machines', { items: [m] });
      renderApp(list, '/pool/machines');
      const table = await screen.findByRole('table', { name: /Every machine/ });
      expect(within(table).getByText(word)).toBeTruthy();
    });
  }

  it('says Taking jobs in the list and adds no reason line on the Overview', async () => {
    renderApp(detail(machine({ slots_used: 0 })), '/pool/machines/m1');
    await screen.findByRole('heading', { name: 'build-1' });
    expect(screen.queryByText(/It takes no new job/)).toBeNull();
    expect(screen.queryByText('Paused', { exact: false })).toBeNull();
  });
});
