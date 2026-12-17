// LOOK450 (D793): the one module that decides whether motion is reduced.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_MOTION,
  MOTION_STORAGE,
  getMotion,
  setMotion,
  useMotionChoice,
  useReducedMotion,
} from './motion';

/** A fake `prefers-reduced-motion` media query the test can flip. */
function fakeSystem(initial: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: initial,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  );
  return {
    set(next: boolean) {
      query.matches = next;
      for (const l of [...listeners]) l();
    },
  };
}

const root = () => document.documentElement.getAttribute('data-motion');

describe('motion (D793)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    setMotion(DEFAULT_MOTION);
  });

  it('defaults to On: never reduced, whatever the system says', () => {
    fakeSystem(true);
    setMotion('on');
    const { result } = renderHook(() => useReducedMotion());
    expect(DEFAULT_MOTION).toBe('on');
    expect(result.current).toBe(false);
    expect(root()).toBe('on');
  });

  it('Off is always reduced, even when the system allows motion', () => {
    fakeSystem(false);
    const { result } = renderHook(() => useReducedMotion());
    act(() => setMotion('off'));
    expect(result.current).toBe(true);
    expect(root()).toBe('off');
  });

  it('Follow system reduces when the media query matches', () => {
    fakeSystem(true);
    const { result } = renderHook(() => useReducedMotion());
    act(() => setMotion('follow'));
    expect(result.current).toBe(true);
    expect(root()).toBe('off');
  });

  it('Follow system does not reduce when the media query does not match', () => {
    fakeSystem(false);
    const { result } = renderHook(() => useReducedMotion());
    act(() => setMotion('follow'));
    expect(result.current).toBe(false);
    expect(root()).toBe('on');
  });

  it('keeps the choice in this browser and reports it', () => {
    fakeSystem(false);
    const { result } = renderHook(() => useMotionChoice());
    act(() => setMotion('off'));
    expect(result.current).toBe('off');
    expect(getMotion()).toBe('off');
    expect(window.localStorage.getItem(MOTION_STORAGE)).toBe('off');
  });

  it('Follow system tracks the media query changing; On and Off ignore it', async () => {
    // A fresh copy of the module listens to the query once, when it loads.
    const system = fakeSystem(false);
    vi.resetModules();
    const fresh = await import('./motion');
    fresh.setMotion('follow');
    expect(root()).toBe('on');
    system.set(true);
    expect(root()).toBe('off');
    system.set(false);
    expect(root()).toBe('on');
    fresh.setMotion('on');
    system.set(true);
    expect(root()).toBe('on');
    fresh.setMotion('off');
    system.set(false);
    expect(root()).toBe('off');
  });
});
