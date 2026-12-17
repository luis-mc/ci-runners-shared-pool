// CRSP745 (port of the prototype's LOOK214 Doctor): the title line carries the counts and the live mark; the To fix
// pane has one row a problem with its fix on the row; the passing checks fold per area; Run checks again is busy while
// a run lasts (UX-13); More keeps the last check and, for an admin, the webhook. R5.31: loading and could not load.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { formatTime } from '@crsp/ui';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import {
  FakeEventSource,
  apiError,
  renderApp,
  signedIn,
  viewer,
} from '../../testing/mock';
import { areaOf, openTarget, severityStatus } from './Doctor';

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
const clock = formatTime(Date.parse(lastRun));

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

const offlineMachine = (): Finding =>
  finding({
    check: 'machine.online',
    severity: 'warn',
    title: 'build-2 is offline since 10:02',
    subject: { kind: 'machine', id: 'm2', name: 'build-2' },
    fix: { text: 'Start the agent.', command: 'crsp agent start' },
    needs_admin: true,
  });
const okClock = (): Finding =>
  finding({
    check: 'machine.clock',
    severity: 'ok',
    title: 'Clock fine',
    subject: { kind: 'machine', id: 'm2', name: 'build-2' },
  });

describe('doctor words', () => {
  it('names the area of a check by its first part', () => {
    expect(areaOf('machine.online')).toBe('Machines');
    expect(areaOf('github.app')).toBe('GitHub and webhook');
    expect(areaOf('repo.vars')).toBe('Repositories');
    expect(areaOf('workflow.labels')).toBe('Repositories');
    expect(areaOf('runner.registered')).toBe('Runners');
    expect(areaOf('backend.mirror')).toBe('Pool');
    expect(areaOf('cache.mirror')).toBe('Images and caches');
  });

  it('gives every severity a word, a glyph kind and a colour (UX-58)', () => {
    expect(severityStatus('fail')).toEqual({ kind: 'failed', word: 'failed' });
    expect(severityStatus('warn')).toEqual({ kind: 'waiting', word: 'warning' });
    expect(severityStatus('ok').word).toBe('ok');
    expect(severityStatus('skip').word).toBe('skipped');
  });

  it('openTarget uses the fix link, else the page of the area', () => {
    expect(openTarget({ check: 'machine.online', fix: { text: 'x' } })).toBe(
      '/pool/machines',
    );
    expect(openTarget({ check: 'repo.var', fix: { text: 'x' } })).toBe(
      '/pool/repositories',
    );
    expect(openTarget({ check: 'zzz.q', fix: { text: 'x' } })).toBe('/doctor');
    expect(
      openTarget({ check: 'zzz.q', fix: { text: 'x', link: '/pool/machines/m9' } }),
    ).toBe('/pool/machines/m9');
  });
});

describe('Doctor header', () => {
  it('shows the loading state first', async () => {
    renderApp(signedIn().on('GET', '/api/v1/doctor/findings', { items: [] }), '/doctor');
    expect(await screen.findByText('Loading the doctor findings')).toBeTruthy();
  });

  it('carries the counts on the title line and the live mark with the full sentence', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding(), offlineMachine(), okClock()],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const mark = await screen.findByRole('button', {
      name: `live ${clock}. 1 to fix, 1 warning, 1 pass · ${clock}`,
    });
    const line = screen.getByRole('heading', { level: 1, name: 'Doctor' })
      .parentElement as HTMLElement;
    // LOOK258 (owner, 09 Dec 19:15; replaces "the live mark is on the title line"): the live mark sits in the top bar,
    // in the header's live slot before the version, and not under the title.
    const header = document.querySelector('header.ds-header') as HTMLElement;
    expect(header.querySelector('.ds-header__live')?.contains(mark)).toBe(true);
    expect(line.contains(mark)).toBe(false);
    // LOOK410 (D756): to fix counts the red issues; the warning is counted on its own.
    expect(line.textContent).toMatch(/1\s*to fix/);
    expect(line.textContent).toMatch(/1\s*warning/);
    expect(line.textContent).toMatch(/1\s*pass/);
  });

  it('says Nothing to fix in the live mark when every finding passes', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding({ severity: 'ok', title: 'fine' })],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    expect(
      await screen.findByRole('button', {
        name: `live ${clock}. Nothing to fix, 1 pass · ${clock}`,
      }),
    ).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'To fix' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Passing' })).toBeTruthy();
  });

  it('says no check has run yet and offers Run checks', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('POST', '/api/v1/doctor/runs', run({ state: 'done' }));
    renderApp(api, '/doctor');
    const buttons = await screen.findAllByRole('button', { name: 'Run checks' });
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText('No check has run yet.')).toBeNull();
    expect(buttons.length).toBe(1);
    // The one thing to do: the action bar's primary (UX-4).
    expect(buttons[0]?.getAttribute('data-kind')).toBe('primary');
    expect(screen.queryByRole('region', { name: 'Passing' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'To fix' })).toBeNull();
    fireEvent.click(buttons[0] as HTMLElement);
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/doctor/runs')).toBeGreaterThan(0),
    );
  });

  it('starts a run by itself when it opens with no run (CRSP665)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('POST', '/api/v1/doctor/runs', run({ state: 'done' }));
    renderApp(api, '/doctor');
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/runs')).toBe(1));
  });

  it('starts a run by itself when the last one is stale (CRSP665)', async () => {
    const old = new Date(Date.now() - 3 * 3600_000).toISOString();
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', {
        items: [finding({ severity: 'ok', title: 'fine' })],
        last_run_at: old,
      })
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
    await screen.findByRole('region', { name: 'Passing' });
    expect(api.count('POST', '/api/v1/doctor/runs')).toBe(0);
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
    expect(await screen.findByRole('region', { name: 'To fix' })).toBeTruthy();
  });
});

