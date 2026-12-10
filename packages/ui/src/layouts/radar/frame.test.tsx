// LOOK261 (D442): the Radar frame is gone (one frame for every layout, `current/Frame.tsx`); what stays is the check of its
// CSS file. The frame tests moved to the shared frame (`../frame.test.tsx`, proof table in the pull request).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { layoutScope } from '../../testing/layoutScope';
import { describe, expect, it } from 'vitest';

describe('frame.css', () => {
  const css = readFileSync(join(import.meta.dirname, 'frame.css'), 'utf8');
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(40);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(layoutScope('radar'));
  });
  it('holds no raw colour, sizes its text from the type scale and has its reduced motion block', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|rgba|hsl)\(/);
    expect(css).not.toMatch(/font-size:\s*\d+px/);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
