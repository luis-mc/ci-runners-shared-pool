// CRSP735, CRSP767: Setup > Machines as the prototype has it: one title line, the tabs List / Default settings / Issues
// (each at its own address), no stat cards and no row ticks. CRSP738: a Table with rowOpen rows is a treegrid.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import { machine, renderApp, runner, signedIn, viewer } from '../../../../testing/mock';
import { headName } from '../../../../testing/table';
import { DEFAULT_DEFS } from './MachineDefaults';
import { isSetupIssue, machineIssues } from './MachineIssues';
import { kindOf, sizeOf } from './MachinesPage';

afterEach(cleanup);

const list = (
  items = [machine(), machine({ id: 'm2', name: 'build-2', state: 'drained' })],
) =>
  signedIn()
    .on('GET', '/api/v1/machines', { items })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/doctor/findings', { items: [] })
    .on('GET', '/api/v1/settings/pool', {
      budget_memory_pct: 85,
      budget_cpu_pct: 60,
      size_slots_from_machine: true,
      default_job_slots: 4,
      drain_timeout_minutes: 60,
      disk_floor_gib: 20,
    });

type Finding = Schemas['DoctorFinding'];
const finding = (over: Partial<Finding> = {}): Finding => ({
  check: 'machine.runner_leftovers',
  subject: { kind: 'machine', id: 'm1', name: 'build-1' },
  severity: 'warn',
  title: '22 leftovers of an older install',
  detail: 'Old runner folders are still on the machine.',
  fix: { text: 'Remove them.', link: '/pool/machines/m1' },
  needs_admin: false,
  milestone: 1,
  checked_at: '2026-11-14T10:00:12Z',
  ...over,
});

