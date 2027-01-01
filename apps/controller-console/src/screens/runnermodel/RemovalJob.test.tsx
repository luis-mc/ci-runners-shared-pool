// LOOK510 (owner 29 Dec; CRSP920, D834): removing runners from the Runners pane is one job: named steps, one progress, the pane locked
// with its reason, no confirm dialog, Stop, and a failed or stopped removal kept on screen until Close.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { machine, renderApp, signedIn } from '../../testing/mock';
import type { RunnerProposalData } from './api';
import { statusOf } from './RemovalJob';

afterEach(cleanup);

type Plan = Schemas['RemovalPlan'];

const step = (
  kind: Schemas['RemovalStep']['kind'],
  state: Schemas['RemovalStep']['state'],
  reason?: string,
): Schemas['RemovalStep'] => ({
  id: `${kind}-1`,
  kind,
  target: 'win-1',
  state,
  ...(reason ? { reason } : {}),
});

const plan = (over: Partial<Plan>): Plan => ({
  runner_id: 'r1',
  runner_name: 'win-1',
  state: 'running',
  steps: [
    step('wait', 'done'),
    step('unregister', 'running'),
    step('stop', 'waiting'),
    step('files', 'waiting'),
    step('record', 'waiting'),
  ],
  current: 2,
  total: 5,
  can_stop: true,
  can_retry: false,
  record_gone: false,
  attempt: 1,
  updated_at: '2027-01-01T10:00:05Z',
  ...over,
});

const proposal = (made: number): RunnerProposalData => ({
  machine_id: 'm1',
  machine_name: 'build-1',
  state: 'approved',
  share_pct: 50,
  budget: { cpus: 16, memory_gb: 32 },
  lines: [
    {
      id: 'windows-host',
      system: 'windows',
      kind: 'persistent',
      how: 'On the machine',
      available: true,
      why: 'About one runner for every 4 cores.',
      max: 8,
      up_to: false,
      suggested: { count: 2, size: 'small', cap: '' },
      made: { count: made, size: 'small', cap: '' },
    },
  ],
  learned: { classes: [], typical: { windows: { cpus: 4, gb: 8 } } },
});

const runner = (id: string) => ({ id, name: `win-${id}`, machine_id: 'm1' });

/** The controller: one runner goes; `now` is the plan it answers while the job is read. */
const world = (now: { plan: Plan | undefined }) => {
  const m = machine();
  return signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [runner('r1'), runner('r2')] })
    .on(
      'GET',
      '/api/v1/machines/m1/runner-proposal',
      proposal(2) as unknown as Record<string, unknown>,
    )
    .on('GET', '/api/v1/runners/:id/removal', (call) =>
      call.path.includes('/r1/') && now.plan
        ? now.plan
        : new Response(
            JSON.stringify({ error: { code: 'not_found', message: 'No removal.' } }),
            { status: 404, headers: { 'content-type': 'application/json' } },
          ),
    )
    .on('POST', '/api/v1/machines/:id/runner-proposal/make', () => {
      now.plan = plan({ updated_at: '2027-01-01T10:00:09Z' });
      return proposal(1);
    });
};

const apply = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /^(Apply changes|Removing)/ });

const startRemoval = async (api: ReturnType<typeof world>) => {
  renderApp(api, '/pool/machines/m1?tab=runners');
  await screen.findByRole('combobox', { name: /How many, Windows/ }, { timeout: 10_000 });
  // The press is only possible once the edited row is a change; a slow first render can drop the first edit, so it is made again until it holds.
  await waitFor(
    () => {
      fireEvent.change(
        screen.getByRole<HTMLSelectElement>('combobox', { name: /How many, Windows/ }),
        { target: { value: '1' } },
      );
      expect(apply().disabled).toBe(false);
    },
    { timeout: 20_000 },
  );
  fireEvent.click(apply());
};

