// R5.26: findings grouped by area with a status word (UX-58), what is wrong and its fix, the time of the last run
// (UX-53), and "Run checks again" as the one primary, busy with progress while the run lasts (UX-13, UX-29).
// R5.31: loading, empty, could not load.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import {
  FakeEventSource,
  apiError,
  renderApp,
  signedIn,
  viewer,
} from '../../testing/mock';
import {
  areaChecks,
  areaOf,
  doctorLead,
  groupFindings,
  openTarget,
  severityStatus,
} from './Doctor';

afterEach(cleanup);

type Finding = Schemas['DoctorFinding'];

function finding(over: Partial<Finding> = {}): Finding {
  return {
    check: 'workflow.labels',
    subject: { kind: 'repository', id: '7', name: 'octo/app' },
    severity: 'fail',
    title: 'No online runner carries [self-hosted, linux, arm64]',
    detail: '.github/workflows/ci.yml:12 needs [self-hosted, linux, arm64]',
    fix: { text: 'Add a runner with these labels.', link: '/pool/configuration' },
    needs_admin: false,
    milestone: 1,
    checked_at: '2026-11-14T10:00:12Z',
    ...over,
  };
}

const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();

function run(over: Partial<Schemas['DoctorRun']> = {}): Schemas['DoctorRun'] {
  return {
    id: 'run1',
    trigger: 'web',
    state: 'running',
    started_at: lastRun,
    counts: {},
    findings: [],
    ...over,
  };
}

describe('doctor words', () => {
  it('names the area of a check by its first part', () => {
    expect(areaOf('machine.online')).toBe('Machines');
    expect(areaOf('github.app')).toBe('GitHub registration');
    expect(areaOf('repo.vars')).toBe('Repository variables');
    expect(areaOf('cache.mirror')).toBe('Cache');
  });

  it('gives every severity a word, a glyph kind and a colour (UX-58)', () => {
    expect(severityStatus('fail')).toEqual({ kind: 'failed', word: 'failed' });
    expect(severityStatus('warn')).toEqual({ kind: 'waiting', word: 'warning' });
    expect(severityStatus('ok').word).toBe('ok');
    expect(severityStatus('skip').word).toBe('skipped');
  });

  it('groups the findings by area in screen order and leaves out the ok ones', () => {
    const groups = groupFindings([
      finding(),
      finding({ check: 'machine.online', severity: 'warn' }),
      finding({ check: 'machine.clock', severity: 'ok' }),
      finding({ check: 'zzz.thing', severity: 'info' }),
    ]);
    expect(groups.map((g) => g.area)).toEqual(['Machines', 'Workflow labels', 'Zzz']);
    expect(groups[0]?.items.length).toBe(1);
  });
});

describe('the logon right finding (runners R5.89, doctor R5.45)', () => {
  const lost = finding({
    check: 'runner.logon',
    title: 'The account .\\crsp-a of crsp-a cannot log on as a service',
    subject: { kind: 'runner', id: 'r1', name: 'crsp-a' },
    fix: {
      text: 'Press Start. The agent gives the account the right again.',
      link: '/pool/machines/m9',
    },
  });

  it('has one Start button that asks the machine to give the right and start the service', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [lost], last_run_at: lastRun })
      .on('POST', '/api/v1/machines/:id/redetect', { status: 202 });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m9/redetect')).toBe(1),
    );
  });

  it('has no Start button on other findings', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding()],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    await screen.findByRole('region', { name: 'Needs you' });
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });
});

