// LOOK237, LOOK234: every row of the one problem table has its one action (a fix, the place to fix it, or "I did this,
// check again"), similar rows are one row, and a fix that is done leaves its result.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);
type Finding = Schemas['DoctorFinding'];
const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();

const runner = (name: string, machine: { id: string; name: string }): Finding => ({
  check: 'runner.registered',
  subject: { kind: 'runner', id: name, name },
  severity: 'fail',
  title: `${name} is offline on GitHub`,
  fix: { text: `Restart the runner service on ${machine.name}.`, link: '/pool/runners' },
  needs_admin: false,
  finding_id: `runner.registered:${name}`,
  machine,
  milestone: 1,
  checked_at: '2026-12-08T10:00:00Z',
});
const repoVar = (repo: string): Finding => ({
  check: 'repo.vars.runner',
  subject: {
    kind: 'variable',
    id: `${repo}:CRSP_RUNS_ON_LINUX`,
    name: `${repo} CRSP_RUNS_ON_LINUX`,
  },
  severity: 'fail',
  title: 'No online runner carries the labels of CRSP_RUNS_ON_LINUX',
  fix: { text: 'Add a runner with these labels.' },
  needs_admin: false,
  finding_id: `repo.vars.runner:${repo}`,
  milestone: 1,
  checked_at: '2026-12-08T10:00:00Z',
});

const setup = (items: Finding[]) =>
  signedIn()
    .on('GET', '/api/v1/doctor/findings', { items, last_run_at: lastRun })
    .on('POST', '/api/v1/doctor/runs', {
      id: 'r1',
      trigger: 'web',
      state: 'done',
      started_at: lastRun,
      counts: {},
      findings: [],
    });

describe('problem rows with no automatic fix', () => {
  it('never opens a list page: a group of repositories whose link is the Runners list checks again (LOOK483, UX-126)', async () => {
    renderApp(
      setup(
        ['o/a', 'o/b']
          .map(repoVar)
          .map((f) => ({ ...f, fix: { ...f.fix, link: '/pool/runners' } })),
      ),
      '/doctor',
    );
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(within(pane).getByText(/2 repositories:/)).toBeTruthy();
    expect(within(pane).queryByRole('button', { name: 'Open Runners' })).toBeNull();
    expect(
      within(pane).getAllByRole('button', { name: 'I did this, check again' }),
    ).toHaveLength(1);
  });

  it('groups the offline runners of one machine and opens that machine, not the Runners list (LOOK483)', async () => {
    const m = { id: 'm1', name: 'GameRoomPC' };
    renderApp(setup([runner('pool-1-r1', m), runner('pool-1-r2', m)]), '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(within(pane).getByText(/2 runners/)).toBeTruthy();
    expect(within(pane).getByText(/on GameRoomPC offline on GitHub/)).toBeTruthy();
    expect(
      within(pane).getAllByRole('button', { name: /^Open GameRoomPC/ }),
    ).toHaveLength(1);
    expect(within(pane).queryByRole('button', { name: /Open Runners/ })).toBeNull();
  });

  it('groups one problem of many repositories into one row with "I did this, check again"', async () => {
    // An area with no page of its own and no link: the row can only check again.
    const items = ['o/a', 'o/b', 'o/c'].map((r) => ({
      ...repoVar(r),
      check: 'timers.late',
    }));
    const api = setup(items);
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(within(pane).getByText(/3 repositories:/)).toBeTruthy();
    expect(
      within(pane).getAllByRole('button', { name: 'I did this, check again' }),
    ).toHaveLength(1);
    fireEvent.click(
      within(pane).getByRole('button', { name: 'I did this, check again' }),
    );
    await waitFor(() =>
      expect(api.calls.filter((c) => c.path === '/api/v1/doctor/runs')).toHaveLength(1),
    );
  });
});
