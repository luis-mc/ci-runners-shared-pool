// CRSP512: one Needs part that always has a way forward. Every action kind the controller can send has a button
// (the list comes from the contract enum), Change pool gets the Needs step before Done, Done and "What now?" wait for
// an open fix, the State pane counts every variable a need names, and the Switch to crsp runners pane moves up when
// a need asks for it.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import {
  renderApp as baseRenderApp,
  repository,
  signedIn,
  type MockApi,
} from '../../testing/mock';
import type { Schemas } from '../../api/api';
import { NEXT_STEP, leftWords, openFix } from './check';
import { mockPoolOn, poolReview } from './poolReviewMock';
import { needVariables, variableStatus } from './Repositories';

// LOOK94: Terminal lists one row per job; this file tests the list of runs the other layouts keep.
const renderApp: typeof baseRenderApp = (api, path, opts = {}) =>
  baseRenderApp(api, path, { layout: 'neon', ...opts });

afterEach(cleanup);
TIMING.planPollMs = 5;

type Need = Schemas['RepositoryNeed'];
type Needs = Schemas['RepositoryNeeds'];
type Loose<T> = { [K in keyof T]?: T[K] | undefined };

const job = { workflow: '.github/workflows/ci.yml', job: 'build', line: 12 };
const need = (over: Loose<Need> = {}): Need =>
  ({
    id: 'n1',
    status: 'ready',
    os: 'linux',
    container: false,
    hosted: false,
    labels: ['self-hosted', 'linux'],
    served_by: ['home-1'],
    action: 'none',
    jobs: [job],
    ...over,
  }) as Need;

const stale = need({
  id: 'stale',
  status: 'needs_fix',
  action: 'set_variable',
  labels: ['self-hosted', 'linux', 'pool-main'],
  served_by: [],
  variable: 'CI_RUNS_ON',
  problem: 'CI_RUNS_ON asks for pool-main, which no runner has.',
  fix: {
    variable: 'CI_RUNS_ON',
    value: '["self-hosted","linux","crsp-home"]',
    runners: ['home-1'],
  },
});
const fixed = need({
  id: 'stale',
  variable: 'CI_RUNS_ON',
  labels: ['self-hosted', 'linux', 'crsp-home'],
});

const needsOf = (items: Need[], over: Loose<Needs> = {}): Needs =>
  ({
    repository_id: 7,
    full_name: 'octo/app',
    status: items.every((n) => n.status === 'ready') ? 'ready' : 'needs_fix',
    scanned_at: '2026-11-14T09:00:00Z',
    actions_url: 'https://github.com/octo/app/actions',
    items,
    ...over,
  }) as Needs;

/** The action kinds of RepositoryNeed in the contract, read from the source of the generated types. */
function contractActions(): string[] {
  const here = dirname(fileURLToPath(import.meta.url));
  const yaml = readFileSync(
    resolve(here, '../../../../../packages/contract/openapi.yaml'),
    'utf8',
  );
  const at = yaml.indexOf('\n    RepositoryNeed:\n');
  const block = yaml.slice(at, yaml.indexOf('\n    RepositoryNeeds:\n', at));
  const action = block.slice(block.indexOf('\n        action:\n'));
  const list = /enum:\s*\[([^\]]*)\]/.exec(action)?.[1] ?? '';
  return list
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

const planOf = (state: string) => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: 'x',
  created_by: 'octo',
  steps: [
    {
      id: 's1',
      action: 'pool_on',
      text: 'Turn on octo/app',
      target: 'octo/app',
      repository_id: 7,
      needs_yes: false,
      state: state === 'done' ? 'done' : 'planned',
    },
  ],
});

