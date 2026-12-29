// LOOK171 (port P23), CRSP745 (LOOK214 rows): the fix on the row of the To fix table, ask first for a fix that removes
// or restarts something (Q-D1), the busy word per action, a failed fix as a problem, registration removals,
// "I'll do it myself" with the steps per system, "Try again" and Fix all one by one (Q-D11).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Schemas } from '../../api/api';
import { apiError, renderApp, signedIn, viewer } from '../../testing/mock';
import { FIX_WORDS, asksFirst, canFix, findingId } from './fixClient';
import { checkScope, manualBody } from './ManualFold';

afterEach(cleanup);
type Finding = Schemas['DoctorFinding'];

const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();
const FIXES = '/api/v1/doctor/fixes';

function problem(over: Partial<Finding> = {}): Finding {
  return {
    check: 'machine.engine',
    subject: { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
    severity: 'fail',
    title: 'Docker is not running on GameRoomPC',
    detail: 'The engine does not answer.',
    fix: { text: 'Start Docker.', link: '/pool/machines/m1' },
    needs_admin: false,
    finding_id: 'machine.engine:m1',
    action: { id: 'start_engine', label: 'Start Docker' },
    manual: [
      { os: 'windows', steps: ['Open Docker Desktop.'], commands: [] },
      {
        os: 'linux',
        steps: ['Start the service.'],
        commands: ['sudo systemctl start docker'],
      },
    ],
    milestone: 1,
    checked_at: '2026-11-14T10:00:12Z',
    ...over,
  };
}
const disk = (): Finding =>
  problem({
    check: 'machine.disk',
    title: 'Linux server disk is 94% full',
    subject: { kind: 'machine', id: 'm2', name: 'linux-server' },
    finding_id: 'machine.disk:m2',
    action: { id: 'clean_disk', label: 'Clean up now' },
    manual: [],
  });
const offline = (): Finding => {
  const { action: _a, ...rest } = problem();
  return {
    ...rest,
    check: 'machine.online',
    title: 'rpi5 is offline',
    subject: { kind: 'machine', id: 'm3', name: 'rpi5' },
    finding_id: 'machine.online:m3',
  };
};
const done = (message = 'Docker started.') => ({
  id: 'fx1',
  state: 'done',
  progress: { done: 1, total: 1 },
  message,
});

const setup = (items: Finding[], who = signedIn()) =>
  who
    .on('GET', '/api/v1/doctor/findings', { items, last_run_at: lastRun })
    .on('POST', '/api/v1/doctor/runs', {
      id: 'r1',
      trigger: 'web',
      state: 'done',
      started_at: lastRun,
      counts: {},
      findings: [],
    });

const rowOf = async (text: RegExp) => {
  const pane = await screen.findByRole('region', { name: 'To fix' });
  return { pane, row: within(pane).getByText(text).closest('tr') as HTMLElement };
};

describe('fix words', () => {
  it('knows which actions run through the fix engine and which ask first', () => {
    expect(canFix(problem())).toBe(true);
    expect(canFix(offline())).toBe(false);
    expect(canFix(problem({ action: { id: 'rerun_job', label: 'Re-run' } }))).toBe(false);
    expect(asksFirst(disk())).toBe(true);
    expect(asksFirst(problem())).toBe(false);
    expect(Object.keys(FIX_WORDS)).toContain('send_test_webhook');
  });
  it('names a finding by the server id, else by check and subject', () => {
    expect(findingId(problem())).toBe('machine.engine:m1');
    const { finding_id: _f, ...bare } = problem();
    expect(findingId(bare)).toBe('machine.engine:m1');
  });
  it('turns manual steps into the shape of the shared part and scopes the check', () => {
    const body = manualBody(problem());
    expect(body.windows?.steps).toEqual(['Open Docker Desktop.']);
    expect(body.linux?.code).toBe('sudo systemctl start docker');
    expect(checkScope(problem())).toEqual({
      machines: ['m1'],
      checks: ['machine.engine'],
    });
    expect(
      checkScope(problem({ subject: { kind: 'repository', id: '7', name: 'o/r' } })),
    ).toEqual({ checks: ['machine.engine'] });
  });
});

const containerDns = (): Finding =>
  problem({
    check: 'machine.container.dns',
    severity: 'warn',
    title: 'Containers on GameRoomPC cannot resolve static.rust-lang.org',
    detail:
      'The resolver of crsp-persistent-pool gets no answer for static.rust-lang.org.',
    finding_id: 'machine.container.dns:m1',
    action: { id: 'fix_container_dns', label: 'Fix container DNS' },
    manual: [],
  });

describe('Container DNS fix (CRSP719)', () => {
  it('is a fix of the engine that does not ask first and says what crsp will do in the row expand', async () => {
    expect(canFix(containerDns())).toBe(true);
    expect(asksFirst(containerDns())).toBe(false);
    renderApp(setup([containerDns()]), '/doctor');
    const { pane, row } = await rowOf(/Containers on GameRoomPC/);
    expect(within(pane).getByRole('button', { name: 'Fix container DNS' })).toBeTruthy();
    fireEvent.click(row);
    expect(
      within(pane).getByText('Make the pool containers again with working DNS.'),
    ).toBeTruthy();
  });

  it('says Fixing while it runs and reloads the findings when it is done', async () => {
    const api = setup([containerDns()])
      .on('POST', FIXES, () => ({ ...done(), state: 'running' }))
      .on('GET', `${FIXES}/fx1`, () =>
        done('crsp-persistent-pool was made again with working resolvers'),
      );
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Fix container DNS' }));
    const busy = await screen.findByRole<HTMLButtonElement>('button', { name: 'Fixing' });
    expect(busy.disabled).toBe(true);
    await waitFor(() => expect(api.count('GET', `${FIXES}/fx1`)).toBe(1));
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/doctor/findings')).toBeGreaterThan(1),
    );
  });
});

