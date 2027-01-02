// CRSP735, CRSP763, LOOK430, LOOK470: the ONE machine page of Setup: seven tabs (the tab in `?tab=`), settings that save at once with
// "Saved · Undo" (D770), one pause control and one Actions menu (D771), the found list read only (D771).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiError,
  machine,
  renderApp,
  runner,
  signedIn,
  viewer,
  type MockApi,
} from '../../../../testing/mock';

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

/** What the agent reports of the PC: 8 CPUs and 16 GB, so the share sliders have a range. */
const spec = { cores: 8, memory_bytes: 16 * 2 ** 30 };

const base = (m = machine({ facts: spec }), findings: unknown[] = []): MockApi =>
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
  it('has seven tabs in order, Components after Runners and Issues last with its count, and no Save bar (D770, D825)', async () => {
    renderApp(base(machine({ facts: spec }), [finding]), '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    await waitFor(() =>
      expect(tabs().map((t) => t.textContent?.replace(/^✕ /, ''))).toEqual([
        'Overview',
        'Runners',
        'Components',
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

  it('says the state in the Now pane as Status, with the runners as a link to the Runners tab', async () => {
    renderApp(base(), '/pool/machines/m1');
    const now = (await screen.findByText('Now')).closest('section') as HTMLElement;
    expect(within(now).getByText('Status')).toBeTruthy();
    expect(within(now).getByText('online')).toBeTruthy();
    expect(within(now).getByText('Runners')).toBeTruthy();
    expect(within(now).getByRole('link', { name: 'none' })).toBeTruthy();
  });

  // LOOK508 (owner): the Overview's Runners line and the Runners tab heading say the same numbers, from the same definition.
  it('says the same rules and running-now numbers on the Overview and on the Runners tab', async () => {
    const lines = [
      {
        id: 'linux-container',
        system: 'linux',
        kind: 'ephemeral',
        how: 'Container per job (Docker)',
        available: true,
        why: 'Docker answers.',
        max: 24,
        up_to: true,
        suggested: { count: 2, size: 'medium', cap: '' },
        made: { count: 2, size: 'medium', cap: '' },
      },
    ];
    const proposal = {
      machine_id: 'm1',
      machine_name: 'build-1',
      state: 'approved',
      share_pct: 50,
      budget: { cpus: 8, memory_gb: 16 },
      lines,
      learned: { classes: [], typical: {} },
    };
    const m = machine({ facts: spec });
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', m)
      .on('GET', '/api/v1/machines', { items: [m] })
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ id: 'r1', machine_id: 'm1', state: 'busy' }),
          runner({ id: 'r2', machine_id: 'm1', state: 'idle' }),
          runner({ id: 'r3', machine_id: 'other', state: 'busy' }),
        ],
      })
      .on('GET', '/api/v1/audit', { items: [] })
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('GET', '/api/v1/machines/m1/runner-proposal', proposal);
    renderApp(api, '/pool/machines/m1');
    const now = (await screen.findByText('Now')).closest('section') as HTMLElement;
    expect(
      await within(now).findByRole('link', { name: '1 rule, 1 running now' }),
    ).toBeTruthy();
    cleanup();
    renderApp(api, '/pool/machines/m1?tab=runners');
    expect(await screen.findByText('Runners: 1 rule, 1 running now')).toBeTruthy();
  });

  // CRSP935: the column is Job limit with the size's name; the numbers are said once, above the table, as a share of the budget.
  it('says the job limit once on the Runners tab, not a size for each runner', async () => {
    const m = machine({ facts: spec });
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', m)
      .on('GET', '/api/v1/machines', { items: [m] })
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ id: 'r1', machine_id: 'm1', size_class: 'medium' }),
          runner({ id: 'r2', machine_id: 'm1', size_class: 'medium' }),
        ],
      })
      .on('GET', '/api/v1/audit', { items: [] })
      .on('GET', '/api/v1/doctor/findings', { items: [] });
    renderApp(api, '/pool/machines/m1?tab=runners');
    const table = await screen.findByRole('table', { name: 'Runners on build-1' });
    expect(within(table).getByRole('columnheader', { name: 'Job limit' })).toBeTruthy();
    expect(within(table).queryByRole('columnheader', { name: 'Largest job' })).toBeNull();
    expect(within(table).getAllByText('Medium')).toHaveLength(2);
    expect(within(table).queryByText(/up to/)).toBeNull();
    expect(
      screen.getAllByText(
        "One job can use up to 4 CPUs, 8 GB of the machine's shared CI budget. Nothing is reserved for a runner.",
      ),
    ).toHaveLength(1);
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
    fireEvent.click(tabs()[3]!);
    expect(await screen.findByRole('slider', { name: 'CPUs for jobs' })).toBeTruthy();
    expect(selected()).toEqual(['Settings']);
  });

  it('sends an old ?tab=budget to Settings, at the share, and ?tab=events to Activity', async () => {
    renderApp(base(), '/pool/machines/m1?tab=budget');
    expect(await screen.findByRole('slider', { name: 'CPUs for jobs' })).toBeTruthy();
    expect(selected()).toEqual(['Settings']);
    cleanup();
    renderApp(base(), '/pool/machines/m1?tab=events');
    expect(await screen.findByText('Events on this machine')).toBeTruthy();
    expect(selected()).toEqual(['Activity']);
  });
});

