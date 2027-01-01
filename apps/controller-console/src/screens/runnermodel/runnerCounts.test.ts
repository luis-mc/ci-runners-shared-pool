// LOOK508 (RES26, owner): the Overview and the machine page say the same runner numbers. One definition: a rule is a system with runners set,
// "running now" is a runner with a job (state busy), of any kind.
import { describe, expect, it } from 'vitest';
import { runnerBucket } from '../crsp/overview/overviewData';
import type { RunnerProposalData } from './api';
import { rulesOf, runningNow } from './runnerCounts';
import { PROPOSAL_WORDS as W } from './words';

const states = [
  'busy',
  'busy',
  'idle',
  'paused',
  'draining',
  'failed',
  'offline',
  'removing',
];
const runners = states.map((state) => ({ state }));

describe('runner counts', () => {
  it('"running now" is the busy runners, the same number the Overview card strips as busy', () => {
    expect(runningNow(runners)).toBe(2);
    expect(runners.filter((r) => runnerBucket(r as never) === 'busy').length).toBe(
      runningNow(runners),
    );
  });

  it('a runner with a removal running is not running now (CRSP911)', () => {
    const removing = { state: 'busy', removal: { state: 'running' } };
    expect(runningNow([...runners, removing])).toBe(2);
    expect(runnerBucket(removing as never)).not.toBe('busy');
  });

  it('a rule is an offered line with a count above 0', () => {
    const line = (available: boolean, count: number) =>
      ({ available, made: { count } }) as RunnerProposalData['lines'][number];
    expect(
      rulesOf({ lines: [line(true, 2), line(true, 0), line(false, 3), line(true, 1)] }),
    ).toBe(2);
    expect(rulesOf({ lines: [] })).toBe(0);
  });

  it('the Runners tab heading and the machine Overview line are one phrase', () => {
    expect(W.heading(1, 0)).toBe('Runners: 1 rule, 0 running now');
    expect(W.heading(2, 3)).toBe('Runners: 2 rules, 3 running now');
    expect(W.heading(2, 3)).toBe(`Runners: ${W.rulesLine(2, 3)}`);
  });
});
