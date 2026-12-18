// R5.22: the machines screen lists machines, edits the share and the pause, removes. LOOK430 (D768-D771): the page has tabs,
// every change saves at once with "Saved · Undo" (D770), no Save bar, no Cancel.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, machine, renderApp, signedIn, viewer } from '../../testing/mock';
import { MACHINE_ONE_WORDS } from '../runnermodel/words';
import { currentChoice } from './PoolSize';

afterEach(cleanup);

const running = [
  {
    id: 9,
    repository: 'octo/app',
    run_id: 1,
    run_attempt: 1,
    github_job_id: 1,
    job_name: 'e2e',
    labels: [],
    state: 'running' as const,
  },
];

const bodyOf = (api: ReturnType<typeof signedIn>) =>
  api.calls.find((c) => c.method === 'PATCH')?.body as Record<string, unknown>;
const rowOf = async (name: string) =>
  (await screen.findByText(name)).closest('tr') as HTMLElement;

describe('Machine detail', () => {
  const base = () =>
    signedIn()
      .on('GET', '/api/v1/machines/:id', machine({ running_jobs: running }))
      .on('PATCH', '/api/v1/machines/:id', machine());

  // D771: the backend check boxes are gone; About lists what crsp found, read only. D768: the share is one slider in Settings.
  it('shows what was found on About (no check boxes) and the share slider on Settings', async () => {
    renderApp(base(), '/pool/machines/m1?tab=about');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    expect(await screen.findByText(MACHINE_ONE_WORDS.foundTitle)).toBeTruthy();
    expect(screen.getByText('Docker')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    cleanup();
    renderApp(base(), '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: MACHINE_ONE_WORDS.shareLabel,
    });
    expect(slider.value).toBe('80');
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText(MACHINE_ONE_WORDS.shareHelp)).toBeTruthy();
  });

  it('writes the reason a backend cannot be used once, not twice', async () => {
    const why = 'WSL is installed but not ready; run wsl --install';
    const api = signedIn().on(
      'GET',
      '/api/v1/machines/:id',
      machine({
        backends: [
          { name: 'wsl2', present: true, usable: false, allowed: false, reason: why },
        ],
      }),
    );
    renderApp(api, '/pool/machines/m1?tab=about');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    expect(await screen.findAllByText(why)).toHaveLength(1);
  });

  it('saves the share at once when the slider is let go, sends both budgets, and says Saved', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: MACHINE_ONE_WORDS.shareLabel,
    });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.change(slider, { target: { value: '60' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(bodyOf(api)).toEqual({ budget_cpu_pct: 60, budget_memory_pct: 60 });
    expect(await screen.findByText(/^Saved/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Undo/ })).toBeTruthy();
  });

  // D771: ONE pause control replaces Pause, Resume and the drain question; it saves at once.
  it('pauses with the one control: no question, saves at once', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    await screen.findByText(MACHINE_ONE_WORDS.workTitle);
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Pause until/ }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bodyOf(api)).toEqual({ mode: 'automatic', pause: 'one_hour' });
    expect(await screen.findByText(/^Saved/)).toBeTruthy();
  });

  // D771: Resume is "Take jobs" in the same control.
  it('takes jobs again from a paused machine with the same control, without a question', async () => {
    const paused = machine({
      state: 'drained',
      settings: { ...machine().settings, mode: 'paused' },
    });
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', paused)
      .on('PATCH', '/api/v1/machines/:id', machine());
    renderApp(api, '/pool/machines/m1?tab=settings');
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLInputElement>('radio', { name: /Pause until/ }).checked,
      ).toBe(true),
    );
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Take jobs/ }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(bodyOf(api)).toEqual({
      mode: 'automatic',
      pause_on_battery: false,
      pause: 'none',
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // CRSP235, scheduling R5.75, LOOK334, D770: the hook wait is an Advanced row, 1 or 2 minutes, sent when it is picked.
  it('has the job-started hook wait in an Advanced row and sends only it at once', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    const row = await rowOf(MACHINE_ONE_WORDS.advHook);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.click(within(row).getByRole('button', { name: 'Change' }));
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: '1 min' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = bodyOf(api);
    expect(body.gate_max_wait_minutes).toBe(1);
    for (const k of ['mode', 'pause_on_battery', 'cpu_cap_pct', 'docker_compact'])
      expect(body).not.toHaveProperty(k);
    expect(await screen.findByText(/^Saved/)).toBeTruthy();
  });

  // CRSP500, LOOK185: the Doctor's deep link lands on the Advanced pane of Settings.
  it('keeps the hook wait in the Advanced pane, the place the old #gate-max-wait link lands on', async () => {
    renderApp(base(), '/pool/machines/m1?tab=settings');
    await screen.findByText(MACHINE_ONE_WORDS.advHook);
    const pane = document.getElementById('advanced');
    expect(pane?.textContent).toContain(MACHINE_ONE_WORDS.advHook);
  });

  it('saves a drain time from its Advanced row and sends only that field, never the saved hook wait above the cap', async () => {
    const m = machine({
      running_jobs: running,
      settings: { ...machine().settings, gate_max_wait_minutes: 30 },
    });
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', m)
      .on('PATCH', '/api/v1/machines/:id', m);
    renderApp(api, '/pool/machines/m1?tab=settings');
    const row = await rowOf(MACHINE_ONE_WORDS.advDrain);
    fireEvent.click(within(row).getByRole('button', { name: 'Change' }));
    fireEvent.click(screen.getByRole('button', { name: '60 min' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(bodyOf(api)).toEqual({ drain_timeout_minutes: 60 });
  });

  it('opens the Restart the agent wizard from the Actions menu', async () => {
    renderApp(base(), '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restart the agent' }));
    expect(await screen.findByText(/Nothing has changed yet/)).toBeTruthy();
  });

  it('leaves Restart the agent out of the Actions menu while the machine is offline', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', machine({ online: false }));
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    expect(screen.queryByRole('button', { name: 'Restart the agent' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove from pool' })).toBeTruthy();
  });

  it('does nothing when the Remove question is cancelled', async () => {
    const api = base().on('DELETE', '/api/v1/machines/:id', () =>
      apiError(409, 'needs_confirmation', 'Confirm.', []),
    );
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove from pool' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove build-1?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByText('Remove build-1?')).toBeNull());
    expect(
      api.calls.filter((c) => c.method === 'DELETE' && c.query.get('confirm') === 'true'),
    ).toHaveLength(0);
  });

  it('never offers Remove crsp on a machine page (CRSP496)', async () => {
    const api = base().on('POST', '/api/v1/remove', {});
    renderApp(api, '/pool/machines/m1');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    expect(screen.queryByRole('button', { name: 'Remove crsp' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Remove crsp' })).toBeNull();
    expect(api.count('POST', '/api/v1/remove')).toBe(0);
  });

  it('shows the viewer the settings locked, with no Save, and says why', async () => {
    renderApp(
      signedIn(viewer).on('GET', '/api/v1/machines/:id', machine()),
      '/pool/machines/m1?tab=settings',
    );
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: MACHINE_ONE_WORDS.shareLabel,
    });
    expect(slider.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Take jobs/ }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Actions' }).disabled,
    ).toBe(true);
  });
});

describe('Machine detail, one page', () => {
  const base = () =>
    signedIn().on('GET', '/api/v1/machines/:id', machine({ running_jobs: running }));
  it('has tabs, no Save bar and no Cancel (D770), and Remove in the Actions menu', async () => {
    renderApp(base(), '/pool/machines/m1');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    const tabs = within(screen.getByRole('tablist', { name: 'Machine sections' }));
    for (const t of ['Overview', 'Runners', 'Settings', 'About', 'Activity'])
      expect(tabs.getByRole('tab', { name: t })).toBeTruthy();
    expect(tabs.getByRole('tab', { name: /^Issues/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('button', { name: 'Remove from pool' })).toBeTruthy();
  });

  it('keeps the h1 when the machine could not load', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', () =>
      apiError(500, 'internal', 'The controller could not answer.'),
    );
    renderApp(api, '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Machine' }),
    ).toBeTruthy();
    expect(await screen.findByText(/Could not load the machine/)).toBeTruthy();
  });
});

