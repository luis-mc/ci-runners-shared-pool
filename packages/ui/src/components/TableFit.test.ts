// CRSP495 (UX-49, UX-72): the rules that keep a one-line table inside its pane. The browser check is `tableFit` in
// e2e/tests/web-console/ux-guards.ts; this test holds the numbers the CSS must keep, so a change that brings the old
// overflow back fails here first.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, '..', 'tokens.css'), 'utf8');

function rule(selector: string): string {
  const at = css.indexOf(selector);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  return css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
}

describe('a one-line table fits its pane', () => {
  it('puts the reason under the state word, in its own cell, at most 40ch wide (CRSP710)', () => {
    const value = rule(
      '.ds-table[data-one-line] .ds-table__value:has(> [data-long]) {\n    flex-direction: column',
    );
    expect(value).toMatch(/flex-direction: column/);
    expect(value).toMatch(/align-items: flex-start/);
    const r = rule('.ds-table[data-one-line] .ds-table__clip {\n    white-space: normal');
    expect(r).toMatch(/min-inline-size: 0/);
    expect(r).toMatch(/max-inline-size: 40ch/);
    expect(r).toMatch(/flex: none/);
    expect(r).not.toMatch(/flex: 1 1 36ch/);
  });

  it('gives a column with a reason at least 24ch, so its words never stack one per line (CRSP710)', () => {
    const r = rule(
      ".ds-table[data-one-line] td[data-kind='grow']:has(> .ds-table__value > [data-long]) {",
    );
    expect(r).toMatch(/24ch/);
  });

  it('scrolls a table inside its own HScroll box, never the page (CRSP710, LOOK223)', () => {
    const src = readFileSync(join(import.meta.dirname, 'Table.tsx'), 'utf8');
    expect(src).toMatch(/<HScroll label=\{`\$\{caption\}, scroll sideways`\}>/);
  });

  it('keeps the wide row-action column at 12rem, the same width for every button', () => {
    expect(tokens).toMatch(/--ds-row-action-width-wide: 12rem;/);
  });

  it('keeps a name of a fit cell whole up to 24 characters', () => {
    const r = rule(
      ".ds-table[data-one-line] td[data-kind='fit'] .ds-table__text .ds-link",
    );
    expect(r).toMatch(/inline-size: max-content/);
    expect(r).toMatch(/max-inline-size: 24ch/);
  });

  it("draws the button of a cell's long text as a small text button", () => {
    const r = rule(".ds-button:not([data-kind='danger']):not([data-kind='primary']) {");
    expect(r).toMatch(/border-color: transparent/);
    expect(r).toMatch(/text-decoration: underline/);
  });
});
