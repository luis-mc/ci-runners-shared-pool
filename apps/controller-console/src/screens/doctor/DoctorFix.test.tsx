// LOOK171 (port P23): "Fix it" first, ask first for a fix that removes something (Q-D1), the busy word per action,
// the result from the fix, "I'll do it myself" with the steps per system, "I did this, check again" and Fix all
// one by one (Q-D11).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp, signedIn, viewer } from '../../testing/mock';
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
    fix: { text: 'Start Docker.', link: '/setup/pool/machines/m1' },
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
  it('is a fix of the engine that does not ask first and says what crsp will do', async () => {
    expect(canFix(containerDns())).toBe(true);
    expect(asksFirst(containerDns())).toBe(false);
    renderApp(setup([containerDns()]), '/doctor');
    const needs = await screen.findByRole('region', { name: 'Needs you' });
    expect(within(needs).getByRole('button', { name: 'Fix container DNS' })).toBeTruthy();
    expect(
      within(needs).getByText(
        'Fix it: crsp will make the pool containers again with working DNS.',
      ),
    ).toBeTruthy();
  });

  it('says Fixing while it runs and shows the message of the fix', async () => {
    const api = setup([containerDns()])
      .on('POST', FIXES, () => ({ ...done(), state: 'running' }))
      .on('GET', `${FIXES}/fx1`, () =>
        done('crsp-persistent-pool was made again with working resolvers'),
      );
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Fix container DNS' }));
    const busy = await screen.findByRole<HTMLButtonElement>('button', { name: 'Fixing' });
    expect(busy.disabled).toBe(true);
    expect(
      await screen.findByText(
        'crsp-persistent-pool was made again with working resolvers',
      ),
    ).toBeTruthy();
  });
});

describe('Fix it first (UX-116)', () => {
  it('shows a primary Fix it that says what crsp will do, with the manual fold closed', async () => {
    renderApp(setup([problem()]), '/doctor');
    const needs = await screen.findByRole('region', { name: 'Needs you' });
    const fix = within(needs).getByRole('button', { name: 'Start Docker' });
    expect(fix.getAttribute('data-primary')).toBe('true');
    expect(
      within(needs).getByText('Fix it: crsp will start the container engine.'),
    ).toBeTruthy();
    const fold = [...needs.querySelectorAll('details')].find((d) =>
      d.textContent?.includes("I'll do it myself"),
    ) as HTMLDetailsElement;
    expect(fold.open).toBe(false);
    expect(within(fold).getByText('Windows')).toBeTruthy();
    expect(
      within(fold).getByRole('button', { name: 'I did this, check again' }),
    ).toBeTruthy();
  });

  it('starts the fix, says it is busy, reads it until it is done and shows its message', async () => {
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
    expect(await screen.findByText('Docker is running on GameRoomPC.')).toBeTruthy();
    expect(polls).toBe(1);
    expect(api.calls.find((c) => c.path === FIXES)?.body).toEqual({
      finding_id: 'machine.engine:m1',
      action_id: 'start_engine',
      confirm: false,
    });
  });

  it('shows the message of a failed fix as a problem', async () => {
    const api = setup([problem()]).on('POST', FIXES, {
      ...done('Docker Desktop in a user session cannot be started from here.'),
      state: 'failed',
    });
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Start Docker' }));
    expect(
      await screen.findByText(
        'Docker Desktop in a user session cannot be started from here.',
      ),
    ).toBeTruthy();
  });

  it('opens the "I\'ll do it myself" fold first when crsp cannot fix it', async () => {
    renderApp(setup([offline()]), '/doctor');
    const needs = await screen.findByRole('region', { name: 'Needs you' });
    expect(within(needs).queryByRole('button', { name: 'Start Docker' })).toBeNull();
    const fold = [...needs.querySelectorAll('details')].find((d) =>
      d.textContent?.includes("I'll do it myself"),
    ) as HTMLDetailsElement;
    expect(fold.open).toBe(true);
  });

  it('asks first for a fix that removes something and sends confirm only after the yes (Q-D1)', async () => {
    const api = setup([disk()]).on('POST', FIXES, done('Freed 4 GB.'));
    renderApp(api, '/doctor');
    fireEvent.click(await screen.findByRole('button', { name: 'Clean up now' }));
    expect(api.count('POST', FIXES)).toBe(0);
    const pane = await screen.findByRole('region', { name: 'Clean up now?' });
    expect(
      within(pane).getByText(/remove unused images and the build cache/),
    ).toBeTruthy();
    fireEvent.click(within(pane).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Clean up now?' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clean up now' }));
    const again = await screen.findByRole('region', { name: 'Clean up now?' });
    fireEvent.click(within(again).getByRole('button', { name: 'Clean up now' }));
    await waitFor(() => expect(api.count('POST', FIXES)).toBe(1));
    expect(api.calls.find((c) => c.path === FIXES)?.body).toMatchObject({
      confirm: true,
    });
    expect(await screen.findByText('Freed 4 GB.')).toBeTruthy();
  });

  it('keeps a viewer from fixing and says why (UX-38)', async () => {
    renderApp(setup([problem()], signedIn(viewer)), '/doctor');
    const button = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Start Docker',
    });
    expect(button.disabled).toBe(true);
  });
});

describe('I did this, check again', () => {
  it('runs the check scoped to the machine and the check', async () => {
    const api = setup([offline()]);
    renderApp(api, '/doctor');
    fireEvent.click(
      await screen.findByRole('button', { name: 'I did this, check again' }),
    );
    await waitFor(() => expect(api.count('POST', '/api/v1/doctor/runs')).toBe(1));
    expect(api.calls.find((c) => c.path === '/api/v1/doctor/runs')?.body).toEqual({
      scope: { machines: ['m3'], checks: ['machine.online'] },
    });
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

  it('runs the fixes one by one, skips the ones that ask first and says how many', async () => {
    const api = setup([problem(), resume(), disk()]).on('POST', FIXES, done());
    renderApp(api, '/doctor');
    const bar = await screen.findByRole('region', { name: 'Actions' });
    expect(within(bar).getByText('2 problems crsp can fix for you.')).toBeTruthy();
    fireEvent.click(within(bar).getByRole('button', { name: 'Fix all 2' }));
    await waitFor(() => expect(api.count('POST', FIXES)).toBe(2));
    expect(
      api.calls
        .filter((c) => c.path === FIXES)
        .map((c) => (c.body as { finding_id: string }).finding_id),
    ).toEqual(['machine.engine:m1', 'machine.draining:m4']);
    expect(await screen.findByText('Fixed 2 of 2.')).toBeTruthy();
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
});
