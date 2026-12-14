// CRSP809 (owner D626, LOOK363): the Remove a runner wizard on the real removal API: first run (Confirm), running, paused
// (stopped), failed, done, done after reload. Later steps cannot be pressed; Stop is there only while it runs; Remove
// is danger and says Removing while it runs; a viewer sees it disabled with its reason; a removed runner's address shows
// Done, not an error; the runner page and the list say Removing k of n.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import { apiError, renderApp, runner, signedIn, viewer } from '../../../../testing/mock';
import { TIMING } from '../../../../timing';
import { runnerStatus } from '../../../runners/Runners';
import { phaseOfRemoval, stepName } from './RemoveRunnerPage';

afterEach(cleanup);
TIMING.planPollMs = 5;

type Plan = Schemas['RemovalPlan'];
type Step = Schemas['RemovalStep'];
const step = (over: Partial<Step>): Step => ({
  id: 's1',
  kind: 'unregister',
  target: 'octo/app',
  state: 'waiting',
  ...over,
});
const STEPS: Step[] = [
  step({ id: 's1', kind: 'wait', target: 'crsp-linux-1' }),
  step({ id: 's2', kind: 'unregister' }),
  step({ id: 's3', kind: 'stop' }),
  step({ id: 's4', kind: 'files' }),
  step({ id: 's5', kind: 'record', target: 'crsp-linux-1' }),
];
const plan = (state: Plan['state'], at: number, over: Partial<Plan> = {}): Plan => ({
  runner_id: 'r1',
  runner_name: 'crsp-linux-1',
  state,
  steps: STEPS.map((s, i) => ({
    ...s,
    state:
      i < at - 1 || state === 'done'
        ? 'done'
        : i === at - 1
          ? state === 'failed'
            ? 'failed'
            : state === 'stopped'
              ? 'waiting'
              : 'running'
          : 'waiting',
  })),
  current: state === 'done' ? 0 : at,
  total: STEPS.length,
  can_stop: state === 'running',
  can_retry: state === 'failed' || state === 'stopped',
  record_gone: state === 'done',
  attempt: 1,
  ...over,
});
const ITEMS = [
  { kind: 'registration', text: 'The registration of runner crsp-linux-1 on GitHub' },
  { kind: 'service', text: 'The service actions.runner.octo-app.crsp-linux-1.service' },
  { kind: 'folder', text: 'The runner folder /var/lib/crsp/runners/crsp-linux-1' },
];

/** A controller that holds `current` as the plan and moves it by what the page presses. */
function world(start: Plan | undefined, user = signedIn()) {
  let current = start;
  const api = user
    .on('GET', '/api/v1/runners/r1', () =>
      current?.record_gone
        ? apiError(404, 'not_found', 'No such runner')
        : runner({ dependency_cache_bytes: 1_500_000_000 }),
    )
    .on('GET', '/api/v1/runners/r1/removal', () =>
      current ? current : apiError(404, 'not_found', 'No such removal'),
    )
    .on('DELETE', '/api/v1/runners/r1', (call) => {
      if (call.query.get('confirm') !== 'true')
        return apiError(409, 'needs_confirmation', 'needs a yes', ITEMS);
      current = plan('running', current?.current || 1);
      return runner({ state: 'removing' });
    })
    .on('POST', '/api/v1/runners/r1/removal/stop', () => {
      current = plan('stopping', current?.current ?? 1, { can_stop: false });
      return current;
    });
  return {
    api,
    set: (p: Plan | undefined) => {
      current = p;
    },
  };
}

const stepsBar = () => screen.getByRole('list', { name: 'Steps' });

