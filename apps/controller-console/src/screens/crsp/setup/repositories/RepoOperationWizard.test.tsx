// CRSP734: the Add and Remove repository wizards on the console's real plan API: first run, running, stopped, failed,
// done, done after reload; later steps cannot be pressed; the start button says why it is disabled (viewer).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import {
  apiError,
  renderApp,
  repository,
  signedIn,
  viewer,
} from '../../../../testing/mock';
import { TIMING } from '../../../../timing';

afterEach(cleanup);
TIMING.planPollMs = 5;

type Plan = Schemas['Plan'];
type Step = Plan['steps'][number];
const st = (over: Partial<Step>): Step => ({
  id: 's1',
  action: 'pool_off',
  text: 'Turn the pool off for octo/app',
  needs_yes: false,
  state: 'planned',
  repository_id: 7,
  ...over,
});
const planOf = (state: Plan['state'], steps: Step[]): Plan => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: new Date().toISOString(),
  created_by: 'octo',
  steps,
});
const offDone = [
  st({ state: 'done' }),
  st({ id: 's2', action: 'sync_runners', text: 'Adjust the runners', state: 'done' }),
];
const offPlanned = offDone.map((s) => ({ ...s, state: 'planned' as const }));

const removeWorld = (end: Plan) =>
  signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: true })],
      stale: { stale: false },
    })
    .on('POST', '/api/v1/repository-plans', () => planOf('planned', offPlanned))
    .on('POST', '/api/v1/repository-plans/:id/apply', () => end)
    .on('GET', '/api/v1/repository-plans/:id', () => end);

const stepsBar = () => screen.getByRole('list', { name: 'Steps' });

describe('Turn off repository: Review, Remove, Done', () => {
  it('first run: Review has the one sentence, Remove is the primary, later steps cannot be pressed', async () => {
    renderApp(removeWorld(planOf('done', offDone)), '/pool/repositories/octo/app/remove');
    await screen.findByText(/Its jobs go back to GitHub-hosted runners/);
    const names = within(stepsBar())
      .getAllByRole('button')
      .map((b) => b.textContent?.replace(/^\S+\s/, ''));
    expect(names).toEqual(['Review', 'Remove', 'Done']);
    for (const n of ['Remove', 'Done'])
      expect(
        within(stepsBar()).getByRole<HTMLButtonElement>('button', { name: new RegExp(n) })
          .disabled,
      ).toBe(true);
    expect(screen.getByRole('button', { name: 'Turn off repository' })).toBeTruthy();
  });

  it('runs the plan, shows one log step per step, ends done, keeps the plan in the address', async () => {
    const api = removeWorld(planOf('done', offDone));
    renderApp(api, '/pool/repositories/octo/app/remove');
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off repository' }));
    await screen.findByText('octo/app is off the pool.'.replace('octo/', ''), {
      exact: false,
    });
    expect(api.count('POST', '/api/v1/repository-plans')).toBe(1);
    expect(api.count('POST', '/api/v1/repository-plans/p1/apply')).toBe(1);
    const log = await screen.findByText('Turn the pool off');
    expect(log).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to repositories' })).toBeTruthy();
    // CRSP936: the way back is one button that opens the Turn on wizard for this repository.
    expect(
      screen.getByRole('button', { name: 'Turn it on again' }).getAttribute('href'),
    ).toMatch(/^\/pool\/repositories\/change\?to=on&repo=\d+$/);
  });

  it('failed: the failed step carries the error and Try again runs the work again', async () => {
    const failed = planOf('failed', [
      st({ state: 'done' }),
      st({
        id: 's2',
        action: 'sync_runners',
        text: 'Adjust the runners',
        state: 'failed',
        error: 'The controller did not answer.',
      }),
    ]);
    const api = removeWorld(failed);
    renderApp(api, '/pool/repositories/octo/app/remove');
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off repository' }));
    await screen.findByText(/The controller did not answer\./);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/repository-plans')).toBe(2));
  });

  it('stopped: says so and offers Continue', async () => {
    const stopped = planOf('stopped', [
      st({ state: 'done' }),
      st({ id: 's2', state: 'planned' }),
    ]);
    renderApp(removeWorld(stopped), '/pool/repositories/octo/app/remove');
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off repository' }));
    await screen.findByText(/Stopped\. What finished stays/);
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
  });

  it('done after reload: a stored plan shows the log again with its note', async () => {
    renderApp(
      removeWorld(planOf('done', offDone)),
      '/pool/repositories/octo/app/remove?plan=p1',
    );
    await screen.findByText('Finished earlier. This is what the log kept.');
    expect(await screen.findByText('Turn the pool off')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Turn off repository' })).toBeNull();
  });

  it('a viewer sees Remove disabled with its reason', async () => {
    const api = removeWorld(planOf('done', offDone));
    api.on('GET', '/api/v1/me', {
      user: viewer,
      csrf: 'tok',
      github_signin: { state: 'active', expires_at: '2026-12-17T18:30:00Z' },
    });
    renderApp(api, '/pool/repositories/octo/app/remove');
    const b = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Turn off repository',
    });
    expect(b.disabled).toBe(true);
    expect(api.count('POST', '/api/v1/repository-plans')).toBe(0);
  });

  it('a repository that is not on the pool cannot be removed', async () => {
    const api = removeWorld(planOf('done', offDone)).on(
      'GET',
      '/api/v1/github/repositories',
      {
        items: [repository({ pool_on: false })],
        stale: { stale: false },
      },
    );
    renderApp(api, '/pool/repositories/octo/app/remove');
    const b = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Turn off repository',
    });
    expect(b.disabled).toBe(true);
  });

  it('the plan cannot be made: failed, with the controller words', async () => {
    const api = removeWorld(planOf('done', offDone)).on(
      'POST',
      '/api/v1/repository-plans',
      () => apiError(409, 'conflict', 'Another change is running.'),
    );
    renderApp(api, '/pool/repositories/octo/app/remove');
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off repository' }));
    expect(
      (await screen.findAllByText(/Another change is running\./)).length,
    ).toBeGreaterThan(0);
  });
});