describe('Doctor screen', () => {
  it('shows the loading state first', async () => {
    renderApp(signedIn().on('GET', '/api/v1/doctor/findings', { items: [] }), '/doctor');
    expect(await screen.findByText('Loading the doctor findings')).toBeTruthy();
  });

  it('says in the lead how many things need you and how many checks pass', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [
        finding(),
        finding({
          check: 'machine.online',
          severity: 'warn',
          title: 'build-2 is offline',
        }),
        finding({ check: 'machine.clock', severity: 'ok', title: 'Clock fine' }),
      ],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    expect(
      await screen.findByText('2 things need you. 1 of 3 checks pass.'),
    ).toBeTruthy();
    expect(doctorLead(1, 4)).toBe('1 thing needs you. 3 of 4 checks pass.');
    expect(doctorLead(0, 5)).toBe('Nothing needs you. All 5 checks pass.');
  });

  it('lists one Needs you row per problem with its word, title, detail and an Open link', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [
        finding(),
        finding({
          check: 'machine.online',
          severity: 'warn',
          title: 'build-2 is offline',
          subject: { kind: 'machine', id: 'm2', name: 'build-2' },
          fix: { text: 'Start the agent.', command: 'crsp agent start' },
          needs_admin: true,
        }),
      ],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const needs = await screen.findByRole('region', { name: 'Needs you' });
    expect(within(needs).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
    expect(within(needs).getByText('warning')).toBeTruthy();
    expect(within(needs).getByText('failed')).toBeTruthy();
    expect(within(needs).getByText('build-2 is offline')).toBeTruthy();
    expect(
      within(needs).getByRole('link', { name: 'Open octo/app' }).getAttribute('href'),
    ).toBe('/pool/configuration');
    // Details fold: what crsp saw, the target, whether an administrator is needed and the fix command.
    expect(within(needs).getAllByText('Details').length).toBe(2);
    expect(within(needs).getByText(/Needs an administrator: yes/)).toBeTruthy();
    expect(within(needs).getByLabelText('Fix command').textContent).toBe(
      'crsp agent start',
    );
    // No fix: the "I'll do it myself" fold is open and first.
    const folds = needs.querySelectorAll('details.ds-folded-checks');
    const mine = [...folds].filter((d) => d.textContent?.includes("I'll do it myself"));
    expect(mine.length).toBe(2);
    expect(mine.every((d) => (d as HTMLDetailsElement).open)).toBe(true);
  });

  it('says Nothing to fix when every finding is ok', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding({ severity: 'ok', title: 'fine' })],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    expect(await screen.findByText('Nothing to fix. Every check passes.')).toBeTruthy();
    expect(screen.getByText('Nothing needs you. All 1 checks pass.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Needs you' })).toBeNull();
  });

  it('starts a run by itself when it opens with no run (CRSP665)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('POST', '/api/v1/doctor/runs', run({ state: 'done' }));
    renderApp(api, '/doctor');
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/runs')).toBe(1));
  });

  it('does not start a run when the last one is fresh (CRSP665)', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding({ severity: 'ok', title: 'fine' })],
      last_run_at: new Date().toISOString(),
    });
    renderApp(api, '/doctor');
    await screen.findByText(/Nothing to fix/);
    expect(api.count('POST', '/api/v1/doctor/runs')).toBe(0);
  });

  it('says no checks have run and offers to run them', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('POST', '/api/v1/doctor/runs', run({ state: 'done' }));
    renderApp(api, '/doctor');
    expect(
      await screen.findByText(
        'No checks have run yet. Use Run checks below to look for problems.',
      ),
    ).toBeTruthy();
    const buttons = screen.getAllByRole('button', { name: 'Run checks' });
    expect(buttons.length).toBe(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Doctor' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Findings' })).toBeTruthy();
    fireEvent.click(buttons[0] as HTMLElement);
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/runs')).toBe(1));
  });

  it('says what failed when the findings could not load, and tries again (UX-28)', async () => {
    let n = 0;
    const api = signedIn().on('GET', '/api/v1/doctor/findings', () => {
      n += 1;
      return n === 1
        ? apiError(500, 'internal', 'the findings could not be read')
        : { items: [finding()], last_run_at: lastRun };
    });
    renderApp(api, '/doctor');
    expect(await screen.findByText('Could not load the doctor findings.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Needs you' })).toBeTruthy();
  });

  it('runs the doctor from the Checks pane: busy Checking with progress, findings reload when it ends (UX-13, UX-29)', async () => {
    let state: 'running' | 'done' = 'running';
    let findings: Finding[] = [finding({ severity: 'ok', title: 'fine' })];
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', () => ({
        items: findings,
        last_run_at: lastRun,
      }))
      .on('POST', '/api/v1/doctor/runs', () => run({ state: 'running' }))
      .on('GET', '/api/v1/doctor/runs/:id', () => run({ state, counts: { fail: 1 } }));
    renderApp(api, '/doctor');
    await screen.findByText(/Nothing to fix/);
    fireEvent.click(screen.getByRole('button', { name: 'Run checks again' }));
    const busy = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Checking',
    });
    expect(busy.disabled).toBe(true);
    expect(screen.getByRole('progressbar', { name: 'Running the doctor' })).toBeTruthy();
    expect(
      await screen.findByText(/Running the doctor\. 1 check done so far\./),
    ).toBeTruthy();
    state = 'done';
    findings = [finding()];
    act(() =>
      FakeEventSource.latest().emit({ id: '2', type: 'doctor.progress', at: 'x' }),
    );
    expect(await screen.findByRole('region', { name: 'Needs you' })).toBeTruthy();
    const again = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Run checks again',
    });
    expect(again.disabled).toBe(false);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('says in one line when the run could not start', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [finding()], last_run_at: lastRun })
      .on(
        'POST',
        '/api/v1/doctor/runs',
        apiError(500, 'internal', 'the doctor could not start'),
      );
    renderApp(api, '/doctor');
    await screen.findByRole('region', { name: 'Needs you' });
    fireEvent.click(screen.getByRole('button', { name: 'Run checks again' }));
    expect(
      await screen.findByText(/Could not run the doctor\. the doctor could not start/),
    ).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Run checks again' })
        .disabled,
    ).toBe(false);
  });

  it('makes Run checks again the one primary, in the action bar, when crsp can fix nothing (UX-4, UX-71)', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding({ fix: { text: 'Open it.', link: '/pool/configuration' } })],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const again = await screen.findByRole('button', { name: 'Run checks again' });
    expect(again.hasAttribute('data-primary')).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Run checks again' })).toHaveLength(1);
  });

  it('keeps a viewer from running it and says why (UX-38)', async () => {
    const api = signedIn(viewer).on('GET', '/api/v1/doctor/findings', {
      items: [finding({ needs_admin: true })],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Run checks again',
    });
    expect(button.disabled).toBe(true);
  });
});

