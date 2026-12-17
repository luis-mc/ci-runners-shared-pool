// CRSP497 A, B, E: the plain summary, the steps grouped by repository, the honest counter, the rows and the check.
import { describe, expect, it } from 'vitest';
import type { Plan } from './plans';
import {
  planSummary,
  poolCheck,
  repositoryCounter,
  repositoryRows,
  stepsByRepository,
} from './planSummary';

type Step = Plan['steps'][number];
const REPOS = [1, 2, 3, 4].map((id) => ({ id, full_name: `me/r${id}` }));

/** The plan the controller makes for turning the pool on (repos/plan.go planOn): on, variables, sync, check. */
function onPlan(states: Partial<Record<number, Step['state'][]>> = {}, vars = 4): Plan {
  const steps: Step[] = [];
  for (const r of REPOS) {
    const st = states[r.id] ?? [];
    const texts: [Step['action'], string, string][] = [
      ['pool_on', r.full_name, `Turn the pool on for ${r.full_name}`],
      ...Array.from({ length: vars }, (_, i): [Step['action'], string, string] => [
        'write_variable',
        `CRSP_RUNS_ON_V${i}`,
        `Write variable CRSP_RUNS_ON_V${i} of ${r.full_name} = ["self-hosted"]`,
      ]),
      ['sync_runners', r.full_name, `Adjust the pool runners for ${r.full_name}`],
      ['check_runs_on', r.full_name, `Check the variables of ${r.full_name}`],
    ];
    texts.forEach(([action, target, text], i) =>
      steps.push({
        id: `${r.id}-${i}`,
        action,
        target,
        text,
        needs_yes: false,
        state: st[i] ?? (st.length > 0 ? st[st.length - 1]! : 'planned'),
        repository_id: r.id,
      }),
    );
  }
  return {
    id: 'p1',
    area: 'repositories',
    state: 'planned',
    created_at: '2026-11-30T10:00:00Z',
    created_by: 'me',
    steps,
  };
}

describe('plain summary (CRSP497 A)', () => {
  it('counts repositories and the settings saved in each, and says the pull request it opens (D779)', () => {
    expect(planSummary(onPlan(), REPOS, 'on')).toEqual([
      'crsp will turn the pool on for 4 repositories.',
      'In each repository it saves 4 settings (repository variables) that tell its jobs to run on your pool.',
      'It opens one pull request per repository that changes only its runs-on lines to crsp labels. The jobs run on the pool once the pull requests are merged.',
      'You can turn the pool off again from Pool setup.',
    ]);
  });
  it('says one repository and one setting in the singular', () => {
    const one = onPlan({}, 1);
    one.steps = one.steps.filter((s) => s.repository_id === 1);
    expect(planSummary(one, REPOS.slice(0, 1), 'on').slice(0, 2)).toEqual([
      'crsp will turn the pool on for 1 repository.',
      'In that repository it saves 1 setting (a repository variable) that tells its jobs to run on your pool.',
    ]);
  });
  it('groups the technical steps by repository, never one flat list', () => {
    const groups = stepsByRepository(onPlan(), REPOS);
    expect(groups.map((g) => g.repository)).toEqual(['me/r1', 'me/r2', 'me/r3', 'me/r4']);
    expect(groups.every((g) => g.steps.length === 7)).toBe(true);
    expect(groups[1]!.steps.every((t) => t.includes('me/r2'))).toBe(true);
  });
});

describe('honest progress (CRSP497 B)', () => {
  it('counts repositories, not steps, and names the one in hand', () => {
    const p = onPlan({ 1: ['done'], 2: ['done', 'done', 'running', 'planned'] });
    p.state = 'applying';
    const c = repositoryCounter(p, REPOS);
    expect(c.text).toBe('Turning on: 1 of 4 repositories done. Now: me/r2');
    expect([c.done, c.total, c.current]).toEqual([1, 4, 'me/r2']);
  });
  it('gives one row per repository moving waiting, working, done; a failure carries its reason', () => {
    const p = onPlan({
      1: ['done'],
      2: ['done', 'running', 'planned'],
      3: ['done', 'failed', 'planned'],
    });
    p.steps.find((s) => s.state === 'failed')!.error = 'GitHub said no.';
    expect(repositoryRows(p, REPOS)).toEqual([
      { name: 'me/r1', status: 'done' },
      { name: 'me/r2', status: 'active' },
      { name: 'me/r3', status: 'failed', detail: 'GitHub said no.' },
      { name: 'me/r4', status: 'later' },
    ]);
  });
  it('a stopped plan leaves a repository with skipped steps, it is not done', () => {
    const p = onPlan({ 1: ['done'], 2: ['done', 'skipped'] });
    p.state = 'stopped';
    expect(repositoryRows(p, REPOS).map((r) => r.status)).toEqual([
      'done',
      'later',
      'later',
      'later',
    ]);
  });
});

describe('pool check on Done (CRSP497 E)', () => {
  const repo = {
    id: 7,
    owner: 'me',
    variables: [
      {
        name: 'CRSP_RUNS_ON_LINUX' as const,
        status: 'ok' as const,
        value: '["self-hosted","Linux"]',
      },
    ],
  };
  const runner = (over: object) =>
    ({
      id: 'r1',
      name: 'r1',
      labels: ['self-hosted', 'linux', 'x64'],
      state: 'idle',
      scope: { kind: 'pool' },
      ...over,
    }) as never;
  it('is all green with saved settings and an online pool runner that has the labels', () => {
    expect(poolCheck(repo, [runner({})])).toEqual({
      settings: true,
      online: true,
      labels: true,
    });
  });
  it('says what is missing: no runner online, or no runner with the labels', () => {
    expect(poolCheck(repo, [runner({ state: 'offline' })])).toEqual({
      settings: true,
      online: false,
      labels: false,
    });
    expect(poolCheck(repo, [runner({ labels: ['self-hosted', 'windows'] })]).labels).toBe(
      false,
    );
    expect(
      poolCheck({ ...repo, variables: [{ ...repo.variables[0]!, status: 'missing' }] }, [
        runner({}),
      ]).settings,
    ).toBe(false);
  });
  it('counts a runner of another repository as not serving this one', () => {
    expect(
      poolCheck(repo, [runner({ scope: { kind: 'repository', repository_id: 8 } })])
        .online,
    ).toBe(false);
  });
});
