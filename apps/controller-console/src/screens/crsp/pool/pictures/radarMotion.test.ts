// LOOK348: the Radar's four motion switches (LOOK315, D546): all on to begin with, each its own toggle.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useRadarMotion } from './radarMotion';

describe('useRadarMotion', () => {
  it('starts with all four on, as toggle filters', () => {
    const { result } = renderHook(() => useRadarMotion());
    expect(result.current.motion).toEqual({
      trails: true,
      progress: true,
      sweep: true,
      pulse: true,
    });
    expect(result.current.defs.map((d) => [d.id, d.kind, d.value])).toEqual([
      ['motion-trails', 'toggle', 'on'],
      ['motion-progress', 'toggle', 'on'],
      ['motion-sweep', 'toggle', 'on'],
      ['motion-pulse', 'toggle', 'on'],
    ]);
  });
  it('switches one off and on, and leaves any other filter id to the page', () => {
    const { result } = renderHook(() => useRadarMotion());
    let handled = false;
    act(() => {
      handled = result.current.onChange('motion-sweep', '');
    });
    expect(handled).toBe(true);
    expect(result.current.motion.sweep).toBe(false);
    expect(result.current.motion.trails).toBe(true);
    act(() => {
      result.current.onChange('motion-sweep', 'on');
    });
    expect(result.current.motion.sweep).toBe(true);
    expect(result.current.onChange('repo', 'o/r')).toBe(false);
  });
});
