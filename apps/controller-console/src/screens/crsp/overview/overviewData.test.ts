import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../../api/api';
import {
  activeTrend,
  groupWarnings,
  machineLines,
  percentile,
  runnerBucket,
  warningsOf,
} from './overviewData';

const finding = (severity: string, id: string): Schemas['DoctorFinding'] =>
  ({
    finding_id: id,
    check: 'c',
    severity,
    title: `t-${id}`,
    subject: { kind: 'machine', id, name: id },
    fix: { text: 'f', link: `/pool/machines/${id}` },
  }) as unknown as Schemas['DoctorFinding'];

describe('percentile', () => {
  it('is 0 for no values', () => expect(percentile([], 50)).toBe(0));
  it('takes the nearest rank', () => {
    expect(percentile([10, 1, 5, 3], 50)).toBe(3);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10);
  });
});

describe('activeTrend', () => {
  it('counts the spans open at each step, oldest first', () => {
    const spans = [
      { start: 0, end: 100 },
      { start: 50, end: undefined },
    ];
    expect(activeTrend(spans, 100, 50, 3)).toEqual([1, 2, 1]);
  });
});

describe('warningsOf', () => {
  it('keeps fail and warn, errors first', () => {
    const w = warningsOf([
      finding('warn', 'a'),
      finding('ok', 'b'),
      finding('fail', 'c'),
    ]);
    expect(w.map((x) => x.key)).toEqual(['c', 'a']);
    expect(w[0]?.word).toBe('error');
  });

  it('opens the problem row on the page of its object, else on Doctor (CRSP745)', () => {
    const [w] = warningsOf([finding('fail', 'm1')]);
    expect(w?.to).toBe('/pool/machines/m1#problem-m1');
    const [d] = warningsOf([{ ...finding('warn', 'x'), fix: { text: 'f' } }]);
    expect(d?.to).toBe('/doctor#problem-x');
  });
});

describe('runnerBucket', () => {
  it('groups states', () => {
    expect(runnerBucket({ state: 'paused' } as never)).toBe('draining');
    expect(runnerBucket({ state: 'busy' } as never)).toBe('busy');
    expect(runnerBucket({ state: 'gone' } as never)).toBe('offline');
  });

  // CRSP911: the list said busy while the runner's own page said removing 3/5.
  it('a runner with a removal running is removing, not busy', () => {
    const removal = { state: 'running', current: 3, total: 5 };
    expect(runnerBucket({ state: 'busy', removal } as never)).toBe('draining');
    expect(runnerBucket({ state: 'idle', removal } as never)).toBe('draining');
    expect(runnerBucket({ state: 'busy', removal: { state: 'done' } } as never)).toBe(
      'busy',
    );
  });
});

describe('groupWarnings', () => {
  it('makes one row per problem kind with its count, errors first', () => {
    const rows = groupWarnings(
      warningsOf([finding('warn', 'a'), finding('warn', 'a'), finding('fail', 'c')]),
    );
    expect(rows.map((r) => [r.title, r.count, r.kind])).toEqual([
      ['t-c', 1, 'failed'],
      ['t-a', 2, 'waiting'],
    ]);
  });
});

describe('machineLines', () => {
  it('says CPU, memory and disk as whole percents', () => {
    const [line] = machineLines([
      {
        id: 'm',
        name: 'm',
        online: true,
        slots_used: 1,
        settings: { job_slots: 4 },
        taking: { taking_jobs: true },
        load: { cpu_known: true, cpu_pct: 23.4, memory_known: true, memory_pct: 58.6 },
        worst_disk_used_pct: 74.431656,
      } as never,
    ]);
    expect([line?.cpu, line?.mem, line?.disk]).toEqual([23, 59, 74]);
  });
});
