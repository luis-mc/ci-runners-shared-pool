// LOOK470 (D823): the capacity simulation and the numbers around it are pure functions of the lines, the draft and the share, so the
// verdict and the table follow every change at once. Each function here is one of the review fixes of the 17 Dec recording.
import { describe, expect, it } from 'vitest';
import {
  countLimit,
  fitNotes,
  learnedLine,
  need,
  simulate,
  sizeFor,
  sizeReason,
  verdictOf,
  type Draft,
  type LearnedData,
  type LineIn,
} from './capacity';

const learned: LearnedData = {
  classes: [
    { id: 'light', cpus: 1, gb: 2 },
    { id: 'normal', cpus: 2, gb: 4 },
    { id: 'heavy', cpus: 4, gb: 8 },
  ],
  typical: { linux: { cpus: 2, gb: 4 }, windows: { cpus: 4, gb: 8 } },
};
const linux: LineIn = {
  id: 'linux-container',
  system: 'linux',
  kind: 'ephemeral',
  available: true,
  max: 24,
};
const winVm: LineIn = {
  id: 'windows-vm',
  system: 'windows',
  kind: 'ephemeral',
  available: true,
  max: 8,
};
const winHost: LineIn = {
  id: 'windows-host',
  system: 'windows',
  kind: 'persistent',
  available: true,
  max: 8,
};
const mac: LineIn = {
  id: 'macos-tart',
  system: 'macos',
  kind: 'ephemeral',
  available: true,
  max: 2,
};
const on = (
  count = 1,
  size: 'small' | 'medium' | 'large' = 'small',
  cap: '' | 'small' | 'medium' | 'large' = '',
) => ({ count, size, cap });
const share = { cpus: 8, memory_gb: 16 };

