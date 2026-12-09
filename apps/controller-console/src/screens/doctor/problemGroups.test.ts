// LOOK237: similar problems are one row; a problem alone stays its row.
import { describe, expect, it } from 'vitest';
import type { Finding } from './fixClient';
import { groupProblems } from './problemGroups';
import { problemsOf } from './problems';

const f = (over: Partial<Finding> & { id: string }): Finding => {
  const { id, ...rest } = over;
  return {
    check: 'runner.registered',
    subject: { kind: 'runner', id, name: id },
    severity: 'fail',
    title: `${id} is offline on GitHub`,
    fix: { text: 'Restart the runner service.', link: '/pool/runners' },
    needs_admin: false,
    milestone: 1,
    checked_at: '2026-12-08T10:00:00Z',
    ...rest,
  };
};
const rows = (items: Finding[]) => groupProblems(problemsOf(items));

describe('groupProblems', () => {
  it('puts the offline runners of one machine in one row, a runner of another machine alone', () => {
    const m1 = { id: 'm1', name: 'GameRoomPC' };
    const out = rows([
      f({ id: 'pool-1-r1', machine: m1 }),
      f({ id: 'pool-1-r2', machine: m1 }),
      f({ id: 'pool-2-r1', machine: { id: 'm2', name: 'Linux box' } }),
    ]);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({
      by: 'machine',
      obj: '2 runners',
      what: 'on GameRoomPC offline on GitHub',
      to: '/pool/machines/m1',
    });
    expect(out[0]?.members).toHaveLength(2);
    expect(out[1]?.members).toHaveLength(1);
  });

  it('puts one problem of many repositories in one row', () => {
    const items = ['a', 'b', 'c'].map((r) =>
      f({
        id: `o/${r}:v`,
        check: 'repo.vars.runner',
        subject: {
          kind: 'variable',
          id: `${r}:CRSP_RUNS_ON_LINUX`,
          name: `o/${r} CRSP_RUNS_ON_LINUX`,
        },
        title: 'No online runner carries the labels of CRSP_RUNS_ON_LINUX',
      }),
    );
    const out = rows(items);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      obj: '3 repositories:',
      what: 'no online runner carries the labels of CRSP_RUNS_ON_LINUX',
    });
  });

  it('puts the leftovers of several machines in one row', () => {
    const lo = (id: string, n: number) =>
      f({
        id,
        check: 'machine.runner_leftovers',
        subject: { kind: 'machine', id, name: id },
        title: `${id} has leftovers`,
        action: { id: 'remove_runner_leftovers', label: 'Remove' },
        items: Array.from({ length: n }, (_, i) => ({
          kind: 'service',
          name: `s${i}`,
          why: 'old',
        })),
      });
    const out = rows([lo('m1', 3), lo('m2', 2)]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      by: 'leftovers',
      obj: '2 machines',
      what: '5 leftovers of an older install',
    });
  });

  it('never groups a registration removal: each asks about its own runner', () => {
    const reg = (id: string) =>
      f({
        id,
        action: { id: 'remove_github_runner', label: 'Remove', args: { name: id } },
        title: 'Runner only on GitHub',
      });
    expect(rows([reg('a'), reg('b')])).toHaveLength(2);
  });
});
