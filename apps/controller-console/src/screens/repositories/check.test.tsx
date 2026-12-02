// CRSP506 (CRSP505, CRSP502): the Needs step of Turn on the pool. Each need of each repository turned on is a row:
// Ready, Fixable, Missing a runner, Not served or Can't tell. A stale runs-on variable is set with one press; a
// missing permission says what to grant and changes nothing; a missing runner opens Add runners prefilled and comes
// back here; What now links to the repository's Actions page.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import { renderApp, repository, signedIn, type MockApi } from '../../testing/mock';
import type { Schemas } from '../../api/api';
import { addRunnerAndBack, checkRow, fixWords, CHECK_WORDS } from './check';

afterEach(cleanup);

/** Next of the Needs step turns on once every repository's needs are read (CRSP512 B). */
async function pressNext() {
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(
      false,
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
}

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
  problem:
    'CI_RUNS_ON asks for pool-main, which no runner has. Set it to ["self-hosted","linux","crsp-home"], the labels of home-1.',
  fix: {
    variable: 'CI_RUNS_ON',
    value: '["self-hosted","linux","crsp-home"]',
    runners: ['home-1'],
  },
});
const missing = need({
  id: 'win',
  status: 'needs_runner',
  os: 'windows',
  arch: 'x64',
  labels: ['self-hosted', 'windows'],
  served_by: [],
  action: 'add_runner',
  problem: 'No Windows runner can take these jobs. Add one on box.',
  add_runner: { os: 'windows', machine_id: 'm1', count: 1, labels: [] },
});
const hosted = need({
  id: 'mac',
  status: 'not_served',
  hosted: true,
  os: 'macos',
  labels: ['macos-14'],
  served_by: [],
  action: 'hosted_fallback',
});
const unread = need({
  id: 'expr',
  status: 'needs_fix',
  os: undefined,
  labels: [],
  served_by: [],
  unresolved: '${{ needs.a.outputs.runner }}',
  action: 'change_workflow',
  problem: 'crsp could not tell which runner these jobs ask for.',
});

const needsOf = (items: Need[], over: Loose<Needs> = {}): Needs =>
  ({
    repository_id: 7,
    full_name: 'octo/app',
    status: 'needs_fix',
    scanned_at: '2026-11-14T09:00:00Z',
    actions_url: 'https://github.com/octo/app/actions',
    items,
    ...over,
  }) as Needs;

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

function world(n: Needs): MockApi {
  const r = repository({ pool_on: false });
  return signedIn()
    .on('GET', '/api/v1/github/repositories', { items: [r], stale: { stale: false } })
    .on('POST', '/api/v1/repository-plans', planOf('planned'))
    .on('POST', '/api/v1/repository-plans/:id/apply', planOf('done'))
    .on('GET', '/api/v1/repository-plans/:id', planOf('done'))
    .on('GET', '/api/v1/repositories/:id/needs', n)
    .on('GET', '/api/v1/runners', { items: [] });
}

async function toCheck(api: MockApi) {
  renderApp(api, '/setup/pool/turn-on?repo=7');
  await screen.findByRole('table', { name: 'Repositories to turn on' });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(await screen.findByRole('button', { name: /^Turn on 1 repository/ }));
  const pane = (await screen.findByRole('heading', { name: 'octo/app' })).closest(
    '.ds-pane',
  ) as HTMLElement;
  await within(pane).findByRole('table', { name: 'What octo/app needs' });
  return pane;
}

const rowOf = (pane: HTMLElement, text: RegExp) =>
  within(pane)
    .getAllByRole('row')
    .find((r) => text.test(r.textContent ?? '')) as HTMLElement;

describe('the words of a row', () => {
  it('names each row in plain words and never guesses an unread runs-on', () => {
    expect(CHECK_WORDS[checkRow(need())].word).toBe('Ready');
    expect(CHECK_WORDS[checkRow(stale)].word).toBe('Fixable');
    expect(CHECK_WORDS[checkRow(missing)].word).toBe('Missing a runner');
    expect(CHECK_WORDS[checkRow(hosted)].word).toBe('Not served');
    expect(CHECK_WORDS[checkRow(unread)].word).toBe("Can't tell");
  });

  it('opens Add runners prefilled and comes back to the Needs step', () => {
    expect(
      addRunnerAndBack(missing.add_runner!, '/setup/pool/turn-on?plan=p1&check=1'),
    ).toBe(
      '/setup/runners/add?os=windows&machine=m1&count=1&return=%2Fsetup%2Fpool%2Fturn-on%3Fplan%3Dp1%26check%3D1',
    );
  });

  it('says what the fix did', () => {
    const r = {
      outcome: 'fixed',
      variable: 'CI_RUNS_ON',
      value: '["a"]',
      restarted: 2,
      left: 0,
      needs: needsOf([]),
    } as Schemas['RepositoryNeedFixResult'];
    expect(fixWords(r)).toBe('CI_RUNS_ON is now ["a"]. 2 waiting runs started again.');
    expect(fixWords({ ...r, restarted: 0 })).toBe(
      'CI_RUNS_ON is now ["a"]. No run was waiting.',
    );
  });
});

