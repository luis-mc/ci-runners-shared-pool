// CRSP514: the one repository wizard. Turn on: Pick, Review, Apply, Done (Review scans first and offers each fix;
// Done is never green while a fix is left). Turn off: Pick, Review, Apply, Done (Review names exactly what is
// removed; Done says where the jobs go). A stale plan keeps the choice; an old one is made again in place. The
// command log starts closed and never shows a variable's value.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TIMING } from '../../timing';
import {
  apiError,
  renderApp,
  repository,
  signedIn,
  type MockApi,
} from '../../testing/mock';
import type { Schemas } from '../../api/api';
import { mockPoolOn } from './poolReviewMock';
import {
  PLAN_FRESH_MINUTES,
  applyLine,
  offRemoved,
  plainPlan,
  planIsOld,
  heldTooLong,
  PLAN_FRESH_MS,
  sentence,
  staleWords,
} from './poolWizard';

afterEach(cleanup);
TIMING.planPollMs = 5;
TIMING.planFreshCheckMs = 20;

type Need = Schemas['RepositoryNeed'];
type Needs = Schemas['RepositoryNeeds'];
type Plan = Schemas['Plan'];
type Step = Plan['steps'][number];

const job = { workflow: '.github/workflows/ci.yml', job: 'build', line: 12 };
const staleNeed = {
  id: 'stale',
  status: 'needs_fix',
  os: 'linux',
  container: false,
  hosted: false,
  labels: ['self-hosted', 'linux', 'pool-main'],
  served_by: [],
  action: 'set_variable',
  jobs: [job],
  variable: 'CI_RUNS_ON',
  problem: 'CI_RUNS_ON asks for pool-main, which no runner has.',
  fix: {
    variable: 'CI_RUNS_ON',
    value: '["self-hosted","linux","crsp-home"]',
    runners: ['home-1'],
  },
} as Need;
const fixedNeed = {
  ...staleNeed,
  status: 'ready',
  action: 'none',
  labels: ['self-hosted', 'linux', 'crsp-home'],
  served_by: ['home-1'],
  problem: undefined,
  fix: undefined,
} as unknown as Need;
const needsOf = (items: Need[]): Needs => ({
  repository_id: 7,
  full_name: 'octo/app',
  status: items.every((n) => n.status === 'ready') ? 'ready' : 'needs_fix',
  scanned_at: '2026-12-02T09:00:00Z',
  actions_url: 'https://github.com/octo/app/actions',
  items,
});

const st = (over: Partial<Step>): Step => ({
  id: 's1',
  action: 'pool_on',
  text: 'Turn the pool on for octo/app',
  target: 'octo/app',
  repository_id: 7,
  needs_yes: false,
  state: 'planned',
  ...over,
});

const onSteps = (state: Step['state']): Step[] => [
  st({ id: 's1', state }),
  st({
    id: 's2',
    action: 'write_variable',
    target: 'CRSP_RUNS_ON_LINUX',
    text: 'Write variable CRSP_RUNS_ON_LINUX of octo/app = ["self-hosted","linux","crsp"]',
    state,
  }),
  st({
    id: 's3',
    action: 'sync_runners',
    text: 'Adjust the pool runners for octo/app',
    state,
  }),
];
const planOf = (
  state: Plan['state'],
  steps: Step[] = onSteps(state === 'done' ? 'done' : 'planned'),
  created = new Date().toISOString(),
): Plan => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: created,
  created_by: 'octo',
  steps,
});

const offSteps = (state: Step['state']): Step[] => [
  st({
    id: 's1',
    action: 'pool_off',
    text: 'Turn the pool off for octo/app. Its runners are removed after their running jobs end.',
    state,
  }),
  st({
    id: 's2',
    action: 'sync_runners',
    text: 'Adjust the pool runners for octo/app',
    state,
  }),
  ...['CRSP_RUNS_ON_LINUX', 'CRSP_RUNS_ON_WINDOWS', 'CRSP_RUNS_ON_WINDOWS_SMALL'].map(
    (v, i) =>
      st({
        id: `d${i}`,
        action: 'delete_variable',
        target: v,
        needs_yes: true,
        text:
          i === 0
            ? `Delete variable ${v} of octo/app. Workflows that read it will fail to start: ci.yml, nightly.yml.`
            : `Delete variable ${v} of octo/app. No workflow reads it.`,
        state,
      }),
  ),
];