describe('every action kind has a next step', () => {
  it('the list of next steps covers every action kind of the contract', () => {
    const kinds = contractActions();
    expect(kinds.length).toBeGreaterThanOrEqual(8);
    expect(kinds).toContain('set_variable');
    expect(Object.keys(NEXT_STEP).sort()).toEqual([...kinds].sort());
  });

  it('a row that is not ready shows a button for each kind, never a blank cell', async () => {
    const kinds = contractActions();
    const items = kinds.map((k, i) =>
      need({
        id: `k${i}`,
        status: k === 'add_runner' || k === 'add_machine' ? 'needs_runner' : 'needs_fix',
        action: k as Need['action'],
        labels: ['self-hosted', `kind-${k}`],
        served_by: [],
        ...(k === 'set_variable' ? { variable: 'CI_RUNS_ON', fix: stale.fix } : {}),
        ...(k === 'add_layer' || k === 'rebuild_for_layer'
          ? {
              layer: {
                id: 'browsers',
                title: `kind-${k}`,
                route: k === 'add_layer' ? 'files' : 'image',
                state: 'off',
                detected_by: [],
              },
            }
          : {}),
        ...(k === 'add_runner'
          ? { add_runner: { os: 'linux', count: 1, labels: [] } }
          : {}),
      }),
    );
    const api = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/repositories/:id/needs', needsOf(items));
    renderApp(api, '/pool/repositories/octo/app?tab=jobs');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    for (const [i, k] of kinds.entries()) {
      const row = within(table)
        .getAllByRole('row')
        .find((r) => r.textContent?.includes(`kind-${k}`)) as HTMLElement;
      expect(row, k).toBeTruthy();
      const word = NEXT_STEP[k as Need['action']](items[i]!);
      // D781: crsp places the runner itself, so that row says so and has no button.
      if (k === 'add_runner') {
        expect(within(row).queryByRole('button'), k).toBeNull();
        expect(
          within(row).getByText(/crsp places a runner for this job itself/),
          k,
        ).toBeTruthy();
      } else expect(within(row).getByRole('button', { name: word }), k).toBeTruthy();
    }
  });

  it('the repository page shows Set CI_RUNS_ON, the cell the owner saw empty', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
      .on('GET', '/api/v1/repositories/:id/needs', needsOf([stale]))
      .on('GET', '/api/v1/repositories/:id/stuck-runs', {
        repository: 'octo/app',
        runs: [],
        limit_hours: 24,
      })
      .on('POST', '/api/v1/repositories/:id/needs/:needId/fix', {
        outcome: 'fixed',
        variable: 'CI_RUNS_ON',
        value: '["self-hosted","linux","crsp-home"]',
        needs: needsOf([fixed]),
      });
    renderApp(api, '/pool/repositories/octo/app?tab=jobs');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    fireEvent.click(within(table).getByRole('button', { name: 'Set CI_RUNS_ON' }));
    expect(
      await screen.findByText('CI_RUNS_ON is now ["self-hosted","linux","crsp-home"].'),
    ).toBeTruthy();
    expect(api.count('POST', '/api/v1/repositories/7/needs/stale/fix')).toBe(1);
  });

  it('says what is left in one sentence', () => {
    expect(leftWords([])).toBeUndefined();
    expect(leftWords([{ fullName: 'octo/app', need: stale }])).toBe(
      '1 fix is left: Set CI_RUNS_ON in octo/app.',
    );
    expect(
      leftWords([
        { fullName: 'octo/app', need: stale },
        { fullName: 'octo/two', need: stale },
      ]),
    ).toBe('2 fixes are left. Next: Set CI_RUNS_ON in octo/app.');
    expect(openFix(stale)).toBe(true);
    expect(openFix(need({ status: 'not_served' }))).toBe(false);
  });
});