describe('a fix that never ends (CRSP829)', () => {
  it('ends on the page with "Did not finish in 90 s" and a button that tries again, never Fixing forever', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'Date'] });
    try {
      const api = setup([containerDns()])
        .on('POST', FIXES, () => ({ ...done(), state: 'running' }))
        .on('GET', `${FIXES}/fx1`, () => ({ ...done(), state: 'running' }));
      renderApp(api, '/doctor');
      fireEvent.click(await screen.findByRole('button', { name: 'Fix container DNS' }));
      await screen.findByRole('button', { name: 'Fixing' });
      await vi.advanceTimersByTimeAsync(91_000);
      expect(await screen.findByText(/Did not finish in 90 s/)).toBeTruthy();
      const again = await screen.findByRole<HTMLButtonElement>('button', {
        name: 'Fix container DNS',
      });
      expect(again.disabled).toBe(false);
      fireEvent.click(again);
      await waitFor(() => expect(api.count('POST', FIXES)).toBe(2));
    } finally {
      vi.useRealTimers();
    }
  });
});

const oldLimit = (): Finding =>
  problem({
    check: 'machine.runner.oldlimit',
    severity: 'fail',
    title: 'Runners on GameRoomPC are running slowly after the update',
    saw: '2 runners on GameRoomPC still run under the old limit.',
    detail:
      'An update left them under an old speed limit, so jobs can run 20 to 100 times slower. Services: actions.runner.luis-mc-home-automation.gameroompc-pool-1-r452891552.',
    finding_id: 'machine.runner.oldlimit:m1',
    action: { id: 'restart_runner_services', label: 'Start runners again' },
    manual: [],
  });

describe('Old limit fix (CRSP832, CRSP838)', () => {
  it('says it in plain words: the service names are only behind Details', async () => {
    renderApp(setup([oldLimit()]), '/doctor');
    const { row } = await rowOf(/running slowly after the update/);
    expect(within(row).queryByText(/actions\.runner\./)).toBeNull();
    expect(within(row).queryByText(/old limit|Windows job/i)).toBeNull();
    expect(within(row).getByRole('button', { name: 'Start runners again' })).toBeTruthy();
  });

  it('is a fix that does not ask first and says Starting while it runs', async () => {
    expect(canFix(oldLimit())).toBe(true);
    expect(asksFirst(oldLimit())).toBe(false);
    const api = setup([oldLimit()])
      .on('POST', FIXES, () => ({ ...done(), state: 'running' }))
      .on('GET', `${FIXES}/fx1`, () => done('svc started again'));
    renderApp(api, '/doctor');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Start runners again' }),
    );
    const busy = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Starting',
    });
    expect(busy.disabled).toBe(true);
    await waitFor(() => expect(api.count('GET', `${FIXES}/fx1`)).toBe(1));
  });
});

