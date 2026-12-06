// CRSP340: the Turn on, Turn off and Repair wizard shows each step as a command and its result in the Terminal.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import { MockApi, renderApp, repository, signedIn } from '../../testing/mock';
import { groupsOf } from './PoolGroups';

afterEach(cleanup);

TIMING.planPollMs = 5;

const step = (state: string) => ({
  id: 's1',
  action: 'pool_off',
  text: 'Remove the variable from octo/live',
  target: 'octo/live',
  needs_yes: false,
  state,
});
const plan = (state: string, s: string) => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: 'x',
  created_by: 'octo',
  steps: [step(s)],
});
const live = repository({ id: 9, full_name: 'octo/live', name: 'live', pool_on: true });

function api(): MockApi {
  return signedIn()
    .on('GET', '/api/v1/github/repositories', { items: [live], stale: { stale: false } })
    .on('POST', '/api/v1/repository-plans', plan('planned', 'planned'))
    .on('POST', '/api/v1/repository-plans/:id/apply', plan('applying', 'running'))
    .on('GET', '/api/v1/repository-plans/:id', plan('done', 'done'));
}

describe('Change pool wizard', () => {
  it('reviews, runs and shows the command and its result in the terminal', async () => {
    renderApp(api(), '/setup/repositories/change?to=off&repo=9');
    expect(await screen.findByRole('heading', { name: 'What is removed' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Turn off 1 repository/ }));
    // The log says the step in plain words (CRSP514), never the server's raw line.
    expect((await screen.findAllByText(/\$ Turn the pool off/)).length).toBeGreaterThan(
      0,
    );
    await waitFor(() =>
      expect(screen.getByText('The pool is off for octo/live.')).toBeTruthy(),
    );
  });

  it('repair asks the controller to repair and shows its steps (CRSP388)', async () => {
    const bodies: unknown[] = [];
    const write = {
      id: 's1',
      action: 'write_variable',
      text: 'Write variable CRSP_RUNS_ON_LINUX of octo/live = ["self-hosted","linux"] (it is missing)',
      target: 'CRSP_RUNS_ON_LINUX',
      needs_yes: false,
      state: 'planned',
    };
    const planned = { ...plan('planned', 'planned'), steps: [write] };
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [live],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', (req: { body?: unknown }) => {
        bodies.push(req.body);
        return planned;
      });
    renderApp(mock, '/setup/repositories/change?to=repair&repo=9');
    expect(
      await screen.findByRole('heading', { name: 'What the pool will do' }),
    ).toBeTruthy();
    expect(screen.getByText(/^crsp will repair 1 repository\./)).toBeTruthy();
    expect(bodies[0]).toEqual({ changes: [{ repository_id: 9, pool: 'repair' }] });
  });

  it('repair with nothing different finishes Done with a plain line, never waiting (CRSP388)', async () => {
    const done = { ...plan('done', 'done'), steps: [] };
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [live],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', done)
      .on('GET', '/api/v1/repositories/:id/needs', {
        repository_id: 9,
        full_name: 'octo/live',
        status: 'ready',
        items: [],
      });
    renderApp(mock, '/setup/repositories/change?to=repair&repo=9');
    // Nothing to apply: Done at once (CRSP514), with What now? reading the needs.
    expect(
      await screen.findByText('Nothing to repair: the variables are already right.'),
    ).toBeTruthy();
    expect(screen.queryByText(/Nothing more was changed/)).toBeNull();
    expect(screen.queryByText('waiting')).toBeNull();
    expect(screen.getByText('using the pool')).toBeTruthy();
  });

  it('says so when no repository was chosen', async () => {
    renderApp(api(), '/setup/repositories/change?to=on');
    expect(await screen.findByText(/No repository was chosen/)).toBeTruthy();
    // CRSP412 (UX-4): the primary is off and says what to do.
    const b = screen.getByRole<HTMLButtonElement>('button', { name: /^Turn on/ });
    expect(b.disabled).toBe(true);
    expect(screen.getByText('Tick the repositories in Pool setup first.')).toBeTruthy();
  });
});

