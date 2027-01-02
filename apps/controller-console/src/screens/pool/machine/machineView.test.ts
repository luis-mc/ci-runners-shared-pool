import { describe, expect, it } from 'vitest';
import { machine, runner } from '../../../testing/mock';
import { fullHealth } from '../../../testing/machineHealthData';
import type { Schemas } from '../../../api/api';
import {
  busyStrip,
  driveOf,
  issuesOf,
  leadOf,
  mergeDrives,
  nowAndNext,
  runnerLines,
  runnersSummary,
} from './machineView';

const T = Date.parse('2026-12-06T12:00:00Z');
const at = (min: number) => new Date(T + min * 60_000).toISOString();
const bar = (
  id: string,
  over: Partial<Schemas['TimelineBar']>,
): Schemas['TimelineBar'] => ({
  id,
  row_id: 'r1',
  state: 'done',
  label: id,
  repository: 'o/r',
  start: at(0),
  ...over,
});

describe('machine page words (LOOK177)', () => {
  it('says nothing is wrong for a healthy machine', () => {
    const h = fullHealth();
    h.volumes = [];
    if (h.updates) h.updates.restart_pending = false;
    expect(issuesOf(machine(), h, () => 'now')).toEqual([]);
  });

  it('names an offline machine first, with the planned time only when there is one (Q-M8)', () => {
    const m = machine({ online: false, state_reason: 'no heartbeat.' });
    expect(issuesOf(m, undefined, () => 'x')[0]?.title).toBe('Offline');
    const t = (iso: string) => iso.slice(11, 16);
    expect(leadOf(m, 'Linux', t)).toBe(
      'Linux. Offline: no heartbeat. No job starts here.',
    );
    expect(leadOf(m, 'Linux', t, '14:00')).toContain('Expected back 14:00.');
    expect(leadOf(machine(), 'Linux', t)).toBe('Linux. Taking jobs.');
  });

  it('says there is no report yet', () => {
    const h = { ...fullHealth(), reported: false };
    expect(issuesOf(machine(), h, () => 'x').map((i) => i.title)).toContain(
      'No report yet',
    );
  });

  it('merges roles on one drive into one row', () => {
    expect(driveOf('c:\\crsp')).toBe('C:\\');
    const rows = mergeDrives([
      { role: 'system', path: 'C:\\', total_bytes: 100, free_bytes: 30, free_pct: 30 },
      {
        role: 'data_dir',
        path: 'C:\\crsp',
        total_bytes: 100,
        free_bytes: 30,
        free_pct: 30,
      },
      {
        role: 'docker',
        path: 'D:\\docker',
        total_bytes: 50,
        free_bytes: 5,
        free_pct: 10,
        days_until_full: 4,
      },
    ]);
    expect(rows.map((r) => r.name)).toEqual([
      'C:\\ - system, crsp data',
      'D:\\ - Docker',
    ]);
    expect(rows[1]?.hasDocker).toBe(true);
    expect(rows[1]?.days).toBe(4);
  });

  it('names every role of a volume that is reported once (CRSP945)', () => {
    const rows = mergeDrives([
      {
        role: 'system',
        other_roles: ['data_dir', 'docker'],
        path: '/',
        total_bytes: 100,
        free_bytes: 30,
        free_pct: 30,
      },
    ]);
    expect(rows.map((r) => r.name)).toEqual(['/ - system, crsp data, Docker']);
    expect(rows[0]?.hasDocker).toBe(true);
  });

  it('groups identical runners and summarizes them', () => {
    const rs = [
      runner({ id: 'a', state: 'idle' }),
      runner({ id: 'b', state: 'idle' }),
      runner({ id: 'c', state: 'offline' }),
    ];
    const lines = runnerLines(rs);
    expect(lines.map((l) => l.count).sort()).toEqual([1, 2]);
    expect(runnersSummary(machine(), rs)).toContain('1 to look at');
    expect(runnersSummary(machine({ online: false }), rs)).toContain('offline');
  });

  it('cuts the busy strip where jobs start and end', () => {
    const strip = busyStrip(
      [
        bar('a', { start: at(-60), end: at(-20) }),
        bar('b', { row_id: 'r2', start: at(-40), end: at(-30) }),
        bar('c', { state: 'forecast', start: at(10), end_lo: at(20), end_hi: at(30) }),
      ],
      T,
    );
    expect(strip.map((p) => [p.label, p.state])).toEqual([
      ['1 busy', 'done'],
      ['2 busy', 'done'],
      ['1 busy', 'done'],
      ['1 busy', 'forecast'],
    ]);
  });

  it('lists what runs now and what is next', () => {
    const rows = [
      { key: 'r1', machine_id: 'm1', machine_name: 'b', slot: 2, label: 'b slot 2' },
    ];
    const s = nowAndNext(
      rows,
      [
        bar('unit', { state: 'running', start: at(-5) }),
        bar('lint', { state: 'forecast', start: at(30) }),
      ],
      T,
      () => '12:30',
    );
    expect(s.running).toBe('unit (slot 2)');
    expect(s.next).toBe('lint, about 12:30 (slot 2)');
  });
});
