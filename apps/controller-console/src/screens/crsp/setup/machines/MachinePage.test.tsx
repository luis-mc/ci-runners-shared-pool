// CRSP735, CRSP763, LOOK430: the ONE machine page of Setup: six tabs (the tab in `?tab=`), settings that save at once with
// "Saved · Undo" (D770), one pause control and one Actions menu (D771), the found list read only (D771).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn, type MockApi } from '../../../../testing/mock';

afterEach(cleanup);

const finding = {
  check: 'machine.agent',
  subject: { kind: 'machine', id: 'm1', name: 'build-1' },
  severity: 'fail',
  title: 'build-1 has a problem',
  fix: { text: 'Look at build-1.' },
  needs_admin: false,
  finding_id: 'machine.agent:m1',
  milestone: 1,
  checked_at: '2026-12-08T10:00:00Z',
};

const base = (m = machine(), findings: unknown[] = []): MockApi =>
  signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('PATCH', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/audit', { items: [] })
    .on('GET', '/api/v1/doctor/findings', { items: findings });

const patches = (api: MockApi) =>
  api.calls
    .filter((c) => c.method === 'PATCH')
    .map((c) => c.body as Record<string, unknown>);

// The Setup sections are tabs too: the machine's own are in the list named 'Machine sections'.
const tabs = () =>
  within(screen.getByRole('tablist', { name: 'Machine sections' })).getAllByRole('tab');
const selected = () =>
  tabs()
    .filter((t) => t.getAttribute('aria-selected') === 'true')
    .map((t) => t.textContent);

describe('Setup machine page tabs', () => {
  it('has six tabs in order with Issues last and its count, and no Save bar (D770)', async () => {
    renderApp(base(machine(), [finding]), '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(tabs().map((t) => t.textContent?.replace(/^✕ /, ''))).toEqual([
        'Overview',
        'Runners',
        'Settings',
        'About',
        'Activity',
        'Issues 1',
      ]),
    );
    expect(selected()).toEqual(['Overview']);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('selects the tab named by ?tab=', async () => {
    renderApp(base(), '/pool/machines/m1?tab=about');
    expect(await screen.findByText('Found on this machine')).toBeTruthy();
    expect(selected()).toEqual(['About']);
    cleanup();
    renderApp(base(), '/pool/machines/m1?tab=runners');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    await waitFor(() => expect(selected()).toEqual(['Runners']));
  });

  it('opens the tab when it is pressed', async () => {
    renderApp(base(), '/pool/machines/m1');
    await screen.findByRole('tablist', { name: 'Machine sections' });
    fireEvent.click(tabs()[2]!);
    expect(
      await screen.findByRole('slider', { name: 'Share of this PC for CI' }),
    ).toBeTruthy();
    expect(selected()).toEqual(['Settings']);
  });

  it('sends an old ?tab=budget to Settings, at the share, and ?tab=events to Activity', async () => {
    renderApp(base(), '/pool/machines/m1?tab=budget');
    expect(
      await screen.findByRole('slider', { name: 'Share of this PC for CI' }),
    ).toBeTruthy();
    expect(selected()).toEqual(['Settings']);
    cleanup();
    renderApp(base(), '/pool/machines/m1?tab=events');
    expect(await screen.findByText('Events on this machine')).toBeTruthy();
    expect(selected()).toEqual(['Activity']);
  });
});

describe('Setup machine page settings', () => {
  it('saves the share on release as budget_cpu_pct and budget_memory_pct, says Saved, and Undo puts the old values back', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'Share of this PC for CI',
    });
    // Moving the handle sends nothing; letting go does.
    fireEvent.input(slider, { target: { value: '60' } });
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.change(slider, { target: { value: '60' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(patches(api)[0]).toEqual({ budget_cpu_pct: 60, budget_memory_pct: 60 });
    expect(await screen.findByText(/^Saved · Share of this PC: 60%/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    // LOOK475: Undo also puts back the jobs at once the controller reported (its jobs model).
    expect(patches(api)[1]).toEqual({
      budget_cpu_pct: 80,
      budget_memory_pct: 80,
      job_limits: { linux: 3 },
    });
    expect(await screen.findByText(/^Undone/)).toBeTruthy();
  });

  it('sends the pause choice at once, and Take jobs after it', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    expect(await screen.findByText('When it takes jobs')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Pause until/ }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(patches(api)[0]).toEqual({ mode: 'automatic', pause: 'one_hour' });
    expect(await screen.findByText(/^Saved · Paused for 1 hour/)).toBeTruthy();
  });

  it('sends a pause until the person resumes it, and the battery choice', async () => {
    const api = base(machine({ settings: { ...machine().settings, mode: 'paused' } }));
    renderApp(api, '/pool/machines/m1?tab=settings');
    const pause = await screen.findByRole<HTMLInputElement>('radio', {
      name: /Pause until/,
    });
    expect(pause.checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /Pause on battery/ }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(patches(api)[0]).toEqual({
      mode: 'automatic',
      pause_on_battery: true,
      pause: 'none',
    });
  });

  it('shows the Advanced rows without opening anything, and a row menu change saves at once', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    expect(await screen.findByText('Advanced')).toBeTruthy();
    // Visible with no fold to open.
    for (const name of [
      'Time to finish running jobs',
      'Wait for the job-started hook',
      'CPU cap while someone uses the PC',
      'Free disk to keep',
    ])
      expect(screen.getByText(name)).toBeTruthy();
    const row = screen
      .getByText('Time to finish running jobs')
      .closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Change' }));
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    const menu = screen.getByRole('group', { name: /^Change: / });
    fireEvent.click(within(menu).getByRole('button', { name: '60 min' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(patches(api)[0]).toEqual({ drain_timeout_minutes: 60 });
    expect(await screen.findByText(/^Saved/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});

describe('Setup machine page About', () => {
  it('says what was found on the machine, read only, with no check boxes (D771)', async () => {
    renderApp(base(), '/pool/machines/m1?tab=about');
    expect(await screen.findByText('Found on this machine')).toBeTruthy();
    expect(screen.getByText('Docker')).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /^Tick / })).toBeNull();
  });
});

describe('Setup machine page Actions menu (D771)', () => {
  it('has Restart the agent and Remove from pool, and no Pause or Resume button', async () => {
    renderApp(base(), '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('button', { name: 'Restart the agent' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove from pool' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
  });

  it('leaves Restart the agent out while the machine is offline, and keeps Remove', async () => {
    renderApp(base(machine({ online: false })), '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    expect(screen.queryByRole('button', { name: 'Restart the agent' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove from pool' })).toBeTruthy();
  });

  it('opens the restart wizard from Restart the agent', async () => {
    renderApp(base(), '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restart the agent' }));
    await waitFor(() =>
      expect(screen.queryByRole('tablist', { name: 'Machine sections' })).toBeNull(),
    );
  });
});