describe('To fix pane', () => {
  const items = () => [okClock(), offlineMachine(), finding()];

  it('has one row per problem, failures first, with the object as a link and the short what', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: items(),
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    // LOOK410 (D756): the pane counts the red issue; the warning row sits below it.
    expect(within(pane).getByText('1')).toBeTruthy();
    const rows = within(pane).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    // The failure (octo/app) comes before the warning (build-2).
    expect(rows[0]?.textContent).toContain('octo/app');
    expect(rows[1]?.textContent).toContain('build-2');
    expect(rows[1]?.textContent).toContain('offline since 10:02');
    expect(rows[1]?.textContent).not.toContain('build-2 is offline');
    expect(
      within(pane).getByRole('link', { name: 'octo/app' }).getAttribute('href'),
    ).toBe('/pool/configuration');
    expect(within(pane).getByRole('link', { name: 'build-2' }).getAttribute('href')).toBe(
      '/pool/machines',
    );
  });

  it('puts the anchor #problem-<id> on the row', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [offlineMachine()],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    await screen.findByRole('region', { name: 'To fix' });
    expect(document.getElementById('problem-machine-online-m2')).toBeTruthy();
  });

  it('opens the row to why, what the fix does, the target, the admin need, the guide and the command', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [offlineMachine()],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(within(pane).queryByText('Why')).toBeNull();
    const row = within(pane)
      .getByText(/offline since 10:02/)
      .closest('tr') as HTMLElement;
    fireEvent.click(row);
    expect(within(pane).getByText('Why')).toBeTruthy();
    expect(within(pane).getByText('Target')).toBeTruthy();
    expect(within(pane).getByText('Needs an admin')).toBeTruthy();
    expect(within(pane).getByText('yes, on that machine')).toBeTruthy();
    expect(within(pane).getByText('Help')).toBeTruthy();
    expect(
      within(pane).getByRole('link', { name: 'Open the guide' }).getAttribute('href'),
    ).toBe('/help/fix-offline');
    expect(within(pane).getByLabelText('Command: build-2').textContent).toBe(
      'crsp agent start',
    );
    expect(within(pane).getByText("I'll do it myself")).toBeTruthy();
  });

  it('shows the Fix does line for a finding crsp can fix', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [
        finding({
          check: 'machine.engine',
          title: 'Docker is not running on GameRoomPC',
          subject: { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
          action: { id: 'start_engine', label: 'Start Docker' },
        }),
      ],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    fireEvent.click(
      within(pane)
        .getByText(/Docker is not running/)
        .closest('tr') as HTMLElement,
    );
    expect(within(pane).getByText('Fix does')).toBeTruthy();
    expect(within(pane).getByText('Start the container engine.')).toBeTruthy();
  });

  it('has no row action on a finding with nothing to press', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: [finding()],
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(within(pane).queryByRole('button', { name: 'Start' })).toBeNull();
    expect(
      within(pane).queryByRole('button', { name: 'I did this, check again' }),
    ).toBeNull();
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
    await screen.findByRole('region', { name: 'To fix' });
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });
});

