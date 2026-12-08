import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../../api/api';
import { activeTrend, percentile, runnerBucket, warningsOf } from './overviewData';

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
    const [d] = warningsOf([
      { ...finding('warn', 'x'), fix: { text: 'f' } },
    ]);
    expect(d?.to).toBe('/doctor#problem-x');
  });
});

describe('runnerBucket', () => {
  it('groups states', () => {
    expect(runnerBucket({ state: 'paused' } as never)).toBe('draining');
    expect(runnerBucket({ state: 'busy' } as never)).toBe('busy');
    expect(runnerBucket({ state: 'gone' } as never)).toBe('offline');
  });
});
