// CRSP500 (LOOK25, CORE-7, UX-16): a check box or round choice draws its small box inside a hit area, and the rule
// that pulls the area left must pull it by exactly the inset of the drawn box, so the drawn left edge is the text
// column's left edge. The browser check is the measurement spec of the PR; this test holds the numbers the CSS keeps.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

function rule(selector: string): string {
  const at = css.indexOf(selector);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  return css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
}
const calc = (body: string, prop: string): string => {
  const m = new RegExp(`${prop}:\\s*(calc\\([^;]+\\));`).exec(body);
  if (!m?.[1]) throw new Error(`no ${prop}`);
  return m[1].replace(/\s+/g, ' ');
};

describe('a choice row keeps its drawn box on the text edge', () => {
  it('pulls the hit area left by the inset the box is drawn at', () => {
    const pull = calc(
      rule(
        '.ds-choice__row:not([data-card], [data-structured]) > :is(.ds-checkbox, .ds-radio) {',
      ),
      'margin-inline-start',
    );
    const inset = calc(
      rule('.ds-checkbox::before,\n.ds-radio::before {'),
      'inset-inline-start',
    );
    // Drawn inset is (target - icon) / 2; the pull is its negative: (icon - target) / 2.
    expect(inset).toBe('calc((var(--ds-target-min) - var(--ds-icon-size)) / 2)');
    expect(pull).toBe('calc((var(--ds-icon-size) - var(--ds-target-min)) / 2)');
  });

  it('draws the hit area itself with no border, no background and no padding', () => {
    const r = rule('.ds-checkbox,\n.ds-radio {');
    expect(r).toMatch(/border: 0;/);
    expect(r).toMatch(/background: none;/);
    expect(r).toMatch(/margin: 0;/);
    expect(r).toMatch(/inline-size: var\(--ds-target-min\);/);
  });

  it('keeps one offset rule only (no second rule on top)', () => {
    const count = css.split('> :is(.ds-checkbox, .ds-radio)').length - 1;
    expect(count).toBe(1);
  });
});