describe('Passing pane and Run checks again', () => {
  const many = () => [
    finding({
      check: 'machine.online',
      severity: 'warn',
      title: 'build-2 is offline',
      subject: { kind: 'machine', id: 'm2', name: 'build-2' },
      fix: { text: 'Start the agent.' },
    }),
    finding({
      check: 'machine.disk',
      severity: 'ok',
      title: 'Disk fine',
      subject: { kind: 'machine', id: 'm2', name: 'build-2' },
    }),
    finding({
      check: 'machine.clock',
      severity: 'ok',
      title: 'Clock fine',
      subject: { kind: 'machine', id: 'm2', name: 'build-2' },
    }),
    finding({
      check: 'github.app',
      severity: 'ok',
      title: 'App fine',
      subject: { kind: 'controller', id: 'c', name: 'GitHub App' },
    }),
  ];

  it('folds the passing checks per area with their count', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: many(),
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'Passing' });
    expect(within(pane).getByText('3')).toBeTruthy();
    expect(within(pane).getByText('Machines 2 pass')).toBeTruthy();
    expect(within(pane).getByText('GitHub and webhook 1 pass')).toBeTruthy();
    // The problem is above, not in the passing pane.
    expect(within(pane).queryByText('build-2 is offline')).toBeNull();
    fireEvent.click(within(pane).getByText('Machines 2 pass'));
    const table = within(pane).getByRole('table', { name: 'Machines' });
    expect(within(table).getByText('Disk fine')).toBeTruthy();
    expect(within(table).getByText('Clock fine')).toBeTruthy();
  });

  it('runs the doctor: busy Checking, findings reload when it ends (UX-13)', async () => {
    let state: 'running' | 'done' = 'running';
    let findings: Finding[] = [finding({ severity: 'ok', title: 'fine' })];
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', () => ({
        items: findings,
        last_run_at: lastRun,
      }))
      .on('POST', '/api/v1/doctor/runs', () => run({ state: 'running' }))
      .on('GET', '/api/v1/doctor/runs/:id', () => run({ state }));
    renderApp(api, '/doctor');
    await screen.findByRole('region', { name: 'Passing' });
    fireEvent.click(screen.getByRole('button', { name: 'Run checks again' }));
    const busy = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Checking',
    });
    expect(busy.disabled).toBe(true);
    state = 'done';
    findings = [finding()];
    act(() =>
      FakeEventSource.latest().emit({ id: '2', type: 'doctor.progress', at: 'x' }),
    );
    expect(await screen.findByRole('region', { name: 'To fix' })).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: 'Run checks again' })
          .disabled,
      ).toBe(false),
    );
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
    await screen.findByRole('region', { name: 'To fix' });
    fireEvent.click(screen.getByRole('button', { name: 'Run checks again' }));
    expect(
      await screen.findByText(/Could not run the checks\. .*the doctor could not start/),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: 'Run checks again' })
          .disabled,
      ).toBe(false),
    );
  });

  it('says when the run itself failed', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [finding()], last_run_at: lastRun })
      .on('POST', '/api/v1/doctor/runs', run({ state: 'failed' }));
    renderApp(api, '/doctor');
    await screen.findByRole('region', { name: 'To fix' });
    fireEvent.click(screen.getByRole('button', { name: 'Run checks again' }));
    expect(await screen.findByText(/The checks failed to run\./)).toBeTruthy();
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
    expect(screen.getAllByText('Admins only.').length).toBeGreaterThan(0);
    expect(api.count('POST', '/api/v1/doctor/runs')).toBe(0);
  });
});

describe('More and suggestions', () => {
  const base = () => ({ items: [okClock()], last_run_at: lastRun });

  it('shows the last full check and, for an admin, the webhook address and events', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', base())
      .on('GET', '/api/v1/app/webhook', {
        state: 'failing',
        address: 'https://crsp.example/hook',
      });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByText('More'));
    expect(await screen.findByText('Last full check')).toBeTruthy();
    expect(await screen.findByText('https://crsp.example/hook')).toBeTruthy();
    expect(screen.getByText('Events')).toBeTruthy();
    expect(
      screen.getByText('webhooks failing, polling every 15 s until they answer'),
    ).toBeTruthy();
  });

  it('says webhooks on and off in words', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', base())
      .on('GET', '/api/v1/app/webhook', { state: 'on', address: 'https://x.test/h' });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByText('More'));
    expect(
      await screen.findByText('webhooks on, polling every 15 s as a fallback'),
    ).toBeTruthy();
    cleanup();
    renderApp(signedIn().on('GET', '/api/v1/doctor/findings', base()), '/doctor');
    fireEvent.click(await screen.findByText('More'));
    expect(await screen.findByText('webhooks off, polling every 15 s')).toBeTruthy();
  });

  it('shows a viewer the last check only, without the webhook', async () => {
    const api = signedIn(viewer).on('GET', '/api/v1/doctor/findings', base());
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByText('More'));
    expect(await screen.findByText('Last full check')).toBeTruthy();
    expect(screen.queryByText('Webhook address')).toBeNull();
    expect(screen.queryByText('Events')).toBeNull();
    expect(api.count('GET', '/api/v1/app/webhook')).toBe(0);
  });

  it('links the suggestions line when some are open', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', base())
      .on('GET', '/api/v1/insights/summary', { open: 3, minutes_saved_week: 42 });
    renderApp(api, '/doctor');
    const link = await screen.findByRole('link', {
      name: '3 suggestions could save 42 min a week',
    });
    expect(link.getAttribute('href')).toBe('/analytics/suggestions');
  });

  it('shows no suggestions line when none are open', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', base())
      .on('GET', '/api/v1/insights/summary', { open: 0, minutes_saved_week: 0 });
    renderApp(api, '/doctor');
    await screen.findByRole('region', { name: 'Passing' });
    await waitFor(() => expect(api.count('GET', '/api/v1/insights/summary')).toBe(1));
    expect(screen.queryByRole('link', { name: /suggestion/ })).toBeNull();
  });
});