describe('Setup machines list', () => {
  it('draws the title line, the tabs and one table with the runners and no load columns (LOOK327, LOOK336)', async () => {
    const api = list([
      machine({ worst_disk_used_pct: 55 }),
      machine({ id: 'm2', name: 'win-1', os: 'windows', online: false }),
    ]).on('GET', '/api/v1/runners', {
      items: [runner({ id: 'r1', name: 'run-a', machine_id: 'm1' })],
    });
    renderApp(api, '/pool/machines');
    const table = await screen.findByRole('table', {
      name: 'Every machine of the pool, problems first',
    });
    const heads = within(table)
      .getAllByRole('columnheader')
      .map((h) => headName(h));
    for (const h of ['Status', 'Machine', 'System', 'Version', 'Last seen', 'Runners'])
      expect(heads).toContain(h);
    for (const h of ['Slots busy', 'CPU', 'Memory', 'Disk used'])
      expect(heads).not.toContain(h);
    expect(within(table).queryByRole('meter')).toBeNull();
    expect(screen.getAllByText('2 machines').length).toBeGreaterThan(0);
    expect(screen.getByText('1 needs a look')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'List' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Default settings' })).toBeTruthy();
    expect(within(table).getByText('Offline')).toBeTruthy();
    expect(screen.queryByText('Machines online')).toBeNull();
    expect(
      within(table).getByRole('link', { name: 'build-1' }).getAttribute('href'),
    ).toBe('/pool/machines/m1');
    // The runners of a machine are links with their state word; a machine without one says so.
    expect(within(table).getByRole('link', { name: 'run-a' }).getAttribute('href')).toBe(
      '/pool/runners/r1',
    );
    expect(within(table).getByText(/\(online\)/)).toBeTruthy();
    expect(within(table).getByText('No runner is on win-1.')).toBeTruthy();
  });

  it('has no row ticks and no search box any more (Pause, Resume and Remove are on the machine page)', async () => {
    renderApp(list(), '/pool/machines');
    await screen.findByRole('table', { name: /Every machine/ });
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Search machines' })).toBeNull();
  });

  it('filters by system with the chips and says how many are shown', async () => {
    renderApp(
      list([machine(), machine({ id: 'm2', name: 'win-1', os: 'windows' })]),
      '/pool/machines',
    );
    const table = await screen.findByRole('table', { name: /Every machine/ });
    expect(within(table).getByRole('link', { name: 'win-1' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Windows' }));
    await waitFor(() =>
      expect(within(table).queryByRole('link', { name: 'build-1' })).toBeNull(),
    );
    expect(within(table).getByRole('link', { name: 'win-1' })).toBeTruthy();
    expect(screen.getByText('1 machine')).toBeTruthy();
  });

  it('has the bottom bar with Agent installers and the one primary Add a machine, disabled with its reason for a viewer', async () => {
    renderApp(
      list().on('GET', '/api/v1/me', {
        user: viewer,
        csrf: 'tok',
        github_signin: { state: 'active', expires_at: '2026-12-17T18:30:00Z' },
      }),
      '/pool/machines',
    );
    await screen.findByRole('table', { name: /Every machine/ });
    const bar = screen.getByRole('region', { name: 'Machines' });
    expect(
      within(bar)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Agent installers', 'Add a machine']);
    expect(
      within(bar).getByRole<HTMLButtonElement>('button', { name: 'Add a machine' })
        .disabled,
    ).toBe(true);
    expect(
      [...document.querySelectorAll('[data-kind="primary"]')].map((b) => b.textContent),
    ).toEqual(['Add a machine']);
  });

  it('says what to do when there is no machine', async () => {
    renderApp(list([]), '/pool/machines');
    expect(await screen.findByText(/No machines yet/)).toBeTruthy();
  });

  it('sorts a machine into the prototype Size and Type words', () => {
    const gib = 2 ** 30;
    expect(sizeOf(machine({ facts: { memory_bytes: 8 * gib } }))).toBe('small');
    expect(sizeOf(machine({ facts: { memory_bytes: 32 * gib } }))).toBe('medium');
    expect(sizeOf(machine({ facts: { memory_bytes: 128 * gib } }))).toBe('large');
    expect(sizeOf(machine())).toBeUndefined();
    expect(kindOf('docker')).toBe('docker');
    expect(kindOf('tart')).toBe('tart');
    expect(kindOf('persistent')).toBe('host');
  });
});

describe('Machines tabs', () => {
  it('opens Default settings and Issues at their own addresses', async () => {
    const a = renderApp(list(), '/pool/machines/defaults');
    expect(await screen.findByText('Default settings of every machine')).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Default settings' }).getAttribute('aria-selected'),
    ).toBe('true');
    a.unmount();
    cleanup();
    renderApp(list(), '/pool/machines/issues');
    expect(
      await screen.findByText('No machine or runner has a setup issue.'),
    ).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Issues' }).getAttribute('aria-selected'),
    ).toBe('true');
  });
});

describe('Machines > Default settings', () => {
  it('lists the four defaults with how many machines already have each', async () => {
    renderApp(list(), '/pool/machines/defaults');
    const table = await screen.findByRole('table', {
      name: 'Default settings of every machine',
    });
    for (const d of DEFAULT_DEFS)
      expect(within(table).getAllByText(d.name).length).toBeGreaterThan(0);
    expect(DEFAULT_DEFS.map((d) => d.name)).toEqual([
      'CPU budget',
      'Memory budget',
      'Keep free on disk',
      'Clean the workspace',
    ]);
    // Both machines have 80% and no disk floor; the pool says 60%, 85% and 20 GB.
    expect(within(table).getAllByText('0 of 2').length).toBeGreaterThan(0);
  });

  it('asks first when machines differ, then writes the default into each ticked machine', async () => {
    const api = list().on('PATCH', '/api/v1/machines/:id', machine());
    renderApp(api, '/pool/machines/defaults');
    const table = await screen.findByRole('table', {
      name: 'Default settings of every machine',
    });
    // The first row is the CPU budget.
    fireEvent.click(
      within(table).getAllByRole('button', { name: /Apply to all machines/ })[0]!,
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Apply CPU budget to all machines',
    });
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Overwrite 2 machines' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(api.count('PATCH', '/api/v1/machines/m2')).toBe(1);
    expect(api.calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      budget_cpu_pct: 60,
    });
  });

  it('leaves Clean the workspace as Not built yet, with Apply off', async () => {
    renderApp(list(), '/pool/machines/defaults');
    const table = await screen.findByRole('table', {
      name: 'Default settings of every machine',
    });
    expect(within(table).getAllByText(/Not built yet/).length).toBeGreaterThan(0);
  });
});

describe('Machines > Issues', () => {
  it('keeps only the Doctor problems about a machine or a runner', () => {
    expect(isSetupIssue(finding())).toBe(true);
    expect(isSetupIssue(finding({ check: 'runner.logon' }))).toBe(true);
    expect(isSetupIssue(finding({ check: 'workflow.labels' }))).toBe(false);
    expect(isSetupIssue(finding({ severity: 'ok' }))).toBe(false);
  });

  it('counts the findings and the machines only the controller flags, once each', () => {
    const flagged = machine({ id: 'm2', name: 'off', online: false });
    const sets = machineIssues([finding()], [machine(), flagged]);
    expect(sets.findings).toHaveLength(1);
    expect(sets.flagged.map((f) => f.m.id)).toEqual(['m2']);
    expect(sets.count).toBe(2);
    expect(machineIssues(undefined, [machine()]).count).toBe(0);
  });

  it('shows each finding with its title and counts them on the tab', async () => {
    const api = list().on('GET', '/api/v1/doctor/findings', { items: [finding()] });
    renderApp(api, '/pool/machines/issues');
    // CRSP763 (D410): the one problem table of the Doctor, its row the object and the short what, the fix on the row.
    const [pane] = await screen.findAllByRole('region', {
      name: /Machine and runner setup issues/,
    });
    if (!pane) throw new Error('no Issues pane');
    expect(
      await within(pane).findByText(/22 leftovers of an older install/),
    ).toBeTruthy();
    expect(within(pane).getByRole('treegrid')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Issues 1' })).toBeTruthy();
  });

  it('says no machine has a setup issue when there is none', async () => {
    renderApp(list([machine()]), '/pool/machines/issues');
    expect(
      await screen.findByText('No machine or runner has a setup issue.'),
    ).toBeTruthy();
  });

  it('lists a machine the controller flags with a link to it', async () => {
    renderApp(
      list([machine({ id: 'm9', name: 'off-box', online: false })]),
      '/pool/machines/issues',
    );
    const link = await screen.findByRole('link', { name: 'Open off-box' });
    expect(link.getAttribute('href')).toBe('/pool/machines/m9');
  });
});
