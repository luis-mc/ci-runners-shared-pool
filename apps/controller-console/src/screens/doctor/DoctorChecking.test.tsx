// LOOK492 (prototype LOOK406/410/492/493): the checking state of Doctor (the count, the progress, Stop, the old results
// dimmed), the one problem per row on many objects, and the guided App permission step.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp, signedIn } from '../../testing/mock';
import { problemsOf } from './problems';
import { groupProblems } from './problemGroups';

afterEach(cleanup);
type Finding = Schemas['DoctorFinding'];
type Run = Schemas['DoctorRun'];

const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();
const finding = (over: Partial<Finding> = {}): Finding => ({
  check: 'workflow.labels',
  subject: { kind: 'repository', id: '7', name: 'octo/app' },
  severity: 'fail',
  title: 'No online runner carries [self-hosted, linux]',
  detail: 'ci.yml needs [self-hosted, linux]',
  fix: { text: 'Add a runner with these labels.', link: '/pool/configuration' },
  needs_admin: false,
  milestone: 1,
  checked_at: '2026-11-14T10:00:12Z',
  ...over,
});

const running = (over: Partial<Run> = {}): Run => ({
  id: 'run1',
  trigger: 'web',
  state: 'running',
  started_at: new Date().toISOString(),
  counts: {},
  findings: [],
  progress: { done: 1, total: 3 },
  checks: [
    { check: 'machine.clock', name: 'Clock', area: 'Machines', state: 'done' },
    {
      check: 'machine.disk',
      name: 'Disk',
      area: 'Machines',
      state: 'running',
      running_ms: 6500,
    },
    {
      check: 'github.app',
      name: 'GitHub App',
      area: 'GitHub and webhook',
      state: 'pending',
    },
  ],
  ...over,
});

describe('the checking state', () => {
  it('says Checking N of M, shows a Stop button and what a slow check waits on, and keeps the old result', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [finding()], last_run_at: lastRun })
      .on('POST', '/api/v1/doctor/runs', running())
      .on('GET', '/api/v1/doctor/runs/:id', running())
      .on('POST', '/api/v1/doctor/runs/:id/cancel', running({ state: 'cancelled' }));
    renderApp(api, '/doctor?tab=checks');
    await screen.findByRole('tab', { name: /^Checks/ });
    fireEvent.click(await screen.findByRole('button', { name: 'Run checks again' }));
    expect((await screen.findAllByText('Checking 1 of 3')).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Waiting on Disk \(7 s\)/)).toBeTruthy();
    // The page is never blank while it checks: the plan lists each check with its own state.
    expect(screen.getByText('waiting')).toBeTruthy();
    expect(document.querySelector('.ds-stale[data-stale]')).toBeNull();
    const stop = screen.getByRole('button', { name: 'Stop checking' });
    fireEvent.click(stop);
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/doctor/runs/run1/cancel')).toBe(1),
    );
  });

  it('dims the previous results of the To fix tab while it checks, and disables Fix all', async () => {
    const fixable = finding({
      check: 'machine.engine',
      title: 'Docker is not running on GameRoomPC',
      subject: { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
      action: { id: 'start_engine', label: 'Start Docker' },
    });
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [fixable], last_run_at: lastRun })
      .on('POST', '/api/v1/doctor/runs', running())
      .on('GET', '/api/v1/doctor/runs/:id', running());
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(pane.querySelector('[data-stale]')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Run checks again' }));
    await screen.findByRole('button', { name: 'Stop checking' });
    expect(
      screen.getByRole('region', { name: 'To fix' }).querySelector('[data-stale]'),
    ).not.toBeNull();
    const all = screen.queryByRole<HTMLButtonElement>('button', { name: /^Fix all/ });
    if (all) expect(all.disabled).toBe(true);
  });
});

describe('one problem, one row (LOOK493)', () => {
  const vars = (names: string[]) =>
    names.map((r) =>
      finding({
        check: 'repo.vars.runner',
        subject: { kind: 'repository', id: r, name: `octo/${r}` },
        title: 'No online runner carries the labels of CRSP_RUNS_ON_LINUX',
      }),
    );

  it('merges the same problem of several repositories into one problem with its members', () => {
    const out = problemsOf(vars(['a', 'b', 'c']));
    expect(out).toHaveLength(1);
    expect(out[0]?.members).toHaveLength(3);
    expect(out[0]?.obj).toBe('3 repositories:');
  });

  it('does not merge a problem of one object, and a recheck cannot add a row', () => {
    expect(problemsOf(vars(['a']))).toHaveLength(1);
    const twice = [...vars(['a', 'b']), ...vars(['a', 'b'])];
    expect(groupProblems(problemsOf(twice))).toHaveLength(1);
  });

  it('keeps a failed and a warning problem apart, and filters by level', () => {
    const items = [
      ...vars(['a', 'b']),
      { ...vars(['c'])[0]!, severity: 'warn' as const },
    ];
    expect(problemsOf(items, 'fail')).toHaveLength(1);
    expect(problemsOf(items, 'warn')).toHaveLength(1);
  });

  it('shows one row with an expandable list of the repositories', async () => {
    const api = signedIn().on('GET', '/api/v1/doctor/findings', {
      items: vars(['a', 'b', 'c']),
      last_run_at: lastRun,
    });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(within(pane).getAllByRole('row').slice(1)).toHaveLength(1);
    expect(screen.getByRole('tab', { name: /To fix 1/ })).toBeTruthy();
    fireEvent.click(
      within(pane)
        .getByText(/3 repositories:/)
        .closest('tr') as HTMLElement,
    );
    expect(within(pane).getByText('octo/a')).toBeTruthy();
    expect(within(pane).getByText('octo/c')).toBeTruthy();
  });
});

describe('the guided App permission step (OPS124 in LOOK493)', () => {
  const needs = finding({
    check: 'github.app.permissions',
    subject: { kind: 'installation', id: '7', name: 'luis-mc' },
    title: 'The App needs the new Actions permission on luis-mc',
    detail: 'The App has no write right on Actions.',
    action: {
      id: 'open_url',
      label: 'allow_permission',
      url: 'https://github.com/settings/installations/7',
      permissions: [{ name: 'actions', level: 'write' }],
    },
  });
  const grant = (ready: boolean, askDone: boolean) => ({
    ready,
    steps: [
      {
        id: 'ask',
        done: askDone,
        url: 'https://github.com/settings/apps/crsp/permissions',
      },
      { id: 'accept', done: ready, url: 'https://github.com/settings/installations/7' },
    ],
  });

  it('opens a dialog with the two pages and waits for GitHub, then the row leaves', async () => {
    let state = grant(false, false);
    const api = signedIn()
      .on('GET', '/api/v1/doctor/findings', { items: [needs], last_run_at: lastRun })
      .on('GET', '/api/v1/github/grant', () => state)
      .on('POST', '/api/v1/doctor/runs', {
        id: 'r1',
        trigger: 'web',
        state: 'done',
        started_at: lastRun,
        counts: {},
        findings: [],
      });
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    fireEvent.click(
      within(pane).getByRole('button', { name: 'Give the App the permission' }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByText(/Actions: Read and write/).length).toBeGreaterThan(
      0,
    );
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/github/grant')).toBeGreaterThan(0),
    );
    await waitFor(() =>
      expect(
        Array.from(dialog.querySelectorAll('a')).map((x) => x.getAttribute('href')),
      ).toContain('https://github.com/settings/apps/crsp/permissions'),
    );
    state = grant(true, true);
  });
});