/**
 * Octo/app with a stale CI_RUNS_ON; `fixed` says whether the fix ran. Turn on reads the pool-review, the pull request and the
 * test jobs (D651, D779, D800); Repair keeps the needs, so both are mocked.
 */
function onWorld(): MockApi & { fixed: () => boolean } {
  let current = needsOf([staleNeed]);
  const api = mockPoolOn(signedIn())
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: false })],
      stale: { stale: false },
    })
    .on('POST', '/api/v1/repository-plans', () => planOf('planned'))
    .on('POST', '/api/v1/repository-plans/:id/apply', () => planOf('done'))
    .on('GET', '/api/v1/repository-plans/:id', () => planOf('done'))
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/repositories/:id/needs', () => current)
    .on('POST', '/api/v1/repositories/:id/needs/scan', () => current)
    .on('POST', '/api/v1/repositories/:id/needs/:needId/fix', () => {
      current = needsOf([fixedNeed]);
      return {
        outcome: 'fixed',
        variable: 'CI_RUNS_ON',
        value: '["self-hosted","linux","crsp-home"]',
        restarted: 0,
        left: 0,
        needs: current,
      };
    });
  return Object.assign(api, { fixed: () => current.status === 'ready' });
}

const stepsBar = () => screen.getByRole('list', { name: 'Steps' });
const stepNames = () =>
  within(stepsBar())
    .getAllByRole('button')
    .map((b) => b.textContent?.replace(/^\S+\s/, ''));

