import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { poolCountsSentence } from './poolWords';

afterEach(cleanup);

// R6.13: the four counts have a text equivalent; Now draws it in one polite live region (the shared LiveText part).
describe('pool counts as text', () => {
  it('says the four counts in one sentence', () => {
    expect(poolCountsSentence({ running: 2, starting: 0, queued: 3, noRunner: 1 })).toBe(
      '2 running, 0 starting, 3 queued, 1 with no runner that fits',
    );
  });
});