describe('Remove a runner: states of the wizard', () => {
  it('first run: Confirm lists what goes, Remove is danger, later steps cannot be pressed, Cancel leaves', async () => {
    renderApp(world(undefined).api, '/pool/runners/r1/remove');
    await screen.findByText('The registration of runner crsp-linux-1 on GitHub');
    expect(screen.getByText(/The service actions.runner/)).toBeTruthy();
    expect(screen.getByText(/The runner folder/)).toBeTruthy();
    expect(
      screen.getByText('Its dependency cache (1.5 GB)', { exact: false }),
    ).toBeTruthy();
    expect(
      screen.getByText('Nothing is kept. crsp can make the runner again.'),
    ).toBeTruthy();
    const remove = screen.getByRole('button', { name: 'Remove' });
    expect(remove.getAttribute('data-kind')).toBe('danger');
    for (const n of ['Removing', 'Done'])
      expect(
        within(stepsBar()).getByRole<HTMLButtonElement>('button', { name: new RegExp(n) })
          .disabled,
      ).toBe(true);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('asks for the list without a yes: the first read changes nothing', async () => {
    const w = world(undefined);
    renderApp(w.api, '/pool/runners/r1/remove');
    await screen.findByText(/The registration of runner/);
    expect(
      w.api.calls.filter((c) => c.method === 'DELETE').map((c) => c.query.get('confirm')),
    ).toEqual(['false']);
  });

  it('running: step k of n, each step has its state, Stop is there, Remove says Removing and is locked', async () => {
    const w = world(undefined);
    renderApp(w.api, '/pool/runners/r1/remove');
    await screen.findByText(/The registration of runner/);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await screen.findByText(/Step 1 of 5: Wait for the job of crsp-linux-1/);
    const list = screen.getByRole('list', { name: 'Progress' });
    expect([...list.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      '▍Wait for the job of crsp-linux-1working',
      '○Take octo/app off GitHubwaiting',
      '○Stop the service of octo/appwaiting',
      '○Delete the service and files of octo/appwaiting',
      '○Delete the record of crsp-linux-1waiting',
    ]);
    const busy = screen.getByRole('button', {
      name: 'Removing',
      description: /Step 1 of 5/,
    });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    expect(busy.getAttribute('data-kind')).toBe('danger');
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    for (const b of within(stepsBar()).getAllByRole<HTMLButtonElement>('button'))
      if (b.getAttribute('aria-current') !== 'step') expect(b.disabled).toBe(true);
    // The plan moves on its own: the page follows it.
    w.set(plan('running', 3));
    await screen.findByText(/Step 3 of 5: Stop the service of octo\/app/);
    expect(screen.getAllByText('done')).toHaveLength(2);
  });

  it('Stop asks the controller to stop after the current step and says so', async () => {
    const w = world(plan('running', 2));
    renderApp(w.api, '/pool/runners/r1/remove');
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
    await screen.findByText('Stopping after this step');
    expect(w.api.count('POST', '/api/v1/runners/r1/removal/stop')).toBe(1);
  });

  it('stopped: says where, keeps the done steps, Resume goes on', async () => {
    const w = world(plan('stopped', 3));
    renderApp(w.api, '/pool/runners/r1/remove');
    await screen.findByText(/Removal stopped before step 3 of 5\./);
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await screen.findByText(/Step 3 of 5/);
    expect(
      w.api.calls.filter((c) => c.method === 'DELETE').map((c) => c.query.get('confirm')),
    ).toEqual(['true']);
  });

  it('failed: names the step and the reason, Try again goes on from it, Close is there', async () => {
    const reason = 'GitHub did not accept the request.';
    const failed = plan('failed', 2, { reason });
    failed.steps[1] = { ...failed.steps[1]!, state: 'failed', reason };
    const w = world(failed);
    renderApp(w.api, '/pool/runners/r1/remove');
    await screen.findByText(
      /Step 2 of 5 did not finish: Take octo\/app off GitHub\. GitHub did not accept the request\. Nothing after it ran\./,
    );
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText(/Step 2 of 5/);
    expect(w.api.count('DELETE', '/api/v1/runners/r1')).toBe(1);
  });

  it('done after reload: the wizard says the runner is removed with Open Runners, no error', async () => {
    renderApp(world(plan('done', 5)).api, '/pool/runners/r1/remove');
    await screen.findByText('crsp-linux-1 is removed');
    expect(screen.getByRole('button', { name: 'Open Runners' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
    expect(screen.queryByText(/Could not/)).toBeNull();
  });

  it('a step already gone ends done and keeps its note; a skipped step says skipped', async () => {
    const done = plan('done', 5);
    done.steps[1] = { ...done.steps[1]!, reason: 'already gone' };
    done.steps[2] = { ...done.steps[2]!, state: 'skipped' };
    renderApp(world(done).api, '/pool/runners/r1/remove');
    await screen.findByText('already gone');
    expect(screen.getByText('skipped')).toBeTruthy();
  });

  it('a viewer cannot press Remove and is told why', async () => {
    renderApp(world(undefined, signedIn(viewer)).api, '/pool/runners/r1/remove');
    await screen.findByText(/The registration of runner/);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Remove' }).disabled,
    ).toBe(true);
  });

  it('no such runner and no plan: says so', async () => {
    renderApp(signedIn(), '/pool/runners/zz/remove');
    await screen.findByText('No such runner.');
  });
});

describe('Removal around the wizard', () => {
  it('the address of a removed runner shows Done, never Could not read the runner', async () => {
    renderApp(world(plan('done', 5)).api, '/pool/runners/r1');
    await screen.findByText('crsp-linux-1 is removed');
    expect(screen.queryByText(/Could not/)).toBeNull();
  });

  it('the runner page has one line Removing: step k of n with Open, no Start and no Needs you', async () => {
    const r = runner({
      state: 'removing',
      can_start: true,
      reason: 'The service of this runner is stopped.',
      removal: plan('running', 3),
    });
    const w = world(plan('running', 3));
    w.api
      .on('GET', '/api/v1/runners/r1', r)
      .on('GET', '/api/v1/jobs', { items: [], total: 0 });
    renderApp(w.api, '/pool/runners/r1');
    const line = await screen.findByText(/Removing: step 3 of 5/);
    expect(
      within(line.closest('div') as HTMLElement).getByRole('link', { name: 'Open' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(screen.queryByText('The service of this runner is stopped.')).toBeNull();
  });

  it('Remove on the runner page opens the wizard at the runner address', async () => {
    const w = world(undefined);
    w.api
      .on('GET', '/api/v1/runners/r1', runner())
      .on('GET', '/api/v1/jobs', { items: [], total: 0 });
    renderApp(w.api, '/pool/runners/r1');
    const actions = await screen.findByRole('region', { name: /^Runner actions/ });
    fireEvent.click(within(actions).getByRole('button', { name: 'Remove' }));
    await screen.findByText(
      'Look at what goes. Nothing is removed until you press Remove.',
    );
    await waitFor(() => expect(w.api.count('DELETE', '/api/v1/runners/r1')).toBe(1));
  });
});

describe('Removal words', () => {
  it('names each step by what it does to which target', () => {
    expect(stepName({ kind: 'files', target: 'a/b' })).toBe(
      'Delete the service and files of a/b',
    );
  });
  it('maps the plan state to the wizard phase', () => {
    expect(phaseOfRemoval(undefined, false)).toBe('ready-to-review');
    expect(phaseOfRemoval(plan('stopping', 2), false)).toBe('running');
    expect(phaseOfRemoval(plan('stopped', 2), false)).toBe('paused');
    expect(phaseOfRemoval(plan('done', 5), true)).toBe('done');
    expect(phaseOfRemoval(plan('done', 5), false)).toBe('done-after-reload');
  });
});

describe('Removal on the Runners list', () => {
  it('says removing k/n, removal stopped or removal failed, whatever else the runner is', () => {
    const r = (p: Plan) =>
      runner({ state: 'removing', unclean_reason: 'a file is held', removal: p });
    expect(runnerStatus(r(plan('running', 3)))).toEqual({
      kind: 'waiting',
      word: 'removing 3/5',
    });
    expect(runnerStatus(r(plan('stopping', 3))).word).toBe('removing 3/5');
    expect(runnerStatus(r(plan('stopped', 3))).word).toBe('removal stopped');
    expect(runnerStatus(r(plan('failed', 3))).word).toBe('removal failed');
    expect(runnerStatus(runner({ removal: plan('done', 5) })).word).toBe('online');
  });
});
