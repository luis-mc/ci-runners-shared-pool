import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Stale } from './Stale';

describe('Stale', () => {
  it('marks its content stale while on, and keeps it in the page', () => {
    const { container, rerender } = render(<Stale on>last result</Stale>);
    const box = container.querySelector('.ds-stale');
    expect(box?.getAttribute('data-stale')).toBe('true');
    expect(box?.textContent).toBe('last result');
    rerender(<Stale on={false}>last result</Stale>);
    expect(container.querySelector('.ds-stale')?.hasAttribute('data-stale')).toBe(false);
  });

  it('is a named region when it has a label', () => {
    const { getByRole } = render(
      <Stale on={false} label="To fix">
        rows
      </Stale>,
    );
    expect(getByRole('region', { name: 'To fix' }).textContent).toBe('rows');
  });
});