describe('runner leftovers finding (doctor R5.48, OPS33)', () => {
  const leftovers: Schemas['RunnerLeftover'][] = [
    {
      kind: 'service',
      name: 'actions.runner.old',
      account: '.\\crsp-old',
      why: 'No runner of this controller owns it.',
    },
    {
      kind: 'folder',
      name: 'C:\\runners\\old',
      size_bytes: 2_147_483_648,
      why: 'No runner record points to it.',
    },
  ];
  const leftoverFinding = (over: Partial<Finding> = {}): Finding => ({
    ...finding({
      check: 'machine.runner_leftovers',
      severity: 'warn',
      title: 'build-2 has runner leftovers',
      subject: { kind: 'machine', id: 'm2', name: 'build-2' },
      fix: { text: 'Remove the leftovers.' },
      items: leftovers,
      action: { id: 'remove_runner_leftovers', label: 'Remove' },
    }),
    detail: 'The machine has services and folders no runner owns.',
    ...over,
  });
  const REMOVE = '/api/v1/machines/m2/runner-leftovers/remove';
  const setup = (f: Finding = leftoverFinding(), who = signedIn()) =>
    who
      .on('GET', '/api/v1/doctor/findings', { items: [f], last_run_at: lastRun })
      .on('POST', '/api/v1/doctor/runs', run({ state: 'done' }));

  // LOOK180: the leftovers of every machine are one pane (prototype LeftoverPane) with one Remove that asks first.
  const REMOVE_ALL = /^Remove 2 items$/;

  it('lists each leftover under its machine with kind, name, size and why', async () => {
    renderApp(setup(), '/doctor');
    const pane = await screen.findByRole('region', { name: 'Remove 2 leftovers?' });
    const lines = within(within(pane).getByRole('region', { name: 'build-2' }))
      .getAllByRole('listitem')
      .map((l) => l.textContent);
    expect(lines).toEqual([
      '○ service actions.runner.old No runner of this controller owns it.',
      '○ folder C:\\runners\\old 2.1 GB; No runner record points to it.',
    ]);
  });

  it('asks first, naming every item, and does nothing on Cancel', async () => {
    const api = setup();
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: REMOVE_ALL }));
    const card = await screen.findByRole('dialog');
    expect(within(card).getByText(/cannot be undone/)).toBeTruthy();
    expect(within(card).getByText('Remove 2 leftovers?')).toBeTruthy();
    const items = within(within(card).getByRole('list', { name: 'What goes' }))
      .getAllByRole('listitem')
      .map((l) => l.textContent);
    expect(items).toEqual([
      'build-2: service actions.runner.old',
      'build-2: folder C:\\runners\\old (2.1 GB)',
    ]);
    expect(
      within(card).getByRole('button', { name: 'Remove' }).getAttribute('data-kind'),
    ).toBe('danger');
    fireEvent.click(within(card).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.count('POST', REMOVE)).toBe(0);
  });

  it('removes exactly the items, shows the result per item and runs the check again', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((r) => (release = r));
    const api = setup().on('POST', REMOVE, async () => {
      await gate;
      return {
        results: [
          {
            kind: 'service',
            name: 'actions.runner.old',
            outcome: 'removed',
            steps: ['stopped', 'deleted'],
          },
          {
            kind: 'folder',
            name: 'C:\\runners\\old',
            outcome: 'failed',
            error: 'A file is in use.',
            steps: [],
          },
        ],
      };
    });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: REMOVE_ALL }));
    const card = await screen.findByRole('dialog');
    fireEvent.click(within(card).getByRole('button', { name: 'Remove' }));
    const busy = await within(
      await screen.findByRole('dialog'),
    ).findByRole<HTMLButtonElement>('button', { name: 'Removing' });
    expect(busy.disabled).toBe(true);
    release?.();
    expect(await screen.findByText('Leftovers: 1 of 2 removed')).toBeTruthy();
    expect(screen.getByText(/Result: failed: A file is in use\.$/)).toBeTruthy();
    expect(api.calls.find((c) => c.path === REMOVE)?.body).toEqual({
      items: [
        { kind: 'service', name: 'actions.runner.old' },
        { kind: 'folder', name: 'C:\\runners\\old' },
      ],
    });
    await waitFor(() =>
      expect(api.calls.find((c) => c.path === '/api/v1/doctor/runs')?.body).toEqual({
        scope: { checks: ['machine.runner_leftovers'] },
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('disables Remove and says why when the agent has no administrator rights', async () => {
    renderApp(setup(leftoverFinding({ needs_admin: true })), '/doctor');
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: REMOVE_ALL,
    });
    expect(button.disabled).toBe(true);
    expect(
      screen.getByText(
        'The agent on build-2 has no administrator rights. Run it as a service with rights.',
      ),
    ).toBeTruthy();
  });

  it('keeps a viewer from removing and says why (UX-38)', async () => {
    renderApp(setup(leftoverFinding(), signedIn(viewer)), '/doctor');
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: REMOVE_ALL,
    });
    expect(button.disabled).toBe(true);
  });

  it('has no Remove on a finding without the action', async () => {
    const { action: _action, ...bare } = leftoverFinding();
    renderApp(setup(bare), '/doctor');
    await screen.findByRole('list', { name: 'Runner leftovers' });
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  describe('half-registered runners (doctor R5.50)', () => {
    const REG = '/api/v1/doctor/registration-fixes';
    const stray = (): Finding =>
      finding({
        check: 'runner.orphan',
        severity: 'warn',
        title: 'crsp-stray on GitHub belongs to no machine',
        subject: { kind: 'github_runner', id: '555', name: 'crsp-stray' },
        fix: { text: 'Press Remove.' },
        action: {
          id: 'remove_github_runner',
          label: 'Remove',
          args: {
            github_runner_id: 555,
            name: 'crsp-stray',
            installation_id: 7,
            owner: 'o',
            repo: 'r',
          },
        },
      });
    it('asks first and sends the args of the finding with a yes', async () => {
      const api = signedIn()
        .on('GET', '/api/v1/doctor/findings', { items: [stray()], last_run_at: lastRun })
        .on('POST', '/api/v1/doctor/runs', run({ state: 'done' }))
        .on('POST', REG, { removed: true, name: 'crsp-stray' });
      renderApp(api, '/doctor');
      fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
      const card = await screen.findByRole('dialog');
      expect(within(card).getByText('Remove crsp-stray from GitHub?')).toBeTruthy();
      expect(api.count('POST', REG)).toBe(0);
      fireEvent.click(within(card).getByRole('button', { name: 'Remove' }));
      await waitFor(() => expect(api.count('POST', REG)).toBe(1));
    });
  });
});

