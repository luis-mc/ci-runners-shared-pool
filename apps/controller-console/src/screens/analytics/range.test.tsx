// LOOK173: the one Analytics range: 1, 7, 14, 30 or 90 days, 14 by default and left out of the address, kept on reload.
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ANALYTICS_RANGE_OPTIONS,
  parseDays,
  rangeWords,
  useAnalyticsRange,
} from './range';

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

const setup = (url: string) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  return renderHook(() => ({ range: useAnalyticsRange(), loc: useLocation() }), {
    wrapper,
  });
};

describe('parseDays', () => {
  it('accepts only the five ranges', () => {
    expect([1, 7, 14, 30, 90].map((d) => parseDays(String(d)))).toEqual([
      1, 7, 14, 30, 90,
    ]);
    for (const bad of ['0', '2', '15', '7d', '-7', '', 'x', null, undefined])
      expect(parseDays(bad)).toBeUndefined();
  });
});

describe('the buttons and words', () => {
  it('say 24 h for one day, as the prototype does', () => {
    expect(ANALYTICS_RANGE_OPTIONS.map((o) => o.label)).toEqual([
      '24 h',
      '7 days',
      '14 days',
      '30 days',
      '90 days',
    ]);
    expect(rangeWords(1)).toBe('the last 24 hours');
    expect(rangeWords(14)).toBe('the last 14 days');
  });
});

describe('useAnalyticsRange', () => {
  it('is 14 with no parameter and leaves the address alone', () => {
    const { result } = setup('/analytics');
    expect(result.current.range.days).toBe(14);
    expect(result.current.loc.search).toBe('');
  });
  it('reads the address', () => {
    expect(setup('/analytics?days=90').result.current.range.days).toBe(90);
  });
  it('drops a bad value from the address and uses 14', () => {
    const { result } = setup('/analytics?days=5');
    expect(result.current.range.days).toBe(14);
    expect(result.current.loc.search).toBe('');
  });
  it('sets the address, keeps other parameters and omits 14', () => {
    const { result } = setup('/analytics/charts?x=1');
    act(() => result.current.range.setDays(7));
    expect(result.current.range.days).toBe(7);
    expect(result.current.loc.search).toBe('?x=1&days=7');
    act(() => result.current.range.setDays(14));
    expect(result.current.loc.search).toBe('?x=1');
    expect(result.current.range.days).toBe(14);
  });
  it('remembers the choice for an address with no range', () => {
    const first = setup('/analytics');
    act(() => first.result.current.range.setDays(30));
    cleanup();
    const again = setup('/analytics/savings');
    expect(again.result.current.range.days).toBe(30);
    expect(again.result.current.loc.search).toBe('?days=30');
  });
  it('lets the address win over the remembered one', () => {
    window.localStorage.setItem('crsp.analytics.days', '30');
    expect(setup('/analytics?days=1').result.current.range.days).toBe(1);
  });
  it('still works when storage is blocked', () => {
    // What the test replaces is put back as it was: the next tests of this worker use the same Storage.
    const proto = window.Storage.prototype;
    const before = {
      getItem: Object.getOwnPropertyDescriptor(proto, 'getItem')!,
      setItem: Object.getOwnPropertyDescriptor(proto, 'setItem')!,
    };
    const spy = (name: 'getItem' | 'setItem') =>
      Object.defineProperty(window.Storage.prototype, name, {
        configurable: true,
        value: () => {
          throw new Error('blocked');
        },
      });
    spy('getItem');
    spy('setItem');
    try {
      const { result } = setup('/analytics');
      act(() => result.current.range.setDays(7));
      expect(result.current.range.days).toBe(7);
    } finally {
      Object.defineProperty(proto, 'getItem', before.getItem);
      Object.defineProperty(proto, 'setItem', before.setItem);
    }
  });
});
