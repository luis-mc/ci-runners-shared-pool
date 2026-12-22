// LOOK498: a runner that GitHub has not seen yet is waiting, not broken; Remove is the fix only after the grace.
import { describe, expect, it } from 'vitest';
import { runner } from '../../testing/mock';
import { runnerStatus, hasIssue } from './Runners';
import { GRACE_MS, pastGrace, settledFindings, waitingMs } from './waiting';
import { machineIssues } from '../crsp/setup/machines/MachineIssues';
import { machine } from '../../testing/mock';
import { runnersThatFit } from '../runnermodel/capacity';

const now = Date.parse('2026-12-22T10:00:00Z');
const madeAgo = (ms: number) => new Date(now - ms).toISOString();

describe('waiting for GitHub (LOOK498)', () => {
  it('a creating runner waits, with the time it has waited, and is an issue only after the grace', () => {
    const r = runner({ state: 'creating', created_at: madeAgo(130_000) });
    expect(waitingMs(r, now)).toBe(130_000);
    expect(pastGrace(r, now)).toBe(false);
    expect(
      pastGrace(runner({ state: 'creating', created_at: madeAgo(GRACE_MS + 1) }), now),
    ).toBe(true);
  });
  it('not registered right after it was made is a wait; long after, a problem', () => {
    expect(
      waitingMs(runner({ state: 'not_registered', created_at: madeAgo(60_000) }), now),
    ).toBe(60_000);
    expect(
      waitingMs(
        runner({ state: 'not_registered', created_at: madeAgo(GRACE_MS + 5_000) }),
        now,
      ),
    ).toBeUndefined();
    expect(
      waitingMs(runner({ state: 'idle', created_at: madeAgo(1000) }), now),
    ).toBeUndefined();
  });
  it('the list says waiting for GitHub with the elapsed time, never "creating"', () => {
    const word = runnerStatus(
      runner({
        state: 'creating',
        created_at: new Date(Date.now() - 125_000).toISOString(),
      }),
    ).word;
    expect(word).toMatch(/^waiting for GitHub, 2 min/);
    expect(
      hasIssue(runner({ state: 'creating', created_at: new Date().toISOString() })),
    ).toBe(false);
  });
  it('drops the Doctor finding of a runner that still waits, keeps it after the grace', () => {
    const f = {
      check: 'runner.registered',
      subject: { kind: 'runner', id: 'r1', name: 'gameroompc-2' },
    };
    expect(
      settledFindings(
        [f],
        [
          runner({
            id: 'r1',
            name: 'gameroompc-2',
            state: 'not_registered',
            created_at: madeAgo(30_000),
          }),
        ],
        now,
      ),
    ).toEqual([]);
    expect(
      settledFindings(
        [f],
        [
          runner({
            id: 'r1',
            name: 'gameroompc-2',
            state: 'not_registered',
            created_at: madeAgo(GRACE_MS + 1),
          }),
        ],
        now,
      ),
    ).toEqual([f]);
  });
  it('one rule counts the issues of a machine and of the Machines list the same', () => {
    const m = machine({ id: 'm1', name: 'GameRoomPC' });
    const failed = runner({
      id: 'r9',
      name: 'gameroompc-3',
      machine_id: 'm1',
      state: 'failed',
    });
    const all = machineIssues(
      undefined,
      [m],
      [failed, runner({ state: 'creating', created_at: new Date().toISOString() })],
    );
    expect(all.flaggedRunners.map((x) => x.r.id)).toEqual(['r9']);
    expect(all.count).toBe(1);
  });
});

describe('How many (LOOK498)', () => {
  it('holds only what the share fits at the chosen size and the typical job', () => {
    const line = { max: 6 } as Parameters<typeof runnersThatFit>[0];
    const share = { cpus: 12, memory_gb: 24 } as Parameters<typeof runnersThatFit>[2];
    expect(runnersThatFit(line, 'medium', share)).toBe(3);
    expect(runnersThatFit(line, 'small', share)).toBe(6);
    expect(runnersThatFit(line, 'small', share, { cpus: 4, gb: 8 })).toBe(3);
  });
});