describe('Removing runners is one job (LOOK510)', () => {
  it('names the runner and the step, shows one progress, locks the pane and says why; no confirm dialog', async () => {
    const now = { plan: undefined as Plan | undefined };
    await startRemoval(world(now));
    await waitFor(
      () =>
        expect(
          screen.getByText(
            /^Removing 1 runner: win-1, step 2 of 5: Take win-1 off GitHub$/,
          ),
        ).toBeTruthy(),
      { timeout: 5000 },
    );
    // One bar for the whole change: 1 of 5 steps done.
    expect(screen.getByRole('progressbar', { name: '1 of 5 steps done' })).toBeTruthy();
    // The pane is locked: the primary says it is removing, the table cannot change, Stop is there.
    const primary = screen.getByRole<HTMLButtonElement>('button', {
      name: /Removing 1 runner/,
    });
    expect(primary.disabled).toBe(true);
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: /How many, Windows/ })
        .disabled,
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    expect(
      screen.getAllByText(/the runners cannot be changed until it ends/).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    // The old counter is gone.
    expect(document.body.textContent).not.toMatch(/Removing runner \d of \d/);
  }, 30_000);

  it('a failed runner stays, with its reason and the way on, until Close', async () => {
    const now = { plan: undefined as Plan | undefined };
    const api = world(now);
    await startRemoval(api);
    await waitFor(() => expect(screen.getByText(/step 2 of 5/)).toBeTruthy(), {
      timeout: 5000,
    });
    now.plan = plan({
      state: 'failed',
      can_retry: true,
      can_stop: false,
      reason: 'GitHub did not answer in time.',
      steps: [
        step('wait', 'done'),
        step('unregister', 'failed', 'GitHub did not answer in time.'),
        step('stop', 'waiting'),
        step('files', 'waiting'),
        step('record', 'waiting'),
      ],
    });
    await waitFor(
      () =>
        expect(
          screen.getByText(
            /win-1 was not removed: Take win-1 off GitHub failed\. GitHub did not answer in time\./,
          ),
        ).toBeTruthy(),
      { timeout: 3000 },
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    // The pane can be changed again; the message stays until Close.
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: /How many, Windows/ })
        .disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByText(/was not removed/)).toBeNull());
  }, 30_000);

  it('Stop asks the controller to end after the step; the result says what went and what stayed', async () => {
    const now = { plan: undefined as Plan | undefined };
    const api = world(now).on('POST', '/api/v1/runners/:id/removal/stop', () => {
      now.plan = plan({ state: 'stopped', can_stop: false, can_retry: true });
      return now.plan;
    });
    await startRemoval(api);
    const stop = await screen.findByRole('button', { name: 'Stop' });
    fireEvent.click(stop);
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/runners/r1/removal/stop')).toBe(1),
    );
    await waitFor(() =>
      expect(
        screen.getByText(
          /Stopped\. 0 of 1 runner removed\. Removed: none\. Left untouched: win-1\./,
        ),
      ).toBeTruthy(),
    );
  }, 30_000);

  it('a finished job says what is gone and stays until Close', async () => {
    const now = { plan: undefined as Plan | undefined };
    await startRemoval(world(now));
    await waitFor(() => expect(screen.getByText(/step 2 of 5/)).toBeTruthy(), {
      timeout: 5000,
    });
    now.plan = plan({
      state: 'done',
      can_stop: false,
      record_gone: true,
      steps: ['wait', 'unregister', 'stop', 'files', 'record'].map((k) =>
        step(k as Schemas['RemovalStep']['kind'], 'done'),
      ),
    });
    await waitFor(
      () => expect(screen.getByText('1 runner removed: win-1.')).toBeTruthy(),
      {
        timeout: 3000,
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByText(/runner removed/)).toBeNull());
  }, 30_000);

  it('statusOf: running beats failed beats stopped beats done', () => {
    expect(statusOf([plan({ state: 'done' }), plan({ state: 'stopping' })])).toBe(
      'running',
    );
    expect(statusOf([plan({ state: 'failed' }), plan({ state: 'stopped' })])).toBe(
      'failed',
    );
    expect(statusOf([plan({ state: 'stopped' }), plan({ state: 'done' })])).toBe(
      'stopped',
    );
    expect(statusOf([plan({ state: 'done' })])).toBe('done');
  });
});
