// CRSP509: the items of Mission Control's status banner come from the machine list and the queue the console
// already reads; the tone is a problem while a machine is over its load budget.
import { formatDateTime } from '@crsp/ui';
import { describe, expect, it } from 'vitest';
import { machine } from '../testing/mock';
import { job } from '../testing/jobsData';
import { attentionOf } from './attention';

const seen = '2026-11-28T22:14:00Z';

describe('attentionOf', () => {
  it('is undefined when nothing needs the owner', () => {
    expect(
      attentionOf([machine()], [job({ state: 'queued', wait_reason: 'free_slot' })]),
    ).toBe(undefined);
  });

  it('lists each offline machine, then each repository that waits for a runner with its labels', () => {
    const a = attentionOf(
      [
        machine(),
        machine({ id: 'm3', name: 'build-linux-03', online: false, last_seen_at: seen }),
      ],
      [
        job({
          id: 1,
          repository: 'octo/infra',
          state: 'queued',
          wait_reason: 'no_runner_with_labels',
          labels: ['pool-infra'],
        }),
        job({
          id: 2,
          repository: 'octo/infra',
          state: 'queued',
          wait_reason: 'no_runner_with_labels',
          labels: ['pool-infra'],
        }),
        job({ id: 3, repository: 'octo/app', state: 'queued', wait_reason: 'free_slot' }),
      ],
    );
    expect(a?.tone).toBe('needs-you');
    expect(a?.word).toBe('Needs you');
    expect(a?.items.map((i) => [i.text, i.action, i.to])).toEqual([
      [
        `build-linux-03 is offline since ${formatDateTime(seen)}. Open it to bring it back.`,
        'Open',
        '/setup/pool/machines/m3',
      ],
      [
        'octo/infra waits for a runner with the label pool-infra. Open the repository to fix its runs-on variable.',
        'Open',
        '/setup/repositories',
      ],
    ]);
  });

  it('says Problem while an online machine is over its CPU budget', () => {
    const over = machine({
      id: 'm2',
      load: {
        memory_pct: 50,
        cpu_pct: 91,
        memory_known: true,
        cpu_known: true,
        sampled_at: seen,
        stale: false,
      },
    });
    const off = machine({
      id: 'm3',
      name: 'build-linux-03',
      online: false,
      last_seen_at: seen,
    });
    expect(attentionOf([over, off], [])?.tone).toBe('problem');
    expect(attentionOf([over, off], [])?.word).toBe('Problem');
    // over budget alone is not an item of the banner: the Doctor page says it
    expect(attentionOf([over], [])).toBe(undefined);
  });
});
