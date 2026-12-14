// @vitest-environment jsdom
// LOOK351: the part CSS Release A left (chip wrap LOOK276, pane columns align LOOK311, chips label, the top bar's live mark D508).
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PaneColumns } from './PaneColumns';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const block = css.slice(
  css.indexOf('/* BEGIN LOOK351'),
  css.indexOf('/* END LOOK351 */'),
);

describe('PaneColumns align (LOOK311)', () => {
  it('writes data-align only when asked, and CSS lets short panes keep their height', () => {
    const { container, rerender } = render(
      <PaneColumns>
        <p>a</p>
      </PaneColumns>,
    );
    expect(container.querySelector('.ds-pane-columns')?.hasAttribute('data-align')).toBe(
      false,
    );
    rerender(
      <PaneColumns align="start">
        <p>a</p>
      </PaneColumns>,
    );
    expect(container.querySelector('.ds-pane-columns')?.getAttribute('data-align')).toBe(
      'start',
    );
    expect(block).toMatch(
      /\.ds-pane-columns\[data-align='start'\]\s*\{\s*align-items: start;/,
    );
  });
});

describe('leftover part CSS (LOOK351 block)', () => {
  it('a chip longer than the line wraps its words and never widens the page (LOOK276)', () => {
    expect(block).toMatch(/\.ds-chips\s*\{\s*min-inline-size: 0;/);
    expect(block).toMatch(/\.ds-chip\s*\{\s*white-space: normal;/);
  });
  it('the chips label is one rule, at the row size, and the old rule is gone', () => {
    expect(css.match(/^\.ds-chips__label \{/gm)).toHaveLength(1);
    expect(block).toMatch(/\.ds-chips__label\s*\{[^}]*font-size: var\(--ds-size-3\)/);
  });
  it('the top bar live mark has the version size, Bulletin keeps its own, a phone gives it a line (D508)', () => {
    expect(block).toMatch(
      /:root \.ds-header \.ds-header__live-chip\s*\{\s*font-size: var\(--ds-size-3\)/,
    );
    expect(
      readFileSync(
        join(import.meta.dirname, '..', 'layouts/bulletin/bulletin.css'),
        'utf8',
      ),
    ).toMatch(
      /\.layout-bulletin \.ds-header \.ds-header__live-chip\s*\{\s*font: inherit/,
    );
    expect(block).toMatch(/@media \(max-width: 599px\)[\s\S]*grid-column: 1 \/ -1/);
  });
});