describe('Fix it on the row (UX-116)', () => {
  it('shows the action label on the row and, in the expand, why, what the fix does, the command and the fold', async () => {
    renderApp(setup([problem()]), '/doctor');
    const { pane, row } = await rowOf(/Docker is not running/);
    expect(within(row).getByRole('button', { name: 'Start Docker' })).toBeTruthy();
    expect(
      within(pane).getByRole('link', { name: 'GameRoomPC' }).getAttribute('href'),
    ).toBe('/pool/machines/m1');
    fireEvent.click(row);
    expect(within(pane).getByText('The engine does not answer.')).toBeTruthy();
    expect(within(pane).getByText('Fix does')).toBeTruthy();
    expect(within(pane).getByText('Start the container engine.')).toBeTruthy();
    expect(within(pane).getByText('Needs an admin')).toBeTruthy();
    expect(within(pane).getByText("I'll do it myself")).toBeTruthy();
    fireEvent.click(within(pane).getByText("I'll do it myself"));
    expect(within(pane).getByText('Windows')).toBeTruthy();
    expect(within(pane).getByText('Open Docker Desktop.')).toBeTruthy();
    // crsp can fix it, so the fold has no second check button.
    expect(within(pane).queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('starts the fix, says it is busy, reads it until it is done and sends confirm false', async () => {
    let polls = 0;
    const api = setup([problem()])
      .on('POST', FIXES, () => ({ ...done(), state: 'running' }))
      .on('GET', `${FIXES}/fx1`, () => {
        polls += 1;
        return done('Docker is running on GameRoomPC.');
      });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Start Docker' }));
    const busy = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Starting',
    });
    expect(busy.disabled).toBe(true);
    await waitFor(() => expect(polls).toBe(1));
    expect(api.calls.find((c) => c.path === FIXES)?.body).toEqual({
      finding_id: 'machine.engine:m1',
      action_id: 'start_engine',
      confirm: false,
    });
  });

  it('shows a failed fix as a problem with the title and the reason', async () => {
    const api = setup([problem()]).on('POST', FIXES, {
      ...done('Docker Desktop in a user session cannot be started from here.'),
      state: 'failed',
    });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Start Docker' }));
    expect(
      await screen.findByText(
        'Docker is not running on GameRoomPC: the fix failed. Docker Desktop in a user session cannot be started from here.',
      ),
    ).toBeTruthy();
  });

  it('has no fix button when crsp cannot fix it, only the check again button', async () => {
    renderApp(setup([offline()]), '/doctor');
    const { pane } = await rowOf(/rpi5/);
    expect(within(pane).queryByRole('button', { name: 'Start Docker' })).toBeNull();
    expect(within(pane).getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('asks first for a fix that removes something and sends confirm only after the yes (Q-D1)', async () => {
    const api = setup([disk()]).on('POST', FIXES, done('Freed 4 GB.'));
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Clean up now' }));
    expect(api.count('POST', FIXES)).toBe(0);
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        'crsp will remove unused images and the build cache, never volumes. This cannot be undone.',
      ),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.count('POST', FIXES)).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Clean up now' }));
    const again = await screen.findByRole('dialog');
    fireEvent.click(within(again).getByRole('button', { name: 'Clean up now' }));
    await waitFor(() => expect(api.count('POST', FIXES)).toBe(1));
    expect(api.calls.find((c) => c.path === FIXES)?.body).toMatchObject({
      confirm: true,
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks first for a restart too', async () => {
    const restart = problem({
      check: 'machine.online',
      finding_id: 'machine.online:m1',
      action: { id: 'restart_agent', label: 'Restart agent' },
    });
    const api = setup([restart]).on('POST', FIXES, done('Restarted.'));
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Restart agent' }));
    const dialog = await screen.findByRole('dialog');
    expect(api.count('POST', FIXES)).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restart agent' }));
    await waitFor(() => expect(api.count('POST', FIXES)).toBe(1));
    expect(api.calls.find((c) => c.path === FIXES)?.body).toMatchObject({
      action_id: 'restart_agent',
      confirm: true,
    });
  });

  it('keeps a viewer from fixing and says why (UX-38)', async () => {
    renderApp(setup([problem()], signedIn(viewer)), '/doctor');
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Start Docker',
    });
    expect(button.disabled).toBe(true);
    expect(screen.getAllByText('Admins only.').length).toBeGreaterThan(0);
  });
});

describe('Registration removals (doctor R5.50)', () => {
  const REG = '/api/v1/doctor/registration-fixes';
  const args = {
    github_runner_id: 555,
    name: 'crsp-stray',
    installation_id: 7,
    owner: 'o',
    repo: 'r',
  };
  const stray = (id: 'remove_github_runner' | 'remove_runner_record'): Finding =>
    problem({
      check: 'runner.orphan',
      severity: 'warn',
      title: 'crsp-stray is half registered',
      subject: { kind: 'github_runner', id: '555', name: 'crsp-stray' },
      finding_id: 'runner.orphan:555',
      fix: { text: 'Press Remove.' },
      manual: [],
      action: { id, label: 'Remove', args },
    });

  it.each([
    ['remove_github_runner', /Remove the runner crsp-stray from GitHub\?/],
    ['remove_runner_record', /Delete the crsp record of crsp-stray\?/],
  ] as const)(
    'asks first for %s and sends the args with confirm=true',
    async (id, text) => {
      const api = setup([stray(id)]).on('POST', REG, {
        removed: true,
        name: 'crsp-stray',
      });
      renderApp(api, '/doctor');
      fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText(text)).toBeTruthy();
      expect(api.count('POST', REG)).toBe(0);
      fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
      await waitFor(() => expect(api.count('POST', REG)).toBe(1));
      const call = api.calls.find((c) => c.path === REG);
      expect(call?.query.get('confirm')).toBe('true');
      expect(call?.body).toEqual({ action: id, args });
    },
  );

  it('sends nothing on Cancel', async () => {
    const api = setup([stray('remove_github_runner')]).on('POST', REG, {});
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.count('POST', REG)).toBe(0);
  });

  it('shows a failed removal as a problem', async () => {
    const api = setup([stray('remove_github_runner')]).on(
      'POST',
      REG,
      apiError(502, 'github', 'GitHub refused it.'),
    );
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }),
    );
    expect(
      await screen.findByText(
        /crsp-stray is half registered: the fix failed\. .*GitHub refused it\./,
      ),
    ).toBeTruthy();
  });
});

