// CRSP399: the text size choice moves the one root scale token through data-text-size.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEXT_SIZE_STEPS } from './themes';

const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');

describe('text size', () => {
  it('has seven steps around the base', () => {
    expect([...TEXT_SIZE_STEPS]).toEqual([70, 80, 90, 100, 110, 120, 130]);
  });
  it('maps each step to the base factor 0.85 times the percent', () => {
    for (const [pct, v] of [
      [70, 0.595],
      [80, 0.68],
      [90, 0.765],
      [110, 0.935],
      [120, 1.02],
      [130, 1.105],
    ] as const) {
      const at = css.indexOf(`:root[data-text-size='${pct}'] {`);
      expect(at).toBeGreaterThan(0);
      const m = /--ds-type-scale: ([0-9.]+);/.exec(css.slice(at, at + 80));
      expect(Number(m?.[1])).toBeCloseTo(v, 6);
      expect(v).toBeCloseTo((0.85 * pct) / 100, 6);
    }
  });
});
