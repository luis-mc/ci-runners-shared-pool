// Writes the generated parts of packages/ui/src/tokens.css (colours) and packages/ui/src/layouts/current/current.css (shape).
// Run: node --experimental-strip-types scripts/design/gen-themes.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { MARKERS, renderShapeCss, renderThemeCss } from './themes.ts';

function replaceBetween(file: URL, start: string, end: string, block: string): void {
  const css = readFileSync(file, 'utf8');
  const a = css.indexOf(start.split(' (')[0] as string);
  const b = css.indexOf(end);
  if (a < 0 || b < 0) throw new Error(`${file.pathname} has no ${end} marker pair`);
  writeFileSync(file, css.slice(0, a) + block + css.slice(b + end.length));
}

replaceBetween(
  new URL('../../packages/ui/src/tokens.css', import.meta.url),
  MARKERS.START,
  MARKERS.END,
  renderThemeCss(),
);
replaceBetween(
  new URL('../../packages/ui/src/layouts/current/current.css', import.meta.url),
  MARKERS.SHAPE_START,
  MARKERS.SHAPE_END,
  renderShapeCss(),
);