describe('Machine detail, a drain that waits', () => {
  it('names the job that holds the drain, how long it runs, and what to do when it is far past its usual time', async () => {
    const job = {
      id: 9,
      github_job_id: 9,
      job_name: 'build',
      repository: 'octo/app',
      run_id: 7,
      run_attempt: 1,
      labels: [],
      state: 'running' as const,
      runner_name: 'runner-1',
    };
    const api = signedIn().on(
      'GET',
      '/api/v1/machines/:id',
      machine({
        state: 'draining',
        pending_change: {
          id: 'c1',
          machine_id: 'm1',
          kind: 'drain',
          state: 'waiting',
          started_at: 'x',
          waiting_for: [job],
          holder: { job, running_seconds: 2700, usual_seconds: 600, over_usual: true },
          choices: ['wait_longer', 'cancel'],
        },
      }),
    );
    renderApp(api, '/pool/machines/m1');
    expect(await screen.findByText('octo/app build on runner-1')).toBeTruthy();
    expect(screen.getByText('45 min')).toBeTruthy();
    expect(screen.getByText('10 min')).toBeTruthy();
    expect(screen.getByText(/never stops a job/)).toBeTruthy();
  });

  const waiting = (choices: ('wait_longer' | 'cancel')[]) => {
    const job = {
      id: 9,
      github_job_id: 9,
      job_name: 'build',
      repository: 'octo/app',
      run_id: 7,
      run_attempt: 1,
      labels: [],
      state: 'running' as const,
      runner_name: 'runner-1',
    };
    return machine({
      state: 'draining',
      pending_change: {
        id: 'c1',
        machine_id: 'm1',
        kind: 'drain',
        state: 'needs_you',
        started_at: 'x',
        waiting_for: [job],
        choices,
      },
    });
  };

  it('has a Wait longer button that sends the decision with the machine timeout', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', waiting(['wait_longer', 'cancel']))
      .on('POST', '/api/v1/machines/:id/changes/:cid', {});
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Wait longer' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/changes/c1')).toBe(1),
    );
    expect(
      api.calls.find((c) => c.path === '/api/v1/machines/m1/changes/c1')?.body,
    ).toEqual({ decision: 'wait_longer', wait_minutes: 30 });
  });

  it('says why Wait longer failed', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', waiting(['wait_longer']))
      .on('POST', '/api/v1/machines/:id/changes/:cid', () =>
        apiError(409, 'conflict', 'The change has ended.'),
      );
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Wait longer' }));
    expect(await screen.findByText(/Could not wait longer/)).toBeTruthy();
  });

  it('offers no Wait longer when the change does not allow it', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', waiting(['cancel']));
    renderApp(api, '/pool/machines/m1');
    await screen.findByText('Waiting for jobs to finish');
    expect(screen.queryByRole('button', { name: 'Wait longer' })).toBeNull();
  });
});

// D768: the "Room for the pool" section is gone; only the pure choice helper stays.
describe('Machine detail, the pool size helper', () => {
  const fits = {
    known: true,
    ok: true,
    needs_shrink_confirm: false,
    nearest: [],
    total_gib: 32,
    used_outside_gib: 8,
    memory_budget_gib: 27.2,
    room_gib: 19.2,
    cpu_budget: 4,
    decided: 'fits',
    current_memory_gib: 0,
    current_cpus: 0,
    recommended_half: { memory_gib: 9, cpus: 2 },
    recommended_three_quarters: { memory_gib: 14, cpus: 3 },
  };
  it('currentChoice: none when no size is set, Custom when the room is unknown', () => {
    expect(currentChoice(fits, 0, 0)).toBeUndefined();
    expect(currentChoice(fits, 9, 2)).toBe('half');
    expect(currentChoice(fits, 14, 3)).toBe('three');
    expect(currentChoice(undefined, 9, 2)).toBe('custom');
    expect(currentChoice({ ...fits, known: false }, 9, 2)).toBe('custom');
  });
});