describe('Turn on: Pick, Review, Apply, Done', () => {
  it('Review reads the pool-review of each repository, offers no fix and writes nothing (D651, D781)', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=on&repo=7');
    await screen.findByRole('heading', { name: 'Where the jobs run' });
    expect(stepNames()).toEqual(['Pick', 'Review', 'Apply', 'Done']);
    const table = await screen.findByRole('table', { name: 'Jobs by system' });
    expect(within(table).getByText('app')).toBeTruthy();
    expect(
      within(table).getByText(/a fresh container for each job, on build-1/),
    ).toBeTruthy();
    // No Needs table, no fix button, no scan: the one Review of every repository replaced them.
    expect(screen.queryByRole('table', { name: 'What octo/app needs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set CI_RUNS_ON' })).toBeNull();
    expect(screen.getByText('Nothing has changed yet.')).toBeTruthy();
    expect(api.count('GET', '/api/v1/repositories/7/pool-review')).toBeGreaterThan(0);
    expect(api.count('POST', '/api/v1/repositories/7/needs/scan')).toBe(0);
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(0);
    // Later steps cannot be pressed.
    for (const name of ['Apply', 'Done'])
      expect(
        within(stepsBar()).getByRole<HTMLButtonElement>('button', {
          name: new RegExp(name),
        }).disabled,
      ).toBe(true);
    // The details fold of the plan is part of the Review of Repair (below); Turn on's Review is the one table of where the jobs run.
    expect(screen.queryByText('Show the details')).toBeNull();
  });

  it('Repair: Review scans first, shows the fix as a button, and writes nothing', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=repair&repo=7');
    await screen.findByRole('heading', { name: 'What the pool will do' });
    expect(stepNames()).toEqual(['Pick', 'Review', 'Apply', 'Done']);
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    expect(within(table).getByText('Fixable')).toBeTruthy();
    expect(within(table).getByRole('button', { name: 'Set CI_RUNS_ON' })).toBeTruthy();
    expect(
      await screen.findByText(
        /^1 fix is left: Set CI_RUNS_ON in octo\/app\. Fix it here before you repair/,
      ),
    ).toBeTruthy();
    expect(screen.getByText('Nothing has changed yet.')).toBeTruthy();
    expect(api.count('POST', '/api/v1/repositories/7/needs/scan')).toBe(1);
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(0);
    for (const name of ['Apply', 'Done'])
      expect(
        within(stepsBar()).getByRole<HTMLButtonElement>('button', {
          name: new RegExp(name),
        }).disabled,
      ).toBe(true);
    fireEvent.click(screen.getByText('Show the details'));
    expect(screen.getByText('Save CRSP_RUNS_ON_LINUX')).toBeTruthy();
    expect(screen.queryByText(/\["self-hosted"/)).toBeNull();
  });

  it('Turn on: Done is the one sentence of the pool, with the pull request and the first job (D779, D800)', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=on&repo=7');
    const go = await screen.findByRole<HTMLButtonElement>('button', {
      name: /^Turn on 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    expect(await screen.findByText(/^The pool is on for 1 repository\./)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /^Pull requests/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'First job' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'What now?' })).toBeNull();
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(1);
  });

  it('Repair: a stale variable cannot reach a green Done before it is fixed', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=repair&repo=7');
    await screen.findByRole('table', { name: 'What octo/app needs' });
    const go = await screen.findByRole<HTMLButtonElement>('button', {
      name: /^Repair 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    const said = await screen.findByText(
      'The pool is on for octo/app, but its jobs cannot run yet. 1 fix is left: press its button below.',
    );
    expect(said.closest('[data-tone]')?.getAttribute('data-tone')).not.toBe('done');
    expect(screen.queryByText(/run on the pool now/)).toBeNull();
    expect(screen.getByText('using the pool, jobs wait for a fix')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Set CI_RUNS_ON' }));
    expect(
      await screen.findByText('The jobs of octo/app run on the pool now.'),
    ).toBeTruthy();
    expect(api.fixed()).toBe(true);
  });

  it('Repair: fixed at Review, Done is green at once', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=repair&repo=7');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    fireEvent.click(within(table).getByRole('button', { name: 'Set CI_RUNS_ON' }));
    expect(await within(table).findByText('Ready')).toBeTruthy();
    const go = screen.getByRole<HTMLButtonElement>('button', {
      name: /^Repair 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    const said = await screen.findByText('The jobs of octo/app run on the pool now.');
    expect(said.closest('[data-tone]')?.getAttribute('data-tone')).toBe('done');
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(1);
  });

  it('Apply says the step in hand with its time hint; the log starts closed and holds no value', () => {
    const p = planOf('applying', [
      st({ id: 's1', state: 'done' }),
      st({ id: 's2', action: 'sync_runners', state: 'running' }),
    ]);
    expect(applyLine(p, [{ id: 7, full_name: 'octo/app' }])).toBe(
      'Adjusting the pool runners for octo/app, about 25 s.',
    );
    const plain = plainPlan(planOf('planned'), [{ id: 7, full_name: 'octo/app' }]);
    expect(plain.steps.map((s) => s.text)).toEqual([
      'Turn the pool on: octo/app',
      'Save CRSP_RUNS_ON_LINUX: octo/app',
      'Adjust the pool runners: octo/app',
    ]);
    expect(JSON.stringify(plain.steps)).not.toContain('["self-hosted"');
  });

  it('the command log is closed while Apply runs', async () => {
    let reads = 0;
    const api = onWorld()
      .on(
        'POST',
        '/api/v1/repository-plans/:id/apply',
        () => new Promise(() => undefined),
      )
      .on('GET', '/api/v1/repository-plans/:id', () => {
        reads += 1;
        return planOf('applying', [
          st({ id: 's1', state: 'done' }),
          st({ id: 's3', action: 'sync_runners', state: 'running' }),
        ]);
      });
    renderApp(api, '/pool/repositories/change?to=on&repo=7');
    const go = await screen.findByRole<HTMLButtonElement>('button', {
      name: /^Turn on 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    expect(
      await screen.findByText('Adjusting the pool runners for octo/app, about 25 s.'),
    ).toBeTruthy();
    const logButton = await screen.findByRole('button', { name: 'Show log' });
    expect(logButton.getAttribute('aria-expanded')).toBe('false');
    expect(reads).toBeGreaterThan(0);
    // The button that started the work is busy and says so; Stop is there.
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    expect(screen.getAllByText(/Turning on 1 repository/).length).toBeGreaterThan(0);
  });
});

describe('Turn off: Pick, Review, Apply, Done', () => {
  function offWorld(apply?: () => unknown): MockApi {
    return signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', () =>
        planOf('planned', offSteps('planned')),
      )
      .on(
        'POST',
        '/api/v1/repository-plans/:id/apply',
        apply ?? (() => planOf('done', offSteps('done'))),
      )
      .on('GET', '/api/v1/repository-plans/:id', () => planOf('done', offSteps('done')));
  }

  it('Review names each variable it removes, why, and never says the settings stay', async () => {
    renderApp(offWorld(), '/pool/repositories/change?to=off&repo=7');
    const removed = (
      await screen.findByRole('heading', { name: 'What is removed' })
    ).closest('.ds-pane') as HTMLElement;
    expect(stepNames()).toEqual(['Pick', 'Review', 'Apply', 'Done']);
    const text = removed.textContent ?? '';
    for (const v of [
      'CRSP_RUNS_ON_LINUX',
      'CRSP_RUNS_ON_WINDOWS',
      'CRSP_RUNS_ON_WINDOWS_SMALL',
    ])
      expect(text).toContain(v);
    expect(text).toContain('They are removed so no job asks for a runner that is gone.');
    expect(text).toContain('CRSP_RUNS_ON_LINUX: read by ci.yml, nightly.yml.');
    expect(screen.queryByText(/stay as they are/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'What stays' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Where the jobs go' })).toBeTruthy();
  });

  it('Done says where the jobs go, what happens to a running job and to open pull request checks', async () => {
    renderApp(offWorld(), '/pool/repositories/change?to=off&repo=7');
    fireEvent.click(
      await screen.findByRole('button', { name: /^Turn off 1 repository/ }),
    );
    expect(await screen.findByText('The pool is off for octo/app.')).toBeTruthy();
    const next = screen
      .getByRole('heading', { name: 'Where the jobs go now' })
      .closest('.ds-pane') as HTMLElement;
    expect(within(next).getByText(/run on GitHub from now on/)).toBeTruthy();
    expect(within(next).getByText(/crsp stops nothing/)).toBeTruthy();
    expect(within(next).getByText(/Open pull request checks/)).toBeTruthy();
  });

  it('a plan that went stale says so with its age, and Try again keeps the choice', async () => {
    const made: unknown[] = [];
    const old = new Date(Date.now() - 4 * 60_000).toISOString();
    const api = offWorld(() =>
      apiError(409, 'conflict', 'the plan is out of date; make a new one'),
    )
      .on('POST', '/api/v1/repository-plans', (call: { body: unknown }) => {
        made.push(call.body);
        return planOf('planned', offSteps('planned'), old);
      })
      .on('GET', '/api/v1/repository-plans/:id', () =>
        planOf('stale', offSteps('planned'), old),
      );
    renderApp(api, '/pool/repositories/change?to=off&repo=7');
    fireEvent.click(
      await screen.findByRole('button', { name: /^Turn off 1 repository/ }),
    );
    expect(
      await screen.findByText(
        'Nothing was changed. The plan is 4 minutes old and the repositories changed since it was made. Press Try again for a new plan; your choice stays.',
      ),
    ).toBeTruthy();
    // Still at Review, never at Done, and no repository is tagged waiting.
    expect(
      within(stepsBar())
        .getByRole('button', { name: /Review/ })
        .getAttribute('aria-current'),
    ).toBe('step');
    expect(screen.queryByText('waiting')).toBeNull();
    expect(screen.queryByText(/out of date; make a new one/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(made).toHaveLength(2));
    expect(made[1]).toEqual(made[0]);
    expect(made[1]).toEqual({ changes: [{ repository_id: 7, pool: 'off' }] });
    await waitFor(() => expect(screen.queryByText(/^Nothing was changed\./)).toBeNull());
  });

  it(`a Review held over ${PLAN_FRESH_MINUTES} minutes is made again in place, the choice kept`, async () => {
    const made: unknown[] = [];
    const api = offWorld().on(
      'POST',
      '/api/v1/repository-plans',
      (call: { body: unknown }) => {
        made.push(call.body);
        return planOf('planned', offSteps('planned'));
      },
    );
    renderApp(api, '/pool/repositories/change?to=off&repo=7');
    await screen.findByRole('button', { name: /^Turn off 1 repository/ });
    expect(made).toHaveLength(1);
    // Only this page's clock moves: 11 minutes after the plan arrived.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 11 * 60_000);
      expect(
        await screen.findByText(
          'The plan was over 10 minutes old, so crsp read the repositories again. Your choice stays.',
        ),
      ).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
    expect(made).toHaveLength(2);
    expect(made[1]).toEqual(made[0]);
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(0);
  });

  it('a plan made by a controller whose clock is days behind is applied, never made again in a loop', async () => {
    const made: unknown[] = [];
    const api = offWorld().on(
      'POST',
      '/api/v1/repository-plans',
      (call: { body: unknown }) => {
        made.push(call.body);
        return planOf('planned', offSteps('planned'), '2020-01-01T00:00:00Z');
      },
    );
    renderApp(api, '/pool/repositories/change?to=off&repo=7');
    fireEvent.click(
      await screen.findByRole('button', { name: /^Turn off 1 repository/ }),
    );
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(1),
    );
    expect(made).toHaveLength(1);
    expect(heldTooLong(undefined, Date.now())).toBe(false);
    expect(heldTooLong(Date.now() - PLAN_FRESH_MS, Date.now())).toBe(true);
  });
});

describe('wizard states', () => {
  it('first run: Pick lists the repositories and Next waits for a tick', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', {
      items: [
        repository({ id: 7, pool_on: false }),
        repository({ id: 8, full_name: 'octo/two', name: 'two', pool_on: false }),
      ],
      stale: { stale: false },
    });
    renderApp(api, '/pool/repositories/turn-on');
    expect(
      await screen.findByRole('table', { name: 'Repositories to turn on' }),
    ).toBeTruthy();
    expect(stepNames()).toEqual(['Pick', 'Review', 'Apply', 'Done']);
    const next = screen.getByRole<HTMLButtonElement>('button', { name: 'Next' });
    expect(next.disabled).toBe(true);
    expect(screen.getByText('Tick the repositories to turn on.')).toBeTruthy();
  });

  it.each([
    ['on', /^The pool is on for 1 repository\./],
    ['repair', /run on the pool now|cannot run yet/],
  ] as const)(
    'paused (%s): lost touch while the plan runs, Continue reads it again',
    async (to, done) => {
      let fail = true;
      const api = onWorld().on('GET', '/api/v1/repository-plans/:id', () => {
        if (fail) {
          fail = false;
          return planOf('applying', onSteps('running'));
        }
        return Promise.reject(new TypeError('network'));
      });
      renderApp(api, `/pool/repositories/change?to=${to}&repo=7&plan=p1`);
      expect(await screen.findByText(/^Paused: crsp lost touch/)).toBeTruthy();
      api.on('GET', '/api/v1/repository-plans/:id', () => planOf('done'));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      expect(await screen.findByText(done)).toBeTruthy();
    },
  );

  it('stopped and failed say what was done and what is left, in full sentences', async () => {
    const stopped = planOf('stopped', [st({ id: 's1', state: 'skipped' })]);
    renderApp(
      onWorld().on('GET', '/api/v1/repository-plans/:id', stopped),
      '/pool/repositories/change?to=on&repo=7&plan=p1',
    );
    expect(
      await screen.findByText('Stopped. 0 of 1 repository done, 1 left.'),
    ).toBeTruthy();
    cleanup();
    const failed = planOf('failed', [
      st({ id: 's1', state: 'failed', error: 'github said no' }),
    ]);
    renderApp(
      onWorld().on('GET', '/api/v1/repository-plans/:id', failed),
      '/pool/repositories/change?to=on&repo=7&plan=p1',
    );
    expect(
      await screen.findByText(
        '1 repository failed. Github said no. 0 done, 0 left. Try again to repeat what failed.',
      ),
    ).toBeTruthy();
  });

  it('Turn on: done after reload reads the outcome again and says the one sentence of the pool (D779)', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=on&repo=7&plan=p1');
    expect(await screen.findByText(/^The pool is on for 1 repository\./)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'What now?' })).toBeNull();
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(0);
  });

  it('Repair: done after reload reads the outcome and the needs again', async () => {
    const api = onWorld();
    renderApp(api, '/pool/repositories/change?to=repair&repo=7&plan=p1');
    expect(
      await screen.findByText(
        'The pool is on for octo/app, but its jobs cannot run yet. 1 fix is left: press its button below.',
      ),
    ).toBeTruthy();
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(0);
  });
});

describe('words', () => {
  it('stale words, sentences and the age rule', () => {
    expect(staleWords(1)).toMatch(/^Nothing was changed\. The plan is 1 minute old/);
    expect(sentence('the plan is out of date; make a new one')).toBe(
      'The plan is out of date; make a new one.',
    );
    const now = Date.parse('2026-12-02T12:00:00Z');
    expect(planIsOld({ created_at: '2026-12-02T11:51:00Z' }, now)).toBe(false);
    expect(planIsOld({ created_at: '2026-12-02T11:50:00Z' }, now)).toBe(true);
    expect(planIsOld({ created_at: 'x' }, now)).toBe(false);
  });

  it('Turn off with nothing written says so, per repository', () => {
    const p = planOf('planned', offSteps('planned').slice(0, 2));
    expect(offRemoved(p, [{ id: 7, full_name: 'octo/app' }])).toContain(
      'No setting of octo/app is removed: crsp wrote none there.',
    );
  });
});
