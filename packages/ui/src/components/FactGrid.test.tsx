// @vitest-environment jsdom
// Component 107 (CRSP518): a fact grid is a description list, labels above values in the given order, two facts to
// a row and one on a narrow pane, with an accent bar at each fact's left.
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FactGrid } from './FactGrid';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

describe('FactGrid (component 107)', () => {
  it('draws a dl with one dt above one dd per fact, in order, values untouched', () => {
    const { container } = render(
      <FactGrid
        items={[
          { name: 'State', value: 'Taking jobs' },
          { name: 'Slots in use', value: <a href="/pool">2 of 4</a> },
          { name: 'Memory', value: '15.6 GiB' },
        ]}
      />,
    );
    const dl = container.querySelector('dl.ds-fact-grid')!;
    const items = Array.from(dl.querySelectorAll(':scope > .ds-fact-grid__item'));
    expect(items.map((i) => i.querySelector('dt')?.textContent)).toEqual([
      'State',
      'Slots in use',
      'Memory',
    ]);
    for (const i of items) {
      expect(i.firstElementChild?.tagName).toBe('DT');
      expect(i.lastElementChild?.tagName).toBe('DD');
    }
    expect(screen.getByRole('link', { name: '2 of 4' }).getAttribute('href')).toBe(
      '/pool',
    );
    expect(screen.getByText('15.6 GiB').tagName).toBe('DD');
  });

  it('a term help takes the place of the plain label', () => {
    render(
      <FactGrid
        items={[
          { name: 'Load budget', value: '80%', help: <button>Load budget</button> },
        ]}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Load budget' }).closest('dt'),
    ).toBeTruthy();
  });

  it('two columns, one under 30rem of pane width, and an accent bar on each fact', () => {
    expect(/\.ds-fact-grid__frame\s*\{[^}]*container-type:\s*inline-size/.test(css)).toBe(
      true,
    );
    expect(/\.ds-fact-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,/.test(css)).toBe(
      true,
    );
    expect(
      /@container \(max-width: 30rem\)\s*\{\s*\.ds-fact-grid\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/.test(
        css,
      ),
    ).toBe(true);
    expect(
      /\.ds-fact-grid__item\s*\{[^}]*border-inline-start:[^;]*--ds-color-primary/.test(
        css,
      ),
    ).toBe(true);
  });
  it('draws the footnote when a fact is unknown on the system (LOOK149)', () => {
    const { container } = render(
      <FactGrid
        unknownOn="macOS"
        items={[
          { name: 'Uptime', value: '*' },
          { name: 'Status', value: 'online' },
        ]}
      />,
    );
    expect(container.querySelector('.ds-fact-grid__note')?.textContent).toBe(
      '* Unknown on macOS: macOS does not report it to crsp.',
    );
  });
  it('draws no footnote when every fact is known, or when no system is named (LOOK149)', () => {
    const { container, rerender } = render(
      <FactGrid unknownOn="macOS" items={[{ name: 'Status', value: 'online' }]} />,
    );
    expect(container.querySelector('.ds-fact-grid__note')).toBeNull();
    rerender(<FactGrid items={[{ name: 'Uptime', value: '*' }]} />);
    expect(container.querySelector('.ds-fact-grid__note')).toBeNull();
  });
});