describe('Start on a runner whose account lost the logon right', () => {
  it('posts a redetect to the machine of the fix link', async () => {
    const { action: _a, ...base } = problem();
    const api = setup([
      {
        ...base,
        check: 'runner.logon',
        title: 'The account of crsp-a cannot log on as a service',
        subject: { kind: 'runner', id: 'r1', name: 'crsp-a' },
        finding_id: 'runner.logon:r1',
        fix: { text: 'Press Start.', link: '/pool/machines/m9' },
        manual: [],
      },
    ]).on('POST', '/api/v1/machines/:id/redetect', { status: 202 });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m9/redetect')).toBe(1),
    );
  });
});

describe('Try again', () => {
  it('runs the check scoped to the machine and the check', async () => {
    const api = setup([offline()]);
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/runs')).toBe(1));
    expect(api.calls.find((c) => c.path === '/api/v1/doctor/runs')?.body).toEqual({
      scope: { machines: ['m3'], checks: ['machine.online'] },
    });
  });

  it('is in the expand fold too, for a finding crsp cannot fix', async () => {
    renderApp(setup([offline()]), '/doctor');
    const { pane, row } = await rowOf(/rpi5/);
    fireEvent.click(row);
    fireEvent.click(within(pane).getByText("I'll do it myself"));
    expect(within(pane).getAllByRole('button', { name: 'Try again' })).toHaveLength(2);
  });
});

describe('Fix all (Q-D11)', () => {
  const resume = () =>
    problem({
      check: 'machine.draining',
      title: 'mac-1 is draining',
      subject: { kind: 'machine', id: 'm4', name: 'mac-1' },
      finding_id: 'machine.draining:m4',
      action: { id: 'resume_machine', label: 'Stop draining' },
    });

  it('has no action bar with one safe fix or none', async () => {
    renderApp(setup([problem(), disk()]), '/doctor');
    await screen.findByRole('region', { name: 'To fix' });
    expect(screen.queryByRole('button', { name: /^Fix all/ })).toBeNull();
  });

  it('runs the fixes one by one and skips the ones that ask first', async () => {
    const api = setup([problem(), resume(), disk()]).on('POST', FIXES, done());
    renderApp(api, '/doctor');
    expect(await screen.findByText('2 safe to fix at once.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fix all 2' }));
    await waitFor(() => expect(api.count('POST', FIXES)).toBe(2));
    expect(
      api.calls
        .filter((c) => c.path === FIXES)
        .map((c) => (c.body as { finding_id: string }).finding_id),
    ).toEqual(['machine.engine:m1', 'machine.draining:m4']);
    expect(screen.queryByText(/Fix all stopped/)).toBeNull();
  });

  it('stops on the first failure and says which', async () => {
    const api = setup([problem(), resume()]).on('POST', FIXES, () => ({
      ...done('The agent did not answer.'),
      state: 'failed',
    }));
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Fix all 2' }));
    expect(
      await screen.findByText(
        'Fix all stopped at Docker is not running on GameRoomPC. The agent did not answer.',
      ),
    ).toBeTruthy();
    expect(api.count('POST', FIXES)).toBe(1);
  });

  it('is disabled for a viewer with the reason', async () => {
    renderApp(setup([problem(), resume()], signedIn(viewer)), '/doctor');
    const b = await screen.findByRole<HTMLButtonElement>('button', { name: 'Fix all 2' });
    expect(b.disabled).toBe(true);
  });
});
