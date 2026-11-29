// @vitest-environment jsdom
// UX-100 (CRSP428): short choices sit in one row, picked from the data, never by a page.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ChoiceField, isShortChoiceRow, type Choice } from './Fields';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const c = (label: string, more: Partial<Choice> = {}): Choice => ({
  value: label,
  label,
  ...more,
});

describe('short choice row (UX-100)', () => {
  it('2 to 4 answers of one or two words are short', () => {
    expect(isShortChoiceRow([c('Linux'), c('Windows'), c('macOS')])).toBe(true);
    expect(isShortChoiceRow([c('25%'), c('50%'), c('75%'), c('100%')])).toBe(true);
    expect(isShortChoiceRow([c('Follow system'), c('Dark')])).toBe(true);
  });
  it('one answer, 5 or more, long names and anything beside the name keep rows (UX-22)', () => {
    expect(isShortChoiceRow([c('Only')])).toBe(false);
    expect(isShortChoiceRow(['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((l) => c(l)))).toBe(
      false,
    );
    expect(isShortChoiceRow([c('Linux'), c('Three words here')])).toBe(false);
    expect(isShortChoiceRow([c('A'), c('B', { description: 'About B.' })])).toBe(false);
    expect(isShortChoiceRow([c('A'), c('B', { detail: '10.0.0.1' })])).toBe(false);
    expect(isShortChoiceRow([c('A'), c('B', { preview: 'terminal' })])).toBe(false);
    expect(isShortChoiceRow([c('A'), c('B', { swatch: 'terminal' })])).toBe(false);
    expect(
      isShortChoiceRow([c('A'), c('B', { disabledReason: 'Not on this machine.' })]),
    ).toBe(false);
  });
  it('ChoiceField sets data-short from the data alone', () => {
    const { container, rerender } = render(
      <ChoiceField
        label="Operating system"
        value="Linux"
        onChange={() => {}}
        choices={[c('Linux'), c('Windows'), c('macOS')]}
      />,
    );
    expect(
      container.querySelector('fieldset.ds-choice')?.hasAttribute('data-short'),
    ).toBe(true);
    rerender(
      <ChoiceField
        label="Text size"
        value="M"
        onChange={() => {}}
        choices={['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((l) => c(l))}
      />,
    );
    expect(
      container.querySelector('fieldset.ds-choice')?.hasAttribute('data-short'),
    ).toBe(false);
  });
  it('the shared CSS lays a short list in a wrapping row that never breaks inside an answer', () => {
    const block = /\.ds-choice\[data-short\] \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(block).toContain('display: flex');
    expect(block).toContain('flex-wrap: wrap');
    expect(css).toMatch(
      /\.ds-choice\[data-short\] > \.ds-choice__row \{[^}]*white-space: nowrap/,
    );
  });
});
