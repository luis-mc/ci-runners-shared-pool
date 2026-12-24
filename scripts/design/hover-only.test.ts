import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Nothing is shown only on hover (design system UX-50, LOOK504). A control or menu is drawn at every width and for
// every pointer, so no stylesheet rule may reveal something on `:hover` (display, visibility or opacity set to a
// shown value inside a `:hover` selector). Hover may still restyle a thing that is already drawn (colour, underline).
// The scan has no known list: main has no such rule, and a new one fails.
const root = join(import.meta.dirname, '..', '..');
const FOLDERS = ['packages/ui/src', 'apps/controller-console/src'];

function cssFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...cssFiles(p));
    else if (name.endsWith('.css')) out.push(p);
  }
  return out;
}

/** Selectors with :hover whose declarations reveal (display other than none, visibility visible, opacity 1). */
export function revealOnHover(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const found: string[] = [];
  for (const m of text.matchAll(/([^{}]*:hover[^{}]*)\{([^{}]*)\}/g)) {
    const body = m[2] ?? '';
    if (/display\s*:\s*(?!none)\S|visibility\s*:\s*visible|opacity\s*:\s*1\b/.test(body))
      found.push((m[1] ?? '').trim());
  }
  return found;
}

describe('nothing is shown only on hover (UX-50)', () => {
  it('the scan finds a reveal on hover and ignores a restyle', () => {
    expect(revealOnHover('.a:hover .b { display: block; }')).toHaveLength(1);
    expect(revealOnHover('.a:hover .b { opacity: 1; }')).toHaveLength(1);
    expect(revealOnHover('.a:hover { visibility: visible }')).toHaveLength(1);
    expect(revealOnHover('.a:hover { color: red; text-decoration: underline }')).toEqual(
      [],
    );
    expect(
      revealOnHover('/* .a:hover { display: block } */ .a { display: block }'),
    ).toEqual([]);
  });

  it('no stylesheet reveals anything on :hover', () => {
    const hits: string[] = [];
    for (const f of FOLDERS)
      for (const file of cssFiles(join(root, f)))
        for (const sel of revealOnHover(readFileSync(file, 'utf8')))
          hits.push(`${file}: ${sel}`);
    expect(hits, 'a control drawn only on hover: draw it at every width').toEqual([]);
  });
});