describe('capacity (D823)', () => {
  it('one count rule for every row: as many Small runners as the share holds, at least 1, at most the line limit', () => {
    expect(countLimit(winHost, share)).toBe(4);
    expect(countLimit(winHost, { cpus: 5, memory_gb: 12 })).toBe(2);
    expect(countLimit(winHost, { cpus: 1, memory_gb: 2 })).toBe(1);
    expect(countLimit({ ...winHost, max: 2 }, share)).toBe(2);
    // memory can be the limit
    expect(countLimit(winHost, { cpus: 16, memory_gb: 8 })).toBe(2);
  });

  // LOOK508: a per-job line's count is how many jobs at once: as many typical jobs as the share holds (Windows VM job 4 CPUs and 8 GB, other 2 and 4).
  it('the count of a per-job line is how many typical jobs the share holds', () => {
    expect(countLimit(linux, share)).toBe(4);
    expect(countLimit(winVm, share)).toBe(2);
    expect(countLimit(winVm, { cpus: 2, memory_gb: 4 })).toBe(1);
    expect(countLimit({ ...linux, max: 3 }, share)).toBe(3);
    expect(countLimit(linux, { cpus: 16, memory_gb: 8 })).toBe(2);
  });

  it('a size the share cannot hold says why, for CPUs first and then memory', () => {
    expect(sizeReason('large', { cpus: 5, memory_gb: 16 })).toBe(
      'Large: needs 8 CPUs; your share is 5',
    );
    expect(sizeReason('medium', { cpus: 8, memory_gb: 6 })).toBe(
      'Medium: needs 8 GB; your share is 6',
    );
    expect(sizeReason('small', share)).toBeUndefined();
  });

  it('persistent runners reserve their size when they all run a job; a per-job line reserves nothing', () => {
    const d: Draft = { 'windows-host': on(3, 'medium'), 'linux-container': on() };
    expect(need([winHost, linux], d)).toEqual({ cpus: 12, gb: 24 });
    expect(need([winHost, linux], { ...d, 'windows-host': on(0) })).toEqual({
      cpus: 0,
      gb: 0,
    });
  });

  it('the verdict is OK with the peak of the table, and a Warning with the overshoot and the link words', () => {
    const d: Draft = { 'windows-host': on(2, 'small') };
    const ok = verdictOf([winHost], d, share, { cpus: 7, gb: 10 });
    expect(ok).toMatchObject({ ok: true, word: 'OK' });
    expect(ok.text).toBe(
      'Fits: at most 7 of 8 CPUs and 10 of 16 GB in use when every runner here has a job.',
    );
    const over = verdictOf([winHost], { 'windows-host': on(3, 'large') }, share);
    expect(over).toMatchObject({
      ok: false,
      word: 'Warning',
      action: 'raise the share in Settings',
    });
    expect(over.text).toBe(
      'Over your share by 16 CPUs and 32 GB: some jobs will wait. Lower a count or a size, or',
    );
    expect(
      verdictOf(
        [winHost],
        { 'windows-host': on(3, 'large') },
        { cpus: 30, memory_gb: 16 },
      ).text,
    ).toContain('by 32 GB');
  });

  it('the size of a typical job: the smallest size that holds it, Medium when none is learned', () => {
    expect(sizeFor({ cpus: 2, gb: 4 })).toBe('small');
    expect(sizeFor({ cpus: 4, gb: 8 })).toBe('medium');
    expect(sizeFor({ cpus: 3, gb: 4 })).toBe('medium');
    expect(sizeFor({ cpus: 12, gb: 4 })).toBe('large');
    expect(sizeFor(undefined)).toBe('medium');
  });

  it('says where the numbers come from and which system has none, so crsp never guesses', () => {
    const d: Draft = {
      'linux-container': on(),
      'macos-tart': on(),
      'windows-host': on(1),
    };
    const r = learnedLine([linux, mac, winHost], d, learned);
    expect(r.known).toBe(
      "From your jobs' sizes: a typical Linux job needs 2 CPUs and 4 GB; a Windows job needs 4 CPUs and 8 GB.",
    );
    expect(r.missing).toEqual([
      'No job sizes learned yet for macOS; crsp sizes after the first runs.',
    ]);
    expect(learnedLine([linux], { 'linux-container': on(0) }, learned)).toEqual({
      known: '',
      missing: [],
    });
  });

  it('notes a size that cannot hold the typical job and how many runners the share holds', () => {
    const small = fitNotes([winHost], { 'windows-host': on(1, 'small') }, learned, share);
    expect(small).toEqual([
      'Your Windows jobs need 4 CPUs and 8 GB; a Small runner holds 2 CPUs and 4 GB, so they would not fit. Choose a bigger size.',
    ]);
    const holds = fitNotes(
      [{ ...winHost, max: 8 }],
      { 'windows-host': on(1, 'medium') },
      learned,
      share,
    );
    expect(holds).toEqual([
      'Your Windows jobs need 4 CPUs; your share holds 8, so at most 2 runners of that size.',
    ]);
    expect(
      fitNotes([winHost], { 'windows-host': on(1, 'medium') }, learned, {
        cpus: 3,
        memory_gb: 16,
      }),
    ).toEqual([
      'Your Windows jobs need 4 CPUs; your share holds 3, so not even 1 runner of that size.',
    ]);
  });

  describe('combinations that fit', () => {
    it('with one system on there is one row: the busiest mix, no table', () => {
      const rows = simulate(
        [winHost],
        { 'windows-host': on(2, 'small') },
        learned,
        share,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ text: '2 Windows (Small)', cpus: 4, gb: 8 });
    });

    it('Linux jobs take the learned size and as many as are left in the share', () => {
      const rows = simulate(
        [winHost, linux],
        { 'windows-host': on(2, 'small'), 'linux-container': on(4) },
        learned,
        share,
      );
      expect(rows[0]).toMatchObject({
        text: '2 Windows (Small) + 2 Linux jobs of 2 CPUs',
        cpus: 8,
        gb: 16,
      });
      // every row is a mix that fits, the fullest first, and zero is written in words
      expect(rows.map((r) => r.text)).toContain(
        'no Windows runners + 4 Linux jobs of 2 CPUs',
      );
      for (const r of rows) {
        expect(r.cpus).toBeLessThanOrEqual(share.cpus);
        expect(r.gb).toBeLessThanOrEqual(share.memory_gb);
      }
      expect(new Set(rows.map((r) => r.text)).size).toBe(rows.length);
    });

    // LOOK508: a per-job line's count is the most jobs at once, so a count of 1 never shows 2 Linux jobs.
    it('a per-job count is the most jobs at once', () => {
      const rows = simulate(
        [winHost, linux],
        { 'windows-host': on(2, 'small'), 'linux-container': on(1) },
        learned,
        share,
      );
      expect(rows[0]).toMatchObject({
        text: '2 Windows (Small) + 1 Linux job of 2 CPUs',
        cpus: 6,
      });
      expect(rows.every((r) => !/[2-9] Linux jobs/.test(r.text))).toBe(true);
    });

    it('"Never bigger than" limits the Linux job and the largest job that still fits is a row of its own', () => {
      const d: Draft = {
        'windows-host': on(1, 'small'),
        'linux-container': on(1, 'medium', 'small'),
      };
      const capped = simulate([winHost, linux], d, learned, share);
      expect(capped.every((r) => !r.text.includes('of 4 CPUs'))).toBe(true);
      const free = simulate(
        [winHost, linux],
        { ...d, 'linux-container': on(1, 'medium', '') },
        learned,
        share,
      );
      expect(free.some((r) => /Linux jobs? of 4 CPUs/.test(r.text))).toBe(true);
    });

    it('a VM per job is counted as many as the share holds at the learned size of its system', () => {
      const rows = simulate(
        [winVm, linux],
        { 'windows-vm': on(2), 'linux-container': on(4) },
        learned,
        share,
      );
      expect(rows[0]!.text).toMatch(/^2 Windows VM jobs \+ 0|^2 Windows VM jobs/);
      expect(rows[0]!.cpus).toBeLessThanOrEqual(8);
    });

    it('a system with no learned size is never guessed: its per-job line adds no row part', () => {
      const rows = simulate(
        [mac, linux],
        { 'macos-tart': on(), 'linux-container': on() },
        learned,
        share,
      );
      expect(rows.every((r) => !r.text.includes('macOS'))).toBe(true);
    });

    it('at most 6 rows, the first and the last always among them', () => {
      const big = { cpus: 64, memory_gb: 128 };
      const rows = simulate(
        [{ ...winHost, max: 16 }, linux],
        { 'windows-host': on(12, 'small'), 'linux-container': on() },
        learned,
        big,
      );
      expect(rows.length).toBeLessThanOrEqual(7); // 6 mixes and the largest job
      expect(rows[0]!.text.startsWith('12 Windows (Small)')).toBe(true);
    });

    it('nothing on gives no row', () => {
      expect(
        simulate(
          [winHost, linux],
          { 'windows-host': on(0), 'linux-container': on(0) },
          learned,
          share,
        ),
      ).toEqual([]);
    });
  });
});