// D651: Turn on has one Review of where the jobs run (PoolOnReview.test.tsx); the Needs step before Apply stays under Repair.
describe('Change pool: the Review step before Apply (CRSP514)', () => {
  function world(): MockApi {
    let current = needsOf([stale]);
    return mockPoolOn(signedIn())
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: false })],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', planOf('planned'))
      .on('POST', '/api/v1/repository-plans/:id/apply', planOf('done'))
      .on('GET', '/api/v1/repository-plans/:id', planOf('done'))
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/repositories/:id/needs', () => current)
      .on('GET', '/api/v1/repositories/:id/stuck-runs', {
        repository: 'octo/app',
        runs: [],
        limit_hours: 24,
      })
      .on('POST', '/api/v1/repositories/:id/needs/:needId/fix', () => {
        current = needsOf([fixed]);
        return {
          outcome: 'fixed',
          variable: 'CI_RUNS_ON',
          value: '["self-hosted","linux","crsp-home"]',
          needs: current,
        };
      });
  }

  it('repairs a repository with a stale CI_RUNS_ON: Fixable, Set CI_RUNS_ON, Ready at Review, and Done is green', async () => {
    const api = world().on('POST', '/api/v1/repositories/:id/needs/scan', () =>
      needsOf([stale]),
    );
    renderApp(api, '/pool/repositories/change?to=repair&repo=7');
    const steps = await screen.findByRole('list', { name: 'Steps' });
    expect(within(steps).getByRole('button', { name: /Review/ })).toBeTruthy();
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    expect(within(table).getByText('Fixable')).toBeTruthy();
    // Nothing is written at Review, and Done is not shown.
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(0);
    expect(screen.queryByText(/run on the pool now/)).toBeNull();
    fireEvent.click(within(table).getByRole('button', { name: 'Set CI_RUNS_ON' }));
    expect(await within(table).findByText('Ready')).toBeTruthy();
    const go = screen.getByRole<HTMLButtonElement>('button', {
      name: /^Repair 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    expect(
      await screen.findByText('The jobs of octo/app run on the pool now.'),
    ).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'What now?' })).toBeTruthy();
  });

  it('Turn on says a hosted-only repository changes nothing yet: its jobs stay on GitHub until the switch pull request is merged (CRSP630, D651)', async () => {
    const api = mockPoolOn(signedIn(), {
      review: (id, full) =>
        poolReview(id, full, {
          items: [{ id: 'h1', kind: 'hosted_label', jobs: 2, label: 'ubuntu-latest' }],
        }),
    })
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: false })],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', planOf('planned'));
    renderApp(api, '/pool/repositories/change?to=on&repo=7');
    expect(
      await screen.findByText(
        'app: 2 jobs name ubuntu-latest, so they stay on GitHub until the switch pull request is merged.',
      ),
    ).toBeTruthy();
    // The per-repository scan, as if the pool were on, is gone from Turn on: the one Review reads the pool-review.
    expect(api.calls.some((c) => c.path === '/api/v1/repositories/7/needs/scan')).toBe(
      false,
    );
    expect(api.count('GET', '/api/v1/repositories/7/pool-review')).toBeGreaterThan(0);
  });

  it('Turn on: a reload of a finished plan opens Done; an old Needs address opens Done too (D779)', async () => {
    renderApp(world(), '/pool/repositories/change?to=on&repo=7&plan=p1');
    expect(await screen.findByText(/^The pool is on for 1 repository\./)).toBeTruthy();
    cleanup();
    renderApp(world(), '/pool/repositories/change?to=on&repo=7&plan=p1&at=done');
    expect(await screen.findByText(/^The pool is on for 1 repository\./)).toBeTruthy();
  });

  it('Repair: a reload of a finished plan opens Done; an old Needs address opens Done too', async () => {
    renderApp(world(), '/pool/repositories/change?to=repair&repo=7&plan=p1');
    expect(
      await screen.findByText(
        /^The pool is on for octo\/app, but its jobs cannot run yet\./,
      ),
    ).toBeTruthy();
    cleanup();
    renderApp(world(), '/pool/repositories/change?to=repair&repo=7&plan=p1&at=done');
    expect(
      await screen.findByText(
        /^The pool is on for octo\/app, but its jobs cannot run yet\./,
      ),
    ).toBeTruthy();
  });

  it('Turn off has Review too, with its own panes', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', planOf('planned'))
      .on('POST', '/api/v1/repository-plans/:id/apply', planOf('done'))
      .on('GET', '/api/v1/repository-plans/:id', planOf('done'));
    renderApp(api, '/pool/repositories/change?to=off&repo=7');
    const steps = await screen.findByRole('list', { name: 'Steps' });
    expect(within(steps).queryByRole('button', { name: /Check/ })).toBeNull();
    expect(within(steps).getByRole('button', { name: /Review/ })).toBeTruthy();
  });
});

