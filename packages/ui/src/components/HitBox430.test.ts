// D428, D430 (CRSP753): a control drawn smaller than the touch target keeps its look and declares an invisible hit box
// of at least 44 by 44 px (UX-16, UX-93): the phone card link, the sort button of a narrow head cell, the compact tab.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const block = (start: string): string => {
  const at = css.indexOf(start);
  expect(at, start).toBeGreaterThanOrEqual(0);
  const rest = css.slice(at);
  return rest.slice(0, rest.indexOf('}'));
};

describe('declared hit boxes (D428, D430)', () => {
  it('gives a phone card link a 44 px box placed on its card, anchored to the link (D428)', () => {
    expect(
      block(
        ".ds-table[data-fold='lines'] tbody tr:not(.ds-table__expanded) {\n    position",
      ),
    ).toContain('position: relative');
    const link = block(".ds-table[data-fold='lines'] td a[href] {");
    expect(link).toContain('anchor-name: --ds-card-link');
    expect(link).toContain('anchor-scope: --ds-card-link');
    const box = block(".ds-table[data-fold='lines'] td a[href]::after {");
    expect(box).toContain('position: absolute');
    expect(box).toContain('position-anchor: --ds-card-link');
    expect(box).toContain('max(var(--ds-target-min), anchor-size(inline))');
    expect(box).toContain('max(var(--ds-target-min), anchor-size(block))');
    // kept inside the card: never scrolls the table, never cut by its edge
    expect(box).toMatch(/inset-inline-start: clamp\(\s*0px/);
    expect(box).toMatch(/inset-block-start: clamp\(\s*0px/);
    // the link stays a word in a line: its painted box is not grown
    expect(block(".ds-table[data-fold='lines'] td .ds-link {")).toContain(
      'min-block-size: 0',
    );
  });

  it('reaches a narrow sortable head cell to 44 px, never past the table end (D430)', () => {
    expect(block('.ds-table th[data-sortable] > .ds-table__sort::before {')).toContain(
      'inset-inline-start: min(0px, calc(100% - var(--ds-target-min)))',
    );
    const first = block(
      '.ds-table th[data-sortable]:first-child > .ds-table__sort::before {',
    );
    expect(first).toContain('z-index: 1');
    expect(first).toContain(
      'inset-inline-end: min(0px, calc(100% - var(--ds-target-min)))',
    );
  });

  it('gives the compact tab of a control row a 44 by 44 px box (D430)', () => {
    expect(block('.ds-page-controls > .ds-tabs .ds-tab {')).toContain(
      'position: relative',
    );
    const box = block('.ds-page-controls > .ds-tabs .ds-tab::after {');
    expect(box).toContain('position: absolute');
    expect(box).toContain(
      'inset-block: min(0px, calc((100% - var(--ds-target-min)) / 2))',
    );
    expect(box).toContain(
      'inset-inline: calc(max(0px, (var(--ds-target-min) - 100%) / 2) * -1)',
    );
  });
});