// CRSP405: the plan is read while it applies, so the bars move one step at a time.
const R1 = repository({ id: 1, full_name: 'octo/one', name: 'one', pool_on: true });
const R2 = repository({ id: 2, full_name: 'octo/two', name: 'two', pool_on: true });
const mk = (id: string, repo: number, name: string, state: string, error?: string) => ({
  id,
  action: 'pool_off',
  text: `${name} step ${id}`,
  target: name,
  repository_id: repo,
  needs_yes: false,
  state,
  ...(error ? { error } : {}),
});
const tw = (state: string, states: string[]) => ({
  id: 'p2',
  area: 'repositories',
  state,
  created_at: 'x',
  created_by: 'octo',
  steps: [
    mk('s1', 1, 'octo/one', states[0] ?? 'planned'),
    mk('s2', 1, 'octo/one', states[1] ?? 'planned'),
    mk('s3', 2, 'octo/two', states[2] ?? 'planned'),
    mk('s4', 2, 'octo/two', states[3] ?? 'planned'),
  ],
});
/** The word of one repository's row in the wizard's progress list. */
const row = (name: string) =>
  within(screen.getByRole('list', { name: 'Progress' }))
    .getAllByRole('listitem')
    .find((li) => li.textContent?.includes(name))?.textContent ?? '';

describe('Change pool progress (CRSP405)', () => {
  it('fills the bars step by step and says waiting only for a repository not started', async () => {
    const frames = [
      tw('applying', ['done', 'running']),
      tw('applying', ['done', 'done', 'running']),
      tw('done', ['done', 'done', 'done', 'done']),
    ];
    let read = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [R1, R2],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', tw('planned', []))
      .on('POST', '/api/v1/repository-plans/:id/apply', async () => {
        await gate;
        return frames[2];
      })
      .on('GET', '/api/v1/repository-plans/:id', () => {
        const f = frames[Math.min(read, frames.length - 1)];
        read += 1;
        return f;
      });
    TIMING.planPollMs = 60;
    renderApp(mock, '/setup/repositories/change?to=off&repo=1&repo=2');
    fireEvent.click(
      await screen.findByRole('button', { name: /^Turn off 2 repositories/ }),
    );
    // First read: octo/one is at step 2 of 2 (one done), octo/two has not started.
    await waitFor(() => {
      expect(row('octo/one')).toContain('working');
      expect(row('octo/two')).toContain('waiting');
      expect(
        screen.getByText('Turning the pool off for octo/one, about 1 s.'),
      ).toBeTruthy();
    });
    await waitFor(() => expect(row('octo/one')).toContain('done'));
    release();
    await waitFor(() =>
      expect(screen.getByText('The pool is off for 2 repositories.')).toBeTruthy(),
    );
    TIMING.planPollMs = 5;
  });

  it('shows the step in hand after a reload, and goes on to Done', async () => {
    let read = 0;
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [R1, R2],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/repository-plans/:id', () => {
        read += 1;
        return read < 3
          ? tw('applying', ['done', 'done', 'done', 'running'])
          : tw('done', ['done', 'done', 'done', 'done']);
      });
    renderApp(mock, '/setup/repositories/change?to=off&repo=1&repo=2&plan=p2');
    expect(
      await screen.findByText('Turning the pool off for octo/two, about 1 s.'),
    ).toBeTruthy();
    expect(row('octo/two')).toContain('working');
    expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByText('The pool is off for 2 repositories.')).toBeTruthy(),
    );
  });

  it('names the step that failed, with its error', async () => {
    const failed = {
      ...tw('failed', ['done']),
      steps: [
        mk('s1', 1, 'octo/one', 'done'),
        mk('s2', 1, 'octo/one', 'failed', 'GitHub refused: a permission is missing'),
        mk('s3', 2, 'octo/two', 'skipped'),
        mk('s4', 2, 'octo/two', 'skipped'),
      ],
    };
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: [R1, R2],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/repository-plans/:id', failed);
    renderApp(mock, '/setup/repositories/change?to=off&repo=1&repo=2&plan=p2');
    expect(
      await screen.findByText(
        '1 repository failed. GitHub refused: a permission is missing. 0 done, 1 left. Try again to repeat what failed.',
      ),
    ).toBeTruthy();
    expect(row('octo/two')).toContain('waiting');
  });
});

describe('groupsOf', () => {
  it('splits by pool and by a broken variable', () => {
    const a = repository({ id: 1, pool_on: true });
    const b = repository({ id: 2, pool_on: true });
    const c = repository({ id: 3, pool_on: false });
    const g = groupsOf([a, b, c], (r) => r.id === 2);
    expect(g.good.map((r) => r.id)).toEqual([1]);
    expect(g.bad.map((r) => r.id)).toEqual([2]);
    expect(g.not.map((r) => r.id)).toEqual([3]);
  });
});