describe('"What now?" with an open fix', () => {
  it('shows no runner and label ticks, says the repository waits, and offers the same button and Scan again', async () => {
    let current = needsOf([stale]);
    const api = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/repository-plans/:id', planOf('done'))
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/repositories/:id/needs', () => current)
      .on('POST', '/api/v1/repositories/:id/needs/scan', () => {
        current = needsOf([fixed]);
        return current;
      });
    // A reload of Done (the needs went stale after Done was reached).
    renderApp(api, '/pool/repositories/change?to=repair&repo=7&plan=p1');
    const what = (await screen.findByRole('heading', { name: 'What now?' })).closest(
      '.ds-pane',
    ) as HTMLElement;
    expect(
      await within(what).findByText(
        'octo/app waits for a fix before its jobs can start. A push now gives a run that never starts.',
      ),
    ).toBeTruthy();
    expect(within(what).queryByText('Runner')).toBeNull();
    expect(within(what).queryByText('Labels')).toBeNull();
    expect(within(what).queryByText(/^Push a commit/)).toBeNull();
    expect(
      await within(what).findByRole('button', { name: 'Set CI_RUNS_ON' }),
    ).toBeTruthy();
    fireEvent.click(within(what).getByRole('button', { name: 'Scan again' }));
    expect(await within(what).findByText('Labels')).toBeTruthy();
    expect(within(what).getByText(/^Push a commit/)).toBeTruthy();
  });
});

describe('routing facts and the Switch pane', () => {
  it('Variables counts every variable a need names, CI_RUNS_ON included', async () => {
    const r = repository({ pool_on: true });
    expect(variableStatus(r).word).toBe('variables ok');
    expect(variableStatus(r, needsOf([stale]))).toEqual({
      kind: 'failed',
      word: 'wrong variable',
    });
    expect(variableStatus(r, needsOf([fixed])).word).toBe('variables ok');
    expect(needVariables(needsOf([stale]))).toEqual([
      { name: 'CI_RUNS_ON', wrong: true },
    ]);

    const api = signedIn()
      .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
      .on('GET', '/api/v1/repositories/:id', r)
      .on('GET', '/api/v1/repositories/:id/needs', needsOf([stale]));
    // D726, D816: the routing facts are the Facts of the About tab.
    renderApp(api, '/pool/repositories/octo/app?tab=about');
    const state = (await screen.findByRole('heading', { name: 'Facts' })).closest(
      '.ds-pane',
    ) as HTMLElement;
    expect(await within(state).findByText('wrong variable')).toBeTruthy();
    expect(within(state).getByText('CI_RUNS_ON')).toBeTruthy();
  });

  it('shows Switch to crsp runners as the step after the needs, and says why, when a need asks for it (D726)', async () => {
    const r = repository({ pool_on: true });
    const hard = need({
      id: 'hard',
      status: 'needs_fix',
      action: 'change_workflow',
      labels: ['self-hosted', 'big-box'],
      served_by: [],
      problem: 'The workflow names big-box in runs-on.',
    });
    const api = signedIn()
      .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
      .on('GET', '/api/v1/repositories/:id', r)
      .on('GET', '/api/v1/repositories/:id/needs', needsOf([hard]));
    renderApp(api, '/pool/repositories/octo/app?tab=steps');
    const panes = await waitFor(() => {
      const all = screen.getAllByRole('heading', { name: 'Switch to crsp runners' });
      expect(all).toHaveLength(1);
      return all;
    });
    const sw = panes[0]!.closest('.ds-pane') as HTMLElement;
    // Switch is the third step of the Setup steps tab (it no longer sits under the needs table, which is on the Jobs tab).
    expect(
      screen.getByRole('heading', { name: '3. Switch to crsp runners' }),
    ).toBeTruthy();
    // The anchor is on the one pane inside the step, never twice.
    expect(sw.id).toBe('runs-on-pr');
    expect(document.querySelectorAll('#runs-on-pr')).toHaveLength(1);
    expect(within(sw).getByText(/name runner labels in runs-on/)).toBeTruthy();
  });
});