describe('the Needs step', () => {
  it('shows one row per need with its status and next step, after the work', async () => {
    const pane = await toCheck(world(needsOf([need(), stale, missing, hosted, unread])));
    expect(
      within(rowOf(pane, /labels self-hosted, linux\.github/)).getByText('Ready'),
    ).toBeTruthy();
    const fix = rowOf(pane, /pool-main/);
    expect(within(fix).getByText('Fixable')).toBeTruthy();
    expect(within(fix).getByRole('button', { name: 'Set CI_RUNS_ON' })).toBeTruthy();
    const add = rowOf(pane, /Windows/);
    expect(within(add).getByText('Missing a runner')).toBeTruthy();
    expect(
      within(add).getByRole('button', { name: 'Add this runner' }).getAttribute('href'),
    ).toContain('return=%2Fsetup%2Fpool%2Fturn-on%3Fplan%3Dp1%26check%3D1');
    expect(within(rowOf(pane, /macos-14/)).getByText('Not served')).toBeTruthy();
    const cant = rowOf(pane, /Could not tell/);
    expect(within(cant).getByText("Can't tell")).toBeTruthy();
    // Done cannot be pressed from Needs; the step after it is later.
    const steps = screen.getByRole('list', { name: 'Steps' });
    expect(
      within(steps).getByRole<HTMLButtonElement>('button', { name: /Done/ }).disabled,
    ).toBe(true);
  });

  it('sets a stale variable with one press, says so, and the row turns Ready', async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((r) => (release = r));
    const api = world(needsOf([stale])).on(
      'POST',
      '/api/v1/repositories/:id/needs/:needId/fix',
      async () => {
        await held;
        return {
          outcome: 'fixed',
          variable: 'CI_RUNS_ON',
          value: '["self-hosted","linux","crsp-home"]',
          restarted: 1,
          left: 0,
          needs: needsOf(
            [need({ id: 'stale', labels: ['self-hosted', 'linux', 'crsp-home'] })],
            {
              status: 'ready',
            },
          ),
        };
      },
    );
    const pane = await toCheck(api);
    fireEvent.click(within(pane).getByRole('button', { name: 'Set CI_RUNS_ON' }));
    // While it runs the button is busy and says so.
    const busy = await within(pane).findByRole('button', { name: /Setting CI_RUNS_ON/ });
    expect(busy.getAttribute('aria-busy')).toBe('true');
    release();
    expect(
      await within(pane).findByText(
        'CI_RUNS_ON is now ["self-hosted","linux","crsp-home"]. 1 waiting run started again.',
      ),
    ).toBeTruthy();
    expect(
      within(pane).getByText('Every job of this repository has a runner.'),
    ).toBeTruthy();
    expect(within(pane).getByText('Ready')).toBeTruthy();
    expect(api.count('POST', '/api/v1/repositories/7/needs/stale/fix')).toBe(1);
  });

  it('without the Variables permission says what to grant and changes nothing', async () => {
    const api = world(needsOf([stale]))
      .on('POST', '/api/v1/repositories/:id/needs/:needId/fix', {
        outcome: 'needs_permission',
        variable: 'CI_RUNS_ON',
        value: '["self-hosted","linux","crsp-home"]',
        permission: 'actions_variables',
        restarted: 0,
        left: 0,
        needs: needsOf([stale]),
      })
      .on('GET', '/api/v1/github/grant', {
        ready: false,
        next: 'ask',
        missing: ['actions_variables'],
        steps: [
          { id: 'install', done: true, permissions: [] },
          {
            id: 'ask',
            done: false,
            permissions: ['actions_variables'],
            url: 'https://github.com/settings/apps/crsp/permissions',
          },
          { id: 'accept', done: false, permissions: ['actions_variables'] },
        ],
      });
    const pane = await toCheck(api);
    fireEvent.click(within(pane).getByRole('button', { name: 'Set CI_RUNS_ON' }));
    expect(
      await within(pane).findByText(/crsp may not change this repository's variables/),
    ).toBeTruthy();
    expect(within(pane).getByText('Fixable')).toBeTruthy();
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/github/grant')).toBeGreaterThan(0),
    );
  });

  it('comes back to Needs after a reload or from Add runners, and Next goes to Done with the Actions link', async () => {
    const api = world(needsOf([need()], { status: 'ready' })).on(
      'GET',
      '/api/v1/github/repositories',
      { items: [repository({ pool_on: true })], stale: { stale: false } },
    );
    renderApp(api, '/setup/pool/turn-on?plan=p1&check=1');
    await screen.findByRole('heading', { name: 'octo/app' });
    await screen.findByText('Every job of this repository has a runner.');
    await pressNext();
    expect(await screen.findByText(/The pool is on for /)).toBeTruthy();
    const what = (await screen.findByRole('heading', { name: 'What now?' })).closest(
      '.ds-pane',
    ) as HTMLElement;
    expect(
      (
        await within(what).findByRole('button', {
          name: 'Open its Actions page on GitHub',
        })
      ).getAttribute('href'),
    ).toBe('https://github.com/octo/app/actions');
  });
});
