// LOOK61: the words and numbers of the Overview parts.
import { describe, expect, it } from 'vitest';
import { machine } from '../../testing/mock';
import {
  jobNames,
  labelsInUse,
  sizeWords,
  startWord,
  untrackedWords,
} from './OverviewPanes';

const job = (over: Record<string, unknown>) =>
  ({
    id: 1,
    repository: 'o/a',
    run_id: 1,
    run_attempt: 1,
    github_job_id: 1,
    job_name: 'unit',
    labels: [],
    state: 'running',
    ...over,
  }) as Parameters<typeof jobNames>[1][number];

describe('Overview parts (LOOK61)', () => {
  it('writes the pool size of a machine, and nothing without its facts', () => {
    expect(
      sizeWords(machine({ facts: { threads: 6, memory_bytes: 9 * 1024 ** 3 } })),
    ).toBe('6 CPU / 9 GiB');
    expect(sizeWords(machine())).toBeUndefined();
  });

  it('titles a card with the pool size the owner set, before what the machine has (CRSP509)', () => {
    const m = machine({
      facts: { threads: 16, memory_bytes: 64 * 1024 ** 3 },
      settings: { ...machine().settings, pool_cpus: 8, pool_memory_gib: 24 },
    });
    expect(sizeWords(m)).toBe('8 CPU / 24 GiB');
  });

  it('names the jobs on a machine from the running list when the machine has none', () => {
    const m = machine({ id: 'm1' });
    expect(
      jobNames(m, [job({ machine_id: 'm1' }), job({ machine_id: 'm2', job_name: 'x' })]),
    ).toEqual(['unit']);
  });

  it('lists each routing label once, sorted', () => {
    expect(labelsInUse([{ labels: ['b', 'a'] }, { labels: ['a'] }])).toEqual(['a', 'b']);
  });

  it('gives a waiting job one word for why', () => {
    expect(startWord({ wait_reason: 'no_runner_with_labels' }).word).toBe(
      'No runner fits',
    );
    expect(startWord({ wait_reason: 'machine_drained' }).word).toBe(
      'Machine not taking jobs',
    );
    expect(startWord({ wait_reason: 'free_slot' }).word).toBe('Waiting for room');
    expect(startWord({}).word).toBe('Waiting');
  });
});

describe('Busy runners the pool does not track (OPS100)', () => {
  it('words a runner with the repository it serves, and one whose job is not known yet', () => {
    expect(
      untrackedWords({
        runner_id: 'r1',
        runner_name: 'pool-a',
        machine_name: 'build-1',
        repository: 'acme/other',
      }),
    ).toBe('pool-a on build-1 for acme/other');
    expect(
      untrackedWords({ runner_id: 'r2', runner_name: 'pool-b', machine_name: 'build-1' }),
    ).toBe('pool-b on build-1, job not known yet');
  });
});
