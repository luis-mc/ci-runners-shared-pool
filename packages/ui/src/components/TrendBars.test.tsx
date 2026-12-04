// @vitest-environment jsdom
// Component 110 (LOOK127): 32 bars at every data length, full row width, fixed height.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BAR_COUNT, TrendBars, barHeight, resample } from './TrendBars';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

describe('TrendBars (component 110)', () => {
  it.each([0, 1, 5, 14, 32, 90, 500])('draws exactly 32 bars for %i values', (n) => {
    const { container } = render(
      <TrendBars label="Run time" values={Array.from({ length: n }, (_, i) => i * 3)} />,
    );
    expect(container.querySelectorAll('.ds-trend-bars__bar')).toHaveLength(BAR_COUNT);
  });
  it('resample averages a long series and repeats a short one', () => {
    expect(resample([2, 4], 4)).toEqual([2, 2, 4, 4]);
    expect(resample([1, 2, 3, 4], 2)).toEqual([1.5, 3.5]);
    expect(resample([], 3)).toEqual([0, 0, 0]);
  });
  it('heights run 20 to 100 percent, 60 when all bars are equal', () => {
    expect(barHeight(0, 0, 10)).toBe(20);
    expect(barHeight(10, 0, 10)).toBe(100);
    expect(barHeight(5, 5, 5)).toBe(60);
  });
  it('is one image with the first and last value read out, tone as data', () => {
    const { container } = render(
      <TrendBars label="Median run" values={[40, 50, 61]} tone="needs" unit="seconds" />,
    );
    const img = container.querySelector('[role="img"]')!;
    expect(img.getAttribute('aria-label')).toBe('Median run: from 40 to 61 seconds');
    expect(img.getAttribute('data-tone')).toBe('needs');
  });
  it('fills the row at a fixed height: width 100 percent, one height token, bars share the width', () => {
    const block = /\.ds-trend-bars \{([^}]*)\}/.exec(css)![1]!;
    expect(block).toContain('inline-size: 100%');
    expect(block).toContain('block-size: var(--ds-space-5)');
    expect(/\.ds-trend-bars__bar \{([^}]*)\}/.exec(css)![1]).toContain('flex: 1 1 0');
  });
});
