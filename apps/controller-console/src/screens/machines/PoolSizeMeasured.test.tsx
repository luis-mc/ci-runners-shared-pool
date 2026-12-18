// machines R5.68, OPS61 (the page tests of the block are deleted, removed by D768/D770: the pool-size room is gone from the machine page). The helpers show what the PC itself uses (measured p95 or "measuring, N h of 24"),
// the room that follows from it, a warning (not a block) for a Custom size that leaves the PC less than that, and on
// WSL2 the .wslconfig memory cap with the lines to copy.
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { liveLine, measuredBasis, roomHow, wslAdvice, wslLines } from './PoolSize';

afterEach(cleanup);

const base = {
  known: true,
  ok: true,
  needs_shrink_confirm: false,
  nearest: [],
  total_gib: 32,
  used_outside_gib: 8,
  memory_budget_gib: 27.2,
  room_gib: 19.2,
  preset_room_gib: 19.2,
  safety_margin_gib: 1,
  cpu_budget: 4,
  decided: 'fits',
  current_memory_gib: 0,
  current_cpus: 0,
  recommended_half: { memory_gib: 9, cpus: 2 },
  recommended_three_quarters: { memory_gib: 14, cpus: 3 },
};
const measured = {
  ...base,
  basis: 'measured' as const,
  host_p95_gib: 10.2,
  host_span_hours: 170,
  measured_room_gib: 16,
  preset_room_gib: 16,
  recommended_half: { memory_gib: 8, cpus: 2 },
  recommended_three_quarters: { memory_gib: 12, cpus: 3 },
  leaves_gib: 20,
  leaves_less_than_host: false,
};

describe('Pool size, the measured basis', () => {
  it('says what Windows and the apps use, or how far the measuring has come', () => {
    expect(measuredBasis(measured, 'windows')).toBe(
      'Windows and your apps use up to 10.2 GiB (p95, 7 days)',
    );
    expect(measuredBasis(measured, 'linux')).toBe(
      'This PC and its programs use up to 10.2 GiB (p95, 7 days)',
    );
    expect(
      measuredBasis({ ...base, basis: 'measuring', host_span_hours: 6.9 }, 'windows'),
    ).toBe('measuring, 6 h of 24');
    expect(
      measuredBasis({ ...base, basis: 'measuring', host_span_hours: 24.5 }, 'windows'),
    ).toBe('measuring, 23 h of 24');
    expect(measuredBasis(base, 'windows')).toBeUndefined();
  });

  it('explains the room from the measured figure, or the fixed share while measuring', () => {
    expect(roomHow(measured)).toBe(
      'Room for the pool: 32 GiB of memory, times the budget, less what the PC uses (10.2 GiB) and 1 GiB to spare.',
    );
    expect(roomHow({ ...base, basis: 'measuring' })).toMatch(/^Until 24 h are measured/);
    expect(roomHow(base)).toBeUndefined();
  });

  it('warns, and does not block, when a size leaves the PC less than its own use', () => {
    const warn = { ...measured, leaves_less_than_host: true, leaves_gib: 8 };
    const line = liveLine(warn, 24, 4, 0, 0);
    expect(line.tone).toBe('needs-you');
    expect(line.text).toBe(
      'This size fits the budget, but leaves 8 GiB for this PC, less than the 10.2 GiB it uses (p95, 7 days).',
    );
    expect(liveLine(measured, 12, 4, 0, 0).tone).toBe('done');
    // A shrink keeps its own words and carries the warning as a note.
    const shrink = liveLine(warn, 12, 4, 24, 4);
    expect(shrink.text).toMatch(/^This lowers the pool size/);
    expect(shrink.notes[0]).toMatch(/leaves 8 GiB for this PC/);
  });

  it('gives the WSL cap block only for a pool in WSL2, with the lines that match the pool', () => {
    expect(wslAdvice(measured, 12)).toBeUndefined();
    const w = { ...measured, wsl_pool: true, wsl_cap_set: false };
    expect(wslAdvice(w, 12)).toEqual({
      capNow: 'not set (WSL takes half of the PC)',
      recommended: '12 GiB',
      lines: '[wsl2]\nmemory=12GB',
      warning: undefined,
    });
    expect(wslLines(10.5)).toBe('[wsl2]\nmemory=10.5GB');
    const over = wslAdvice(
      { ...w, wsl_cap_set: true, wsl_cap_gib: 28, wsl_cap_above_pc: true },
      12,
    );
    expect(over?.capNow).toBe('28 GiB');
    expect(over?.warning).toBe(
      'The WSL memory cap (28 GiB) is more than the PC can spare after what it uses (10.2 GiB).',
    );
    expect(wslAdvice(w, 0)).toBeUndefined();
  });
});
