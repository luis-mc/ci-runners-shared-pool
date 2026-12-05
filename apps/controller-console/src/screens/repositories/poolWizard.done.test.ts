import { describe, expect, it } from 'vitest';
import { doneSentence } from './poolWizard';

describe('doneSentence when no job uses the pool (T-27)', () => {
  it('says 0 of N jobs use the pool and asks for the switch', () => {
    const s = doneSentence('on', ['luis-mc/a'], undefined, false, [
      { name: 'luis-mc/a', jobs: 3 },
    ]);
    expect(s.tone).toBe('needs-you');
    expect(s.text).toContain('0 of 3 jobs use it');
    expect(s.text).toContain('Switch them to crsp runners');
    expect(s.text).not.toContain('run on the pool now');
  });

  it('keeps the success sentence when some job uses the pool', () => {
    const s = doneSentence('on', ['luis-mc/a'], undefined, false, []);
    expect(s.tone).toBe('done');
    expect(s.text).toBe('The jobs of luis-mc/a run on the pool now.');
  });

  it('names the count for several repositories', () => {
    const s = doneSentence('on', ['a/x', 'a/y'], undefined, false, [
      { name: 'a/x', jobs: 1 },
      { name: 'a/y', jobs: 2 },
    ]);
    expect(s.tone).toBe('needs-you');
    expect(s.text).toContain('they name only GitHub');
  });
});
