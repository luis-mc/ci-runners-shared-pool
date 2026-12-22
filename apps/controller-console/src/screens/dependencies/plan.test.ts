import { describe, expect, it } from 'vitest';
import { headline } from './plan';

type Check = Parameters<typeof headline>[0];
const check = (items: { name: string; state: string }[]): Check =>
  ({
    os: 'windows',
    start_only: false,
    items: items.map((i) => ({ ...i, why: '' })),
  }) as unknown as Check;

describe('headline', () => {
  it('names only what is missing', () => {
    expect(
      headline(
        check([
          { name: 'WSL2', state: 'missing' },
          { name: 'Docker', state: 'missing' },
        ]),
      ),
    ).toBe('This PC is missing WSL2 and Docker');
  });
  it('does not call an installed engine missing', () => {
    expect(
      headline(
        check([
          { name: 'WSL2', state: 'missing' },
          { name: 'Docker Desktop', state: 'stopped' },
        ]),
      ),
    ).toBe('This PC is missing WSL2. Docker Desktop is installed but not running');
  });
});
