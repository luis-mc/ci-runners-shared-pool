// @vitest-environment jsdom
// LOOK415 (D793): the Motion setting is the one place that decides whether motion is reduced.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MOTION, MOTION_STORAGE, getMotion, setMotion } from './motion';

afterEach(() => setMotion('on'));

describe('Motion setting', () => {
  it('is On by default, whatever the system says', () => {
    expect(DEFAULT_MOTION).toBe('on');
  });

  it('puts data-motion on the root: off when Off, on when On', () => {
    setMotion('off');
    expect(document.documentElement.getAttribute('data-motion')).toBe('off');
    expect(getMotion()).toBe('off');
    setMotion('on');
    expect(document.documentElement.getAttribute('data-motion')).toBe('on');
  });

  it('keeps the choice in this browser', () => {
    setMotion('follow');
    expect(window.localStorage.getItem(MOTION_STORAGE)).toBe('follow');
  });

  it('Follow system takes the browser signal', () => {
    vi.stubGlobal(
      'matchMedia',
      (q: string) =>
        ({
          matches: true,
          media: q,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    try {
      setMotion('follow');
      expect(document.documentElement.getAttribute('data-motion')).toBe('off');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