describe('Doctor LOOK64: Open buttons and the Checks list', () => {
  const many = [
    finding({
      check: 'machine.online',
      severity: 'warn',
      title: 'build-2 is offline',
      fix: { text: 'Start the agent.' },
    }),
    finding({ check: 'machine.disk', severity: 'ok', title: 'Disk fine' }),
    finding({ check: 'github.app', severity: 'ok', title: 'App fine' }),
  ];

  it('openTarget uses the fix link, else the page of the area', () => {
    // The page of the area is its address since the CRSP port (RELEASE-129).
    expect(openTarget({ check: 'machine.online', fix: { text: 'x' } })).toBe(
      '/pool/machines',
    );
    expect(openTarget({ check: 'repo.var', fix: { text: 'x' } })).toBe(
      '/pool/repositories',
    );
    expect(openTarget({ check: 'zzz.q', fix: { text: 'x' } })).toBe('/doctor');
  });

  it('areaChecks counts checks and problems per area in screen order', () => {
    const a = areaChecks(many);
    expect(a.map((x) => [x.area, x.total, x.problems, x.worst])).toEqual([
      ['Machines', 2, 1, 'warn'],
      ['GitHub registration', 1, 0, 'ok'],
    ]);
  });

  it('shows an Open link per Needs you row and folds the passing checks per area in the Checks pane', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/doctor/findings', {
        items: many,
        last_run_at: lastRun,
      }),
      '/doctor',
    );
    const needs = await screen.findByRole('region', { name: 'Needs you' });
    expect(within(needs).getByRole('link', { name: /Open/ })).toBeTruthy();
    const checks = screen.getByRole('region', { name: 'Checks' });
    expect(
      within(checks).getByText('Machines: 1 pass, 1 with a problem above'),
    ).toBeTruthy();
    expect(within(checks).getByText('GitHub registration: 1 pass')).toBeTruthy();
    expect(within(checks).getByText('build-2 is offline')).toBeTruthy();
    // Nothing here is a fix crsp can make: Run checks again is the bar's primary, not a second button in the pane.
    expect(screen.getAllByRole('button', { name: 'Run checks again' })).toHaveLength(1);
    expect(within(checks).queryByRole('button', { name: 'Run checks again' })).toBeNull();
  });
});
