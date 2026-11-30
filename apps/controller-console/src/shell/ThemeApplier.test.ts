import { describe, expect, it } from 'vitest';
import { modeOf } from './ThemeApplier';

describe('modeOf', () => {
  it('reads the mode of a reply', () => {
    expect(modeOf({ mode: 'light', theme: 'nord' })).toBe('light');
  });
  it('still reads a reply from before CRSP468, where the mode was the theme', () => {
    expect(modeOf({ theme: 'light' })).toBe('light');
  });
  it('falls back to dark', () => {
    expect(modeOf({ theme: 'nord' })).toBe('dark');
  });
});