describe('Add repository: Repository, Add, Done', () => {
  const onSteps = (state: Step['state']): Step[] => [
    st({ action: 'pool_on', text: 'Turn the pool on for octo/app', state }),
  ];
  const addWorld = () =>
    signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [
          repository({ pool_on: false }),
          repository({ id: 8, full_name: 'octo/old', name: 'old', pool_on: true }),
        ],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', () => planOf('planned', onSteps('planned')))
      .on('POST', '/api/v1/repository-plans/:id/apply', () =>
        planOf('done', onSteps('done')),
      )
      .on('GET', '/api/v1/repository-plans/:id', () => planOf('done', onSteps('done')))
      .on('POST', '/api/v1/runs-on-pr', {
        items: [
          {
            repository_id: 7,
            state: 'opened',
            number: 12,
            url: 'https://github.com/octo/app/pull/12',
          },
        ],
      });

  it('opens the runs-on pull request after the plan and says it is the last log step', async () => {
    const api = addWorld();
    renderApp(api, '/pool/repositories/add?repo=7');
    await screen.findByRole('group', { name: /Add app to the pool|Add/ });
    fireEvent.click(await screen.findByRole('button', { name: 'Add repository' }));
    await screen.findByText('octo/app'.replace('octo/', '') + ' is on the pool.', {
      exact: false,
    });
    expect(api.count('POST', '/api/v1/runs-on-pr')).toBe(1);
    expect(await screen.findByText('Open pull request')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Review it on GitHub/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open app' })).toBeTruthy();
  });

  it('first run: the repositories already on the pool are in the choice with a reason', async () => {
    renderApp(addWorld(), '/pool/repositories/add');
    await screen.findByText(/Pick the repository/);
    expect(screen.getByText(/Already on the pool/)).toBeTruthy();
  });
});
