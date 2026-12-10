// CRSP786: a Clean up now always ends with a message; the Type reads the same on the list and the page.
import { describe, expect, it } from 'vitest';
import { cleanOutcomeText } from './RunnerPage';
import { typeText } from './kinds';

describe('cleanOutcomeText', () => {
  it('says the runner is clean', () => {
    expect(cleanOutcomeText('', false)).toEqual({
      tone: 'done',
      text: 'Cleaned up. The runner takes jobs again.',
    });
    expect(cleanOutcomeText(undefined, false).tone).toBe('done');
  });
  it('names what still holds the folder', () => {
    const o = cleanOutcomeText('C:\\work\\x is held by node.exe (pid 4120).', false);
    expect(o.tone).toBe('problem');
    expect(o.text).toBe(
      'Could not clean up. C:\\work\\x is held by node.exe (pid 4120).',
    );
  });
  it('says so when no result came in time', () => {
    const o = cleanOutcomeText('left C:\\work\\x', true);
    expect(o.tone).toBe('problem');
    expect(o.text).toContain('did not finish in 90 seconds');
  });
});

describe('typeText', () => {
  it('says the isolation word the list shows', () => {
    expect(typeText({ kind: 'persistent', isolation: 'container' })).toBe(
      'Persistent, container',
    );
    expect(typeText({ kind: 'persistent', isolation: 'persistent' })).toBe('Persistent');
  });
});
