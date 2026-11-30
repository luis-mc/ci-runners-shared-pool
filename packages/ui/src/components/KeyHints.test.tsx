// Component 41 forms: the bar (default), `inline` for the status line and `legend`.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KeyHints, KeyHintsProvider, useKeyHints } from './KeyHints';

afterEach(cleanup);

const items = [
  { keys: 'j / k', does: 'Move' },
  { keys: 'J/K', does: 'duplicate' },
  { keys: '?', does: 'Keys' },
];

function Page() {
  useKeyHints([{ keys: 'Enter', does: 'Open' }]);
  return null;
}

describe('KeyHints', () => {
  it('draws the fixed bar by default, each key once', () => {
    const { container } = render(<KeyHints items={items} />);
    expect(container.querySelector('footer.ds-keyhints')).not.toBeNull();
    expect(container.querySelectorAll('kbd')).toHaveLength(2);
  });

  it.each(['inline', 'legend'] as const)(
    '%s: a plain list with no bar of its own',
    (variant) => {
      const { container } = render(<KeyHints items={items} variant={variant} />);
      expect(container.querySelector('footer')).toBeNull();
      expect(container.querySelector('.ds-keyhints')).toBeNull();
      const list = container.querySelector(`ul.ds-keyhints-${variant}`);
      expect(list?.getAttribute('data-keyhints')).toBe(variant);
      expect(list?.querySelectorAll('button')).toHaveLength(0);
      expect(list?.textContent).toContain('Move');
    },
  );

  it('shows the keys a mounted page registered in the inline form too', () => {
    const { container } = render(
      <KeyHintsProvider>
        <Page />
        <KeyHints variant="inline" />
      </KeyHintsProvider>,
    );
    expect(container.querySelector('.ds-keyhints-inline')?.textContent).toContain('Open');
  });

  it('draws nothing when no key works, in every form', () => {
    for (const variant of ['bar', 'inline', 'legend'] as const) {
      const { container, unmount } = render(<KeyHints variant={variant} />);
      expect(container.textContent).toBe('');
      unmount();
    }
  });
});
