// @vitest-environment jsdom
// Component 116 (LOOK127): columns as many as fit, one on a phone, never wider than the page.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PaneColumns } from './PaneColumns';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

describe('PaneColumns (component 116)', () => {
  it('draws its children in one grid; two columns by default, three on ask', () => {
    const { container, rerender } = render(
      <PaneColumns>
        <p>a</p>
        <p>b</p>
      </PaneColumns>,
    );
    const g = container.querySelector('.ds-pane-columns')!;
    expect(g.getAttribute('data-columns')).toBe('2');
    expect(g.children).toHaveLength(2);
    rerender(
      <PaneColumns columns={3}>
        <p>a</p>
      </PaneColumns>,
    );
    expect(
      container.querySelector('.ds-pane-columns')?.getAttribute('data-columns'),
    ).toBe('3');
  });
  it('css: a column is at most the row (min(100%, ...)) and may shrink', () => {
    expect(css).toMatch(/\.ds-pane-columns \{[^}]*minmax\(min\(100%, 26rem\), 1fr\)/);
    expect(css).toMatch(
      /\.ds-pane-columns\[data-columns='3'\] \{[^}]*minmax\(min\(100%, 17rem\), 1fr\)/,
    );
    expect(css).toMatch(/\.ds-pane-columns > \* \{[^}]*min-inline-size: 0/);
  });
});
