// CRSP511: what the Bulletin Overview reads, from the controller's answers.
import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import {
  boardCounts,
  boardLanes,
  doctorList,
  machineCard,
  needsYouList,
  nextRows,
  stepOfWaiting,
  timelineView,
} from './poolView';

type Job = Schemas['Job'];
type Machine = Schemas['Machine'];

const job = (over: Partial<Job>): Job =>
  ({
    id: 1,
    repository: 'octo/app',
    job_name: 'lint',
    labels: [],
    state: 'queued',
    ...over,
  }) as Job;

const machine = (over: Record<string, unknown>): Machine =>
  ({
    id: 'm1',
    name: 'build-1',
    online: true,
    state: 'active',
    slots_used: 1,
    settings: { job_slots: 4, budget_cpu_pct: 80, budget_memory_pct: 80 },
    facts: { threads: 8, memory_bytes: 24 * 1024 ** 3 },
    load: { cpu_pct: 62, memory_pct: 62 },
    ...over,
  }) as unknown as Machine;

describe('the board', () => {
  it('puts a job with no runner for its labels, or on a machine that takes no jobs, in finding a runner; the rest in room', () => {
    expect(stepOfWaiting({ wait_reason: 'no_runner_with_labels' })).toBe('finding');
    expect(stepOfWaiting({ wait_reason: 'machine_drained' })).toBe('finding');
    expect(stepOfWaiting({ wait_reason: 'free_slot' })).toBe('room');
    expect(stepOfWaiting({ wait_reason: 'reserved' })).toBe('room');
  });
  it('lists every repository, even one with no job, with the jobs in their steps and the finished count', () => {
    const lanes = boardLanes(
      ['octo/app', 'octo/site'],
      [
        job({ id: 1, wait_reason: 'free_slot' }),
        job({ id: 2, job_name: 'build', state: 'running', started_at: 'x' }),
        job({ id: 3, job_name: 'tc', state: 'running' }),
        job({ id: 4, job_name: 'tf', wait_reason: 'no_runner_with_labels' }),
      ],
      new Map([['octo/app', 8]]),
    );
    expect(lanes.map((l) => l.name)).toEqual(['octo/app', 'octo/site']);
    expect(lanes[0]?.chips.map((c) => [c.name, c.step, c.tone])).toEqual([
      ['lint', 'room', 'warn'],
      ['build', 'running', 'info'],
      ['tc', 'starting', 'info'],
      ['tf', 'finding', 'problem'],
    ]);
    expect(lanes[0]?.finished).toBe(8);
    expect(lanes[1]).toMatchObject({ chips: [], finished: 0 });
    expect(boardCounts(lanes)).toEqual({ running: 2, waiting: 2, finished: 8 });
  });
  it('adds a repository the list does not know when it has a job', () => {
    expect(
      boardLanes([], [job({ repository: 'x/y' })], new Map()).map((l) => l.name),
    ).toEqual(['x/y']);
  });
});

describe('a machine card', () => {
  it('says the pool size in the title and CPU and Memory in cores and GiB', () => {
    const c = machineCard(machine({}), []);
    expect(c.title).toBe('build-1 8 CPU / 24 GiB');
    expect(c.cpu).toEqual({ text: '5 of 8', percent: 62 });
    expect(c.memory.text).toBe('14.9 of 24 GiB');
    expect(c.over).toBe(false);
  });
  it('is busy when half its slots run jobs, and over budget when its load passes the budget', () => {
    expect(machineCard(machine({ slots_used: 2 }), []).tone).toBe('info');
    expect(machineCard(machine({ slots_used: 1 }), []).tone).toBe('ok');
    const hot = machineCard(
      machine({
        load: { cpu_pct: 91, memory_pct: 91 },
        settings: { job_slots: 4, budget_cpu_pct: 75, budget_memory_pct: 75 },
      }),
      [],
    );
    expect([hot.over, hot.tone]).toEqual([true, 'problem']);
  });
  it('shows an offline machine as a problem and one that takes no jobs as waiting, with "not known" when it has no sample', () => {
    const off = machineCard(machine({ online: false }), []);
    expect([off.tone, off.status]).toEqual(['problem', 'offline']);
    const drained = machineCard(machine({ state: 'drained', load: undefined }), []);
    expect([drained.tone, drained.status, drained.cpu.text, drained.cpu.percent]).toEqual(
      ['warn', 'paused', 'not known', null],
    );
  });
});

