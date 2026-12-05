// @vitest-environment jsdom
// Component 115 (LOOK127, UX-116): the "I'll do it myself" fold, closed unless crsp cannot fix.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FoldedChecks, FoldedChecksOs } from './FoldedChecks';

afterEach(cleanup);

describe('FoldedChecks (component 115)', () => {
  it('is closed by default and open when asked', () => {
    const { container, rerender } = render(
      <FoldedChecks summary="I'll do it myself">steps</FoldedChecks>,
    );
    const d = () => container.querySelector('details')!;
    expect(d().open).toBe(false);
    expect(d().querySelector('summary')?.textContent).toBe("I'll do it myself");
    rerender(
      <FoldedChecks summary="I'll do it myself" open>
        steps
      </FoldedChecks>,
    );
    expect(d().open).toBe(true);
  });
  it('per-OS steps are an ordered list under the system name', () => {
    const { container } = render(
      <FoldedChecksOs os="Windows" steps={['Open Docker Desktop', 'Wait']} />,
    );
    expect(container.querySelector('b')?.textContent).toBe('Windows');
    expect(
      Array.from(container.querySelectorAll('ol > li')).map((l) => l.textContent),
    ).toEqual(['Open Docker Desktop', 'Wait']);
  });
});