describe('Setup machine page settings', () => {
  it('has two sliders, CPUs and memory; each saves its own budget on release, says Saved, and Undo puts the old values back (D824)', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1?tab=settings');
    const cpus = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'CPUs for jobs',
    });
    const memory = screen.getByRole<HTMLInputElement>('slider', {
      name: 'Memory for jobs',
    });
    // 80% of 8 CPUs and 16 GB.
    expect(cpus.value).toBe('6');
    expect(memory.value).toBe('13');
    expect(screen.getByText('6 of 8 CPUs')).toBeTruthy();
    expect(screen.getByText('13 of 16 GB')).toBeTruthy();
    // Moving the handle sends nothing; letting go does.
    fireEvent.input(cpus, { target: { value: '4' } });
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
    fireEvent.change(cpus, { target: { value: '4' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    expect(patches(api)[0]).toEqual({ budget_cpu_pct: 50, job_limits: { linux: 2 } });
    expect(await screen.findByText(/^Saved · CPUs for jobs: 4 of 8/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    // LOOK475: Undo also puts back the jobs at once the controller reported (its jobs model).
    expect(patches(api)[1]).toEqual({
      budget_cpu_pct: 80,
      budget_memory_pct: 80,
      job_limits: { linux: 3 },
    });
    expect(await screen.findByText(/^Undone/)).toBeTruthy();
    fireEvent.change(memory, { target: { value: '8' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(3));
    expect(patches(api)[2]).toEqual({ budget_memory_pct: 50, job_limits: { linux: 2 } });
    expect(await screen.findByText(/^Saved · Memory for jobs: 8 of 16 GB/)).toBeTruthy();
  });

  it('keeps a slider inside what the controller accepts (10 to 95 percent) and links to what runs at once (D824)', async () => {
    renderApp(
      base(machine({ facts: { cores: 32, memory_bytes: 64 * 2 ** 30 } })),
      '/pool/machines/m1?tab=settings',
    );
    const cpus = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'CPUs for jobs',
    });
    expect(cpus.min).toBe('4'); // 10% of 32, rounded up
    expect(cpus.max).toBe('30'); // 95% of 32, rounded down
    expect(
      screen.getByRole('link', { name: 'See what runs at once' }).getAttribute('href'),
    ).toBe('/pool/machines/m1?tab=runners');
  });

  it('says the sliders wait when the machine has not reported its CPUs and memory (D824)', async () => {
    renderApp(base(machine()), '/pool/machines/m1?tab=settings');
    expect(
      await screen.findByText(/has not told crsp its CPUs and memory yet/),
    ).toBeTruthy();
    expect(screen.queryByRole('slider', { name: 'CPUs for jobs' })).toBeNull();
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

  it('no longer repeats the CPUs and the memory as rows of Advanced (D824)', async () => {
    renderApp(base(), '/pool/machines/m1?tab=settings');
    await screen.findByText('Advanced');
    const adv = screen
      .getByText('Time to finish running jobs')
      .closest('table') as HTMLElement;
    expect(within(adv).queryByText('CPUs for jobs')).toBeNull();
    expect(within(adv).queryByText('Memory for jobs')).toBeNull();
  });
});

describe('Setup machine page Components (D825)', () => {
  const windows = (usable: boolean) =>
    machine({
      os: 'windows',
      facts: spec,
      agent_version: '0.1.108',
      backends: [
        { name: 'wsl2', present: true, usable: true, allowed: true, version: '2.3.26' },
        usable
          ? {
              name: 'docker',
              present: true,
              usable: true,
              allowed: true,
              version: '27.1',
            }
          : {
              name: 'docker',
              present: false,
              usable: false,
              allowed: false,
              reason: 'Docker is not installed.',
            },
      ],
    });

  /** The jobs model of the machine: `linux_containers` is the rule that says Linux containers (so Docker) are wanted (CRSP839, D827). */
  const rules = (api: MockApi, linuxContainers: boolean) =>
    api.on('GET', '/api/v1/machines/:id/jobs-model', {
      machine_id: 'm1',
      systems: [],
      linux_containers: linuxContainers,
    });

  it('lists what the agent reports, and every row that is not ready has its own Set up that opens Get ready (CRSP839)', async () => {
    renderApp(rules(base(windows(false)), true), '/pool/machines/m1?tab=components');
    expect(await screen.findByText('Components of build-1')).toBeTruthy();
    expect(screen.getByText('WSL 2')).toBeTruthy();
    expect(screen.getByText('2.3.26')).toBeTruthy();
    expect(screen.getByText('Docker engine')).toBeTruthy();
    expect(screen.getByText('crsp agent')).toBeTruthy();
    expect(screen.getByText('0.1.108')).toBeTruthy();
    expect(
      await screen.findByText(
        'build-1 needs 1 component that is not ready. Each row has its own button.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: "Set up what's missing" })).toBeNull();
    const set = screen.getByRole('button', { name: 'Set up' });
    const href = set.getAttribute('href') ?? '';
    expect(href).toContain('/pool/machines/m1/ready?');
    expect(decodeURIComponent(href)).toContain('return=/pool/machines/m1?tab=components');
  });

  it('says everything is ready, with no button, when every needed component runs', async () => {
    renderApp(rules(base(windows(true)), true), '/pool/machines/m1?tab=components');
    expect(
      await screen.findByText('build-1 has everything its runners and settings need.'),
    ).toBeTruthy();
    expect(screen.getByText('Running')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set up' })).toBeNull();
  });

  it('shows a component no runner rule needs as Not needed, calm, with a plain Set up, and not as an issue (CRSP839, D826)', async () => {
    const api = rules(base(windows(false)), false);
    renderApp(api, '/pool/machines/m1?tab=components');
    expect(await screen.findByText('Not needed')).toBeTruthy();
    expect(
      screen.getByText(
        /Nothing on this machine uses Docker engine\. It becomes a problem only when/,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Set up' })).toBeTruthy();
    expect(
      screen.getByText('build-1 has everything its runners and settings need.'),
    ).toBeTruthy();
    expect(screen.queryByText('Missing')).toBeNull();
  });

  it('a stopped Docker that is needed says Stopped and has Start Docker on its own row, which runs the Doctor fix (CRSP839, D827)', async () => {
    const stopped = machine({
      os: 'linux',
      facts: spec,
      backends: [
        {
          name: 'docker',
          present: true,
          usable: false,
          allowed: true,
          reason: 'Docker is not running.',
        },
      ],
    });
    const engine = {
      ...finding,
      check: 'machine.engine',
      title: 'Docker is not running on build-1',
      finding_id: 'machine.engine:m1',
      action: { id: 'start_engine', label: 'Start Docker' },
    };
    const api = rules(base(stopped, [engine]), true).on('POST', '/api/v1/doctor/fixes', {
      id: 'f1',
      state: 'done',
      message: 'Docker started.',
    });
    renderApp(api, '/pool/machines/m1?tab=components');
    expect(await screen.findByText('Stopped')).toBeTruthy();
    // Until the Doctor's finding is read, the row's button opens Get ready; once it is read, it is a press.
    await waitFor(
      () =>
        expect(
          screen.getByRole('button', { name: 'Start Docker' }).getAttribute('href'),
        ).toBeNull(),
      { timeout: 10_000 },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start Docker' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/fixes')).toBe(1), {
      timeout: 10_000,
    });
    expect(api.calls.find((c) => c.path === '/api/v1/doctor/fixes')?.body).toMatchObject({
      finding_id: 'machine.engine:m1',
      action_id: 'start_engine',
    });
  });

  it('Docker waits for WSL 2 on Windows and says so beside its Set up (CRSP839)', async () => {
    const noWsl = machine({
      os: 'windows',
      facts: spec,
      backends: [
        { name: 'wsl2', present: false, usable: false, allowed: true, reason: 'Off.' },
        { name: 'docker', present: false, usable: false, allowed: true },
      ],
    });
    renderApp(rules(base(noWsl), true), '/pool/machines/m1?tab=components');
    expect(
      await screen.findByText('Docker needs WSL 2 first. Set up WSL 2.'),
    ).toBeTruthy();
    const sets = screen.getAllByRole('button', { name: 'Set up' });
    expect(sets).toHaveLength(2);
    expect(sets.filter((b) => b.hasAttribute('disabled'))).toHaveLength(1);
  });

  it('puts a missing component on Issues as a row that opens Components, and the Issues tab counts it', async () => {
    renderApp(
      rules(base(windows(false), [finding]), true),
      '/pool/machines/m1?tab=issues',
    );
    expect(await screen.findByText('Docker engine is missing')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open Components' }).getAttribute('href'),
    ).toBe('/pool/machines/m1?tab=components');
    await waitFor(() =>
      expect(tabs().map((t) => t.textContent?.replace(/^✕ /, ''))).toContain('Issues 2'),
    );
  });

  it('Run checks again on Issues re-probes the machine, then runs the checks scoped to it, with only a missing component (CRSP828)', async () => {
    const api = rules(base(windows(false)), true)
      .on('POST', '/api/v1/machines/:id/redetect', { status: 202 })
      .on('POST', '/api/v1/doctor/runs', { id: 'r1', state: 'running' });
    renderApp(api, '/pool/machines/m1?tab=issues');
    fireEvent.click(await screen.findByRole('button', { name: 'Run checks again' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/runs')).toBe(1));
    expect(api.count('POST', '/api/v1/machines/m1/redetect')).toBe(1);
    const posts = api.calls.filter((c) => c.method === 'POST').map((c) => c.path);
    expect(posts.indexOf('/api/v1/machines/m1/redetect')).toBeLessThan(
      posts.indexOf('/api/v1/doctor/runs'),
    );
    const run = api.calls.find((c) => c.path === '/api/v1/doctor/runs');
    expect(run?.body).toEqual({ scope: { machines: ['m1'] } });
  });

  it('says why Run checks again failed, on the page (CRSP828)', async () => {
    const api = rules(base(windows(false)), true).on(
      'POST',
      '/api/v1/machines/:id/redetect',
      {
        status: 500,
        body: { error: { code: 'internal', message: 'agent unreachable' } },
      },
    );
    renderApp(api, '/pool/machines/m1?tab=issues');
    fireEvent.click(await screen.findByRole('button', { name: 'Run checks again' }));
    expect(await screen.findByText(/Could not check again\./)).toBeTruthy();
  });

  it('lists one fault once: the engine finding and the missing Docker row are one row (CRSP828)', async () => {
    const engine = {
      ...finding,
      check: 'machine.engine',
      title: 'Docker is missing on build-1',
      finding_id: 'machine.engine:m1',
    };
    renderApp(
      rules(base(windows(false), [engine, engine]), true),
      '/pool/machines/m1?tab=issues',
    );
    await waitFor(() =>
      expect(tabs().map((t) => t.textContent?.replace(/^✕ /, ''))).toContain('Issues 1'),
    );
    // The count is 1 before the findings arrive (the missing Docker row) and after (the finding): wait until the row is gone.
    await waitFor(() =>
      expect(screen.queryByText('Docker engine is missing')).toBeNull(),
    );
  });

  it('says Does not answer, not Missing, for a program that is there but silent (CRSP829)', async () => {
    const silent = machine({
      os: 'windows',
      facts: spec,
      backends: [
        {
          name: 'wsl2',
          present: true,
          usable: false,
          allowed: true,
          reason: 'WSL 2 did not answer in 10 s: restart WSL',
        },
      ],
    });
    renderApp(rules(base(silent), true), '/pool/machines/m1?tab=components');
    expect(await screen.findByText('Does not answer')).toBeTruthy();
    expect(screen.queryByText('Missing')).toBeNull();
    expect(screen.getByText(/WSL 2 did not answer in 10 s: restart WSL/)).toBeTruthy();
  });

  it('shows a real version or none for KVM, never the words not installed (CRSP828)', async () => {
    const linux = (version?: string) =>
      machine({
        os: 'linux',
        facts: spec,
        backends: [
          { name: 'docker', present: true, usable: true, allowed: true, version: '27.1' },
          {
            name: 'kvm',
            present: true,
            usable: true,
            allowed: true,
            ...(version ? { version } : {}),
          },
        ],
      });
    renderApp(base(linux()), '/pool/machines/m1?tab=components');
    expect(await screen.findByText('KVM')).toBeTruthy();
    expect(screen.getByText('Running')).toBeTruthy();
    expect(screen.getByText('Installed')).toBeTruthy();
    expect(screen.queryByText('not installed')).toBeNull();
    expect(screen.getByText('not reported')).toBeTruthy();
  });

  it('shows no Issues row and no count for components when none is missing', async () => {
    renderApp(base(windows(true)), '/pool/machines/m1?tab=issues');
    expect(await screen.findByText('No issue on build-1 or its runners.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open Components' })).toBeNull();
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

// CRSP848: Git and the runner app have their own rows, with the version and, when a newer one is out, a plain Update.
describe('Setup machine page Components, updates (CRSP848)', () => {
  const versions = (components: unknown[]) => ({
    machine_id: 'm1',
    reported: true,
    received_at: '2026-12-30T10:00:00Z',
    stale: false,
    volumes: [],
    versions: { agent: '0.1.121', components },
  });
  const git = (over: Record<string, unknown> = {}) => ({
    name: 'git',
    installed_version: '2.43.0',
    latest_version: '2.52.0',
    update_available: true,
    ...over,
  });
  const runnerApp = (over: Record<string, unknown> = {}) => ({
    name: 'runner_app',
    installed_version: '2.329.0',
    latest_version: '2.330.0',
    update_available: true,
    ...over,
  });
  const open = (health: unknown, user?: Parameters<typeof signedIn>[0]) => {
    const m = machine({ facts: spec });
    const api = (user ? signedIn(user) : signedIn())
      .on('GET', '/api/v1/machines/:id', m)
      .on('GET', '/api/v1/machines', { items: [m] })
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/audit', { items: [] })
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('GET', '/api/v1/machines/:id/jobs-model', {
        machine_id: 'm1',
        systems: [],
        linux_containers: true,
      })
      .on('GET', '/api/v1/machines/:id/health', health as Record<string, unknown>);
    renderApp(api, '/pool/machines/m1?tab=components');
    return api;
  };

  it('shows the Git and runner app rows up to date, with their version and no button', async () => {
    open(
      versions([
        git({ installed_version: '2.52.0', update_available: false }),
        runnerApp({ installed_version: '2.330.0', update_available: false }),
      ]),
    );
    expect(await screen.findByText('Runner app')).toBeTruthy();
    expect(screen.getByText('Git')).toBeTruthy();
    expect(screen.getByText('2.52.0')).toBeTruthy();
    expect(screen.getByText('2.330.0')).toBeTruthy();
    expect(screen.getAllByText('Up to date')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
    expect(screen.queryByText('Update available')).toBeNull();
  });

  it('shows no row for a program the agent did not find', async () => {
    open(versions([]));
    expect(await screen.findByText('Components of build-1')).toBeTruthy();
    expect(screen.queryByText('Git')).toBeNull();
    expect(screen.queryByText('Runner app')).toBeNull();
  });

  it('offers Update on Git when a newer version is out, as a press that calls the Git update (CRSP937)', async () => {
    const api = open(versions([git()]));
    api.on('POST', '/api/v1/machines/:id/git/update', { ok: true, version: '2.52.0' });
    expect(await screen.findByText('Update available')).toBeTruthy();
    expect(screen.getByText(/Version 2\.52\.0 is out\./)).toBeTruthy();
    const update = screen.getByRole('button', { name: 'Update' });
    expect(update.getAttribute('href')).toBeNull();
    // An update never makes the machine "not ready": the line above the table stays calm.
    expect(
      screen.getByText('build-1 has everything its runners and settings need.'),
    ).toBeTruthy();
    fireEvent.click(update);
    expect(await screen.findByText('Git is now 2.52.0.')).toBeTruthy();
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
  });

  it('shows the real reason when the Git update fails, under the table (CRSP937)', async () => {
    const api = open(versions([git()]));
    api.on('POST', '/api/v1/machines/:id/git/update', {
      ok: false,
      reason:
        'apt-get could not update Git: E: Could not get lock /var/lib/dpkg/lock-frontend',
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
    expect(
      await screen.findByText(
        'Git was not updated. apt-get could not update Git: E: Could not get lock /var/lib/dpkg/lock-frontend',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Update' })).toBeTruthy();
  });

  it('says why when the Git update call itself is refused (CRSP937)', async () => {
    const api = open(versions([git()]));
    api.on(
      'POST',
      '/api/v1/machines/:id/git/update',
      apiError(404, 'not_found', 'machine not found'),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
    expect(await screen.findByText(/^Git was not updated\. .+/)).toBeTruthy();
  });

  it('hides Update and says Git comes from the distribution when nothing newer can be installed (CRSP937)', async () => {
    open(
      versions([
        git({
          installed_version: '2.47.3',
          latest_version: '2.47.3',
          update_available: false,
          from_distribution: true,
        }),
      ]),
    );
    expect(await screen.findByText('Up to date')).toBeTruthy();
    expect(
      screen.getByText(
        /Git comes from this machine's distribution: 2\.47\.3 is the newest it offers\./,
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
    expect(screen.queryByText(/Version 2\.52\.0 is out/)).toBeNull();
  });

  it('updates the runner app: the button is busy and off while it runs, then the row is read again', async () => {
    let release: (v: unknown) => void = () => undefined;
    const held = new Promise((r) => (release = r));
    const api = open(versions([runnerApp()]));
    api.on('POST', '/api/v1/machines/:id/runner-app/update', () => held);
    fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
    const busy = await screen.findByRole('button', { name: 'Updating' });
    expect(
      busy.hasAttribute('disabled') || busy.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    const before = api.count('GET', '/api/v1/machines/m1/health');
    release({
      results: [{ runner: 'r1', status: 'updated', from: '2.329.0', to: '2.330.0' }],
    });
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/machines/m1/health')).toBeGreaterThan(before),
    );
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
    expect(screen.queryByText(/was not updated/)).toBeNull();
  });

  it('says why when the runner app update failed', async () => {
    const api = open(versions([runnerApp()]));
    api.on('POST', '/api/v1/machines/:id/runner-app/update', {
      results: [{ runner: 'r1', status: 'failed', reason: 'The agent is offline.' }],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
    expect(
      await screen.findByText('Runner app of r1 was not updated. The agent is offline.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Update' })).toBeTruthy();
  });

  it('says why when the update call is refused', async () => {
    const api = open(versions([runnerApp()]));
    api.on(
      'POST',
      '/api/v1/machines/:id/runner-app/update',
      apiError(409, 'conflict', 'the agent of this machine cannot update runners yet'),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
    expect(
      await screen.findByText(/was not updated\. .*cannot update runners yet/),
    ).toBeTruthy();
  });

  it('says a runner waits for its job when the update could not start yet', async () => {
    const api = open(versions([runnerApp()]));
    api.on('POST', '/api/v1/machines/:id/runner-app/update', {
      results: [{ runner: 'r1', status: 'waiting for the job to end' }],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Update' }));
    expect(await screen.findByText(/r1 waits for a job to end/)).toBeTruthy();
  });

  it('keeps Update off for a viewer, with the reason', async () => {
    const api = open(versions([git(), runnerApp()]), viewer);
    expect(await screen.findAllByText('Update available')).toHaveLength(2);
    for (const b of screen.getAllByRole('button', { name: 'Update' }))
      expect(
        b.hasAttribute('disabled') || b.getAttribute('aria-disabled') === 'true',
      ).toBe(true);
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
});
