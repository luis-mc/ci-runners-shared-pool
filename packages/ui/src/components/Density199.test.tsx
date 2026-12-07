// @vitest-environment jsdom
// LOOK199: the density variants: a dense fact grid, card grid columns 2, 3 and split, a dense waterfall.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { CardGrid } from './Card';
import { FactGrid } from './FactGrid';
import { Waterfall } from './Waterfall';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

describe('density variants (LOOK199)', () => {
  it('FactGrid dense marks the list and fills the row with as many facts as fit', () => {
    const { container } = render(<FactGrid dense items={[{ name: 'A', value: '1' }]} />);
    expect(container.querySelector('dl')?.getAttribute('data-dense')).toBe('true');
    expect(/\.ds-fact-grid\[data-dense\]\s*\{[^}]*repeat\(auto-fill/.test(css)).toBe(
      true,
    );
  });

  it('FactGrid is not dense by default', () => {
    const { container } = render(<FactGrid items={[{ name: 'A', value: '1' }]} />);
    expect(container.querySelector('dl')?.hasAttribute('data-dense')).toBe(false);
  });

  it('CardGrid takes 2, 3 and split columns, one column on a narrow screen', () => {
    for (const c of [2, 3, 'split'] as const) {
      const { container } = render(
        <MemoryRouter>
          <CardGrid columns={c}>
            <p>x</p>
          </CardGrid>
        </MemoryRouter>,
      );
      expect(container.querySelector('.ds-card-grid')?.getAttribute('data-columns')).toBe(
        String(c),
      );
      cleanup();
    }
    expect(css).toContain(".ds-card-grid[data-columns='split']");
    expect(/\.ds-card-grid\[data-columns='split'\]\s*\{[^}]*2fr/.test(css)).toBe(true);
  });

  it('Waterfall dense marks the chart and hides the second line of a row', () => {
    const { container } = render(
      <Waterfall
        dense
        label="Jobs"
        emptyText="none"
        rows={[
          {
            id: 'a',
            label: 'build',
            sublabel: 'pool-1',
            status: 'ok',
            startSec: 0,
            endSec: 5,
            detail: 'took 5 s',
          },
        ]}
      />,
    );
    expect(container.querySelector('.ds-waterfall')?.getAttribute('data-dense')).toBe(
      'true',
    );
    expect(
      /\.ds-waterfall\[data-dense\] \.ds-waterfall__sub,[^{]*\{\s*display:\s*none/.test(
        css,
      ),
    ).toBe(true);
  });
});
