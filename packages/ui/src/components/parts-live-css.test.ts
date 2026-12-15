// CRSP471: what the CSS of the live parts must keep: sizes from the type scale (UX-111), colours from tokens
// (UX-103), reduced motion for every loop and slide (UX-106).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const start = css.indexOf('/* CRSP471:');
const section = css.slice(start);

describe('CRSP471 section of components.css', () => {
  it('exists at the end of the file', () => {
    expect(start).toBeGreaterThan(0);
  });
  it('fixes no pixel font size (UX-111)', () => {
    const sizes = [...section.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1] ?? '');
    expect(sizes.length).toBeGreaterThan(5);
    // D605 (LOOK357): the row size token --ds-size-row is on the scale too; four rules use it, as the prototype does.
    for (const s of sizes) expect(s).toMatch(/var\(--ds-size-(?:\d|row)\)/);
  });
  it('has no colour literal (UX-103)', () => {
    expect(section).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });
  it('loops change only opacity and transform (UX-106)', () => {
    for (const m of section.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)) {
      const props = [...(m[1] ?? '').matchAll(/([a-z-]+):\s*[^;{]+;/g)].map((p) => p[1]);
      for (const p of props) expect(['opacity', 'transform']).toContain(p);
    }
  });
  it('stops every animation and slide under reduced motion', () => {
    const block =
      /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}\n@media \(forced-colors/.exec(
        section,
      )?.[1] ?? '';
    for (const cls of ['.ds-live__dot', '.ds-stepboard__card', '.ds-pooltree__token'])
      expect(block).toContain(cls);
    expect(block).toMatch(/animation:\s*none/);
    expect(block).toMatch(/transition:\s*none/);
  });
  it('keeps a pulse of 2 s or slower and fewer than 3 flashes a second', () => {
    const pulse = /ds-live-pulse\s+(\d+(?:\.\d+)?)s/.exec(section);
    expect(Number(pulse?.[1])).toBeGreaterThanOrEqual(2);
  });
});
