// D476: the replacement scope check is as strict as the old one: a bare shared class, another layout's class or a
// look-alike prefix is refused.
import { describe, expect, it } from 'vitest';
import { layoutScope, topLevelParts } from './layoutScope';

describe('layoutScope (D476)', () => {
  const ok = [
    '.layout-radar .rdr-ws',
    '.layout-radar',
    ':root.layout-radar[data-theme-id="x"]',
    'html.layout-radar',
    ":root[data-layout='radar'] .ds-frame",
    ':root .rdr-gates',
    ':root a.rdr-chip',
    ":root [data-odd='true'] .rdr-sector",
  ];
  const bad = [
    '.ds-frame',
    'body .layout-radar',
    '.layout-radar-extra',
    '.layout-mission .rdr-ws',
    ":root[data-layout='mission'] .x",
    ':root',
    ':root:has(.x) .y',
    'a.rdr-chip',
  ];
  it.each(ok)('accepts %s', (s) => expect(layoutScope('radar').test(s)).toBe(true));
  it.each(bad)('refuses %s', (s) => expect(layoutScope('radar').test(s)).toBe(false));
  it('splits only on top-level commas', () => {
    expect(topLevelParts('.a:not(.b, .c), .d [x="1,2"]')).toEqual([
      '.a:not(.b, .c)',
      '.d [x="1,2"]',
    ]);
  });
});
