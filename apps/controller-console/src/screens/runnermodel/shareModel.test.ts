// LOOK430 (D768): the numbers that follow one share of a PC.
import { describe, expect, it } from 'vitest';
import { deriveShare, limitsFor, pctOf } from './shareModel';

describe('shareModel', () => {
  it('derives CPUs and GB from the share, at least 1', () => {
    expect(deriveShare(60, { cpus: 10, gb: 16 }, ['linux'])).toMatchObject({
      cpus: 6,
      gb: 10,
    });
    expect(deriveShare(10, { cpus: 4, gb: 8 }, ['linux'])).toMatchObject({
      cpus: 1,
      gb: 1,
    });
  });
  it('gives each persistent system a third of the slots, Linux the rest', () => {
    expect(limitsFor(12, 24, ['linux', 'windows'])).toEqual({ windows: 2, linux: 4 });
    expect(limitsFor(2, 4, ['linux', 'windows'])).toEqual({ windows: 1, linux: 1 });
    expect(limitsFor(8, 16, ['windows'])).toEqual({ windows: 4 });
  });
  it('pctOf stays within 1 to 100', () => {
    expect(pctOf(6, 10)).toBe(60);
    expect(pctOf(0, 10)).toBe(1);
    expect(pctOf(5, 0)).toBe(100);
  });
});
