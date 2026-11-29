// CRSP412: the console review's fixes in the shared stylesheet (no app CSS). Each rule is named by its ID.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const rule = (selector: string, last = false): string => {
  const at = last ? css.lastIndexOf(`${selector} {`) : css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf('}', at));
};

describe('console review CSS (CRSP412)', () => {
  it('stat grids fit their columns to the tiles they hold (CORE-7)', () => {
    // The card grid keeps auto-fill: auto-fit made the Caches tab loop on its own layout (design-layout e2e).
    expect(rule('.ds-card-grid')).toMatch(/repeat\(auto-fill,/);
    expect(rule('.ds-stat-grid')).toMatch(/repeat\(\s*auto-fit,/);
  });

  it('a field-grid box keeps its own height beside a taller choice list (component 43)', () => {
    expect(
      rule(
        '.ds-field-grid > .ds-field > :not(.ds-field__head, .ds-field__help, .ds-field__error)',
      ),
    ).toMatch(/align-self: start;/);
  });

  it('the phone header hides the key hint of Commands (UX-69)', () => {
    const phone = css.indexOf('.ds-header__commands > .ds-kbd {');
    expect(phone).toBeGreaterThan(-1);
    expect(css.slice(phone, css.indexOf('}', phone))).toMatch(/display: none;/);
    const media = css.lastIndexOf('@media', phone);
    expect(css.slice(media, phone)).toMatch(/max-width: 599px/);
  });

  it('on a phone the theme previews take the whole card width (UX-10)', () => {
    const at = css.indexOf(
      '.ds-choice__row[data-card] .ds-choice__previews {\n    grid-column: 1 / -1;',
    );
    expect(at).toBeGreaterThan(-1);
    expect(css.slice(css.lastIndexOf('@media', at), at)).toMatch(/max-width: 40rem/);
    expect(rule('.ds-choice__row[data-card] > .ds-choice__text')).toMatch(
      /display: contents;/,
    );
  });

  it('a stacked table row lets a long status word wrap in its column (UX-10)', () => {
    const at = css.indexOf('.ds-table td .ds-status {');
    expect(at).toBeGreaterThan(-1);
    expect(css.slice(at, css.indexOf('}', at))).toMatch(/white-space: normal;/);
    expect(css.slice(css.lastIndexOf('@media', at), at)).toMatch(/max-width: 599px/);
  });

  it('a key cap counts in its line, so the shortcut list of the ? overlay never scrolls (CRSP432, UX-97)', () => {
    const at = css.indexOf('\n.ds-kbd {');
    expect(at).toBeGreaterThan(-1);
    expect(css.slice(at, css.indexOf('}', at))).toMatch(/display: inline-block;/);
  });

  it('code that wraps has no scroll box of its own; only code marked not wrappable scrolls (LOOK75, CRSP432)', () => {
    expect(rule('.ds-pre')).toMatch(/overflow: visible;/);
    expect(rule('.ds-prose pre', true)).toMatch(/overflow: visible;/);
    expect(rule(".ds-pre[data-wrap='off']")).toMatch(/white-space: pre;/);
  });
});
