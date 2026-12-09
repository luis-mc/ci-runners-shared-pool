// CRSP763 (D409, D410; prototype LOOK214 `doctor214.tsx`, `ready6.tsx`): the row's expand shows what crsp saw (CRSP760
// `saw`) and the repositories a problem blocks (CRSP760 `affects`); a repository page shows the machine problem that
// blocks it with "Caused by"; "Get this machine ready" opens inside Doctor with the machine and its job in the address.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp, signedIn, type MockApi } from '../../testing/mock';
import { blocksRepository, toProblem } from './problems';

afterEach(cleanup);

type Finding = Schemas['DoctorFinding'];

const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();

const dockerDown = (over: Partial<Finding> = {}): Finding => ({
  check: 'machine.engine',
  subject: { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
  severity: 'fail',
  title: 'Docker is not running on GameRoomPC',
  detail: 'Linux jobs run in containers.',
  saw: 'Docker did not answer for 3 min, last at 10:02',
  affects: [
    { kind: 'repository', id: '7', name: 'octo/app' },
    { kind: 'repository', id: '8', name: 'octo/site' },
    { kind: 'runner', id: 'r1', name: 'gameroompc-1' },
  ],
  fix: { text: 'Start Docker.' },
  action: { id: 'start_engine', label: 'Start Docker' },
  needs_admin: true,
  milestone: 1,
  checked_at: lastRun,
  ...over,
});

const labels = (): Finding => ({
  check: 'runner.labels.expected',
  subject: { kind: 'runner', id: 'r2', name: 'build-2-r1' },
  severity: 'warn',
  title: 'build-2-r1 has labels the pool did not give it',
  saw: 'GitHub lists "linux, x64" for build-2-r1, the pool gave it "linux, arm64".',
  fix: { text: 'Register the runner again.' },
  needs_admin: false,
  milestone: 1,
  checked_at: lastRun,
});

function doctorApi(items: Finding[]): MockApi {
  return signedIn()
    .on('GET', '/api/v1/doctor/findings', { items, last_run_at: lastRun })
    .on('POST', '/api/v1/doctor/runs', {
      id: 'run1',
      trigger: 'web',
      state: 'done',
      started_at: lastRun,
      counts: {},
      findings: [],
    });
}

async function openRow(text: RegExp): Promise<HTMLElement> {
  const pane = await screen.findByRole('region', { name: 'To fix' });
  fireEvent.click(within(pane).getByText(text).closest('tr') as HTMLElement);
  return pane;
}

describe('the problem model (CRSP760 saw, affects)', () => {
  it('carries saw and the repositories a problem blocks, as links', () => {
    const p = toProblem(dockerDown());
    expect(p.saw).toBe('Docker did not answer for 3 min, last at 10:02');
    expect(p.blocks).toEqual([
      { name: 'octo/app', to: '/pool/repositories/octo/app' },
      { name: 'octo/site', to: '/pool/repositories/octo/site' },
    ]);
  });

  it('has no saw and blocks nothing when the API sends neither', () => {
    const { saw: _s, affects: _a, ...bare } = dockerDown();
    const p = toProblem(bare);
    expect(p.saw).toBeUndefined();
    expect(p.blocks).toEqual([]);
  });

  it('says a finding blocks a repository only when it is not about that repository', () => {
    expect(blocksRepository(dockerDown(), 'octo/app')).toBe(true);
    expect(blocksRepository(dockerDown(), 'octo/other')).toBe(false);
    const own = dockerDown({
      subject: { kind: 'repository', id: '7', name: 'octo/app' },
    });
    expect(blocksRepository(own, 'octo/app')).toBe(false);
  });
});

describe('Doctor row expand (D409)', () => {
  it('shows the crsp saw line and Blocks with a link to each repository', async () => {
    renderApp(doctorApi([dockerDown()]), '/doctor');
    const pane = await openRow(/Docker is not running/);
    expect(within(pane).getByText('crsp saw')).toBeTruthy();
    expect(
      within(pane).getByText('Docker did not answer for 3 min, last at 10:02'),
    ).toBeTruthy();
    expect(within(pane).getByText('Blocks')).toBeTruthy();
    expect(
      within(pane).getByRole('link', { name: 'octo/app' }).getAttribute('href'),
    ).toBe('/pool/repositories/octo/app');
    expect(within(pane).getByRole('link', { name: 'octo/site' })).toBeTruthy();
  });

  it('shows the new runner labels check with what crsp saw', async () => {
    renderApp(doctorApi([labels()]), '/doctor');
    const pane = await openRow(/labels the pool did not give it/);
    expect(within(pane).getByText(/GitHub lists "linux, x64"/)).toBeTruthy();
    expect(within(pane).queryByText('Blocks')).toBeNull();
  });
});

describe('Get this machine ready inside Doctor (D410)', () => {
  const BASE = '/api/v1/machines/m1/dependencies';
  const job = (state: string) => ({
    id: 'j1',
    machine_id: 'm1',
    state,
    choice_id: 'docker',
    item_ids: ['docker'],
    runner_os: 'linux',
    runner_kind: 'ephemeral',
    created_at: lastRun,
    updated_at: lastRun,
    added: [{ item_id: 'docker', kind: 'package', ref: 'docker-ce', version: '27.3.1' }],
    engine_version: '27.3.1',
    log: [],
  });
  const withReady = (a: MockApi) =>
    a
      .on('POST', `${BASE}/check`, {
        machine_id: 'm1',
        ready: false,
        os: 'linux',
        admin: true,
        disk_free_bytes: 50_000_000_000,
        virtualization_off: false,
        items: [
          {
            id: 'docker',
            name: 'Docker',
            state: 'missing',
            why: 'Jobs run in containers.',
          },
        ],
        choices: [],
      })
      .on('GET', `${BASE}/jobs`, () => [])
      .on('GET', `${BASE}/jobs/:id`, job('done'));

  it('opens the wizard in the page from the row, not on another page', async () => {
    const api = withReady(doctorApi([dockerDown()]));
    renderApp(api, '/doctor');
    const pane = await openRow(/Docker is not running/);
    fireEvent.click(within(pane).getByRole('button', { name: 'Get this machine ready' }));
    expect(
      await screen.findByRole('region', { name: 'Get this machine ready' }),
    ).toBeTruthy();
    // Doctor stays: the To fix pane is still there.
    expect(screen.getByRole('region', { name: 'To fix' })).toBeTruthy();
    await waitFor(() => expect(api.count('POST', `${BASE}/check`)).toBe(1));
  });

  it('shows how a stored job ended after a reload (done after reload), and Back to Doctor closes it', async () => {
    const api = withReady(doctorApi([dockerDown()]));
    renderApp(api, '/doctor?ready=m1&job=j1');
    const wizard = await screen.findByRole('region', { name: 'Get this machine ready' });
    await waitFor(() =>
      expect(
        within(wizard)
          .getByRole('group', { name: 'Get this machine ready' })
          .getAttribute('data-phase'),
      ).toBe('done-after-reload'),
    );
    expect(api.count('POST', `${BASE}/check`)).toBe(0);
    fireEvent.click(within(wizard).getByRole('button', { name: 'Back to Doctor' }));
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Get this machine ready' })).toBeNull(),
    );
  });

  it('has no wizard in the page without the address asking for it', async () => {
    renderApp(withReady(doctorApi([dockerDown()])), '/doctor');
    await screen.findByRole('region', { name: 'To fix' });
    expect(screen.queryByRole('region', { name: 'Get this machine ready' })).toBeNull();
  });
});