describe('the lists', () => {
  it('names the jobs that start next with their clock time', () => {
    const rows = nextRows(
      [
        job({
          id: 2,
          job_name: 'b',
          queue_position: 2,
          wait_reason: 'no_runner_with_labels',
        }),
        job({ id: 1, job_name: 'a', queue_position: 1, wait_reason: 'free_slot' }),
      ],
      0,
    );
    expect(rows.map((r) => [r.job, r.status, r.tone, r.when])).toEqual([
      ['a', 'Waiting for room', 'warn', 'start not known'],
      ['b', 'No runner fits', 'problem', 'start not known'],
    ]);
  });
  it('lists an offline machine and one line per repository whose jobs wait for a label', () => {
    const list = needsYouList(
      [machine({ online: false, last_seen_at: '2026-11-28T22:14:00Z' })],
      [
        job({
          id: 1,
          repository: 'octo/infra',
          wait_reason: 'no_runner_with_labels',
          wait_text: 'pool-infra',
        }),
        job({
          id: 2,
          repository: 'octo/infra',
          wait_reason: 'no_runner_with_labels',
          wait_text: 'pool-infra',
        }),
        job({
          id: 3,
          repository: 'octo/data',
          wait_reason: 'no_runner_with_labels',
          wait_text: 'gpu, linux',
        }),
        job({ id: 4, wait_reason: 'free_slot' }),
      ],
    );
    expect(list).toHaveLength(3);
    expect(list[0]?.text).toMatch(
      /^build-1 is offline since \d{4}-\d\d-\d\d \d\d:\d\d\. Open it to bring it back\.$/,
    );
    expect(list[1]?.text).toBe(
      'octo/infra waits for a runner with the label pool-infra. Open the repository to fix its runs-on variable.',
    );
    expect(list[2]?.text).toContain('the labels gpu, linux');
  });
  it('turns doctor findings into Problem, Needs you and Note lines and leaves out the ones that are ok', () => {
    const f = (severity: string, title: string) =>
      ({
        check: 'machine.online',
        subject: { kind: 'machine', id: 'm1', name: 'm' },
        severity,
        title,
        detail: 'why',
        fix: { text: 'Fix it', link: '/pool/machines/m1' },
      }) as Schemas['DoctorFinding'];
    const list = doctorList([
      f('fail', 'a'),
      f('warn', 'b'),
      f('info', 'c'),
      f('ok', 'd'),
    ]);
    expect(list.map((x) => [x.title, x.severity, x.action, x.to])).toEqual([
      ['a', 'problem', 'Fix it', '/pool/machines/m1'],
      ['b', 'needs-you', 'Fix it', '/pool/machines/m1'],
      ['c', 'note', 'Fix it', '/pool/machines/m1'],
    ]);
  });
});

describe('the timeline', () => {
  it('names a slot row "slot n" and the row without a slot "waiting", and keeps each bar to its row', () => {
    const t = timelineView(
      {
        now: '2026-11-29T14:32:00Z',
        from: '2026-11-29T11:32:00Z',
        to: '2026-11-29T17:32:00Z',
        more_before: false,
        rows: [
          {
            key: 'm1:1',
            machine_id: 'm1',
            machine_name: 'm',
            slot: 1,
            label: 'm slot 1',
          },
          { key: 'm1:waiting', machine_id: 'm1', machine_name: 'm', label: 'm waiting' },
        ],
        bars: [
          {
            id: 'b',
            job_id: 7,
            row_id: 'm1:1',
            state: 'done',
            label: 'x',
            start: '2026-11-29T12:00:00Z',
            end: '2026-11-29T12:05:00Z',
          },
        ],
      },
      0,
    );
    expect(t.rows.map((r) => [r.label, r.waiting])).toEqual([
      ['slot 1', false],
      ['waiting', true],
    ]);
    expect(t.bars[0]).toMatchObject({
      id: 'b',
      rowKey: 'm1:1',
      state: 'done',
      label: 'x',
      startMs: Date.parse('2026-11-29T12:00:00Z'),
      endMs: Date.parse('2026-11-29T12:05:00Z'),
    });
    // The bar is a button now: it carries no address.
    expect(t.bars[0]).not.toHaveProperty('to');
    expect(t.toMs - t.fromMs).toBe(6 * 3_600_000);
  });
});
