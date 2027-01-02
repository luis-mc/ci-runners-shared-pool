// Writes the generated colour block of the prototype's snapshot of the console stylesheet (src/themes-css/snap/ui/tokens.css)
// from the snapshot's own theme data (snap/ui/themeData.ts). LOOK303: the data carries `running` and `stripe`, which the
// console's generator (scripts/design/themes.ts) does not know yet. Run: node --experimental-strip-types scripts/gen-snap-themes.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { MARKERS, renderThemeCss } from './snap-themes.ts';

const file = new URL('../src/themes-css/snap/ui/tokens.css', import.meta.url);
const css = readFileSync(file, 'utf8');
const a = css.indexOf(MARKERS.START.split(' (')[0] as string);
const b = css.indexOf(MARKERS.END);
if (a < 0 || b < 0) throw new Error('tokens.css has no themes marker pair');
writeFileSync(
  file,
  css.slice(0, a) + renderThemeCss() + css.slice(b + MARKERS.END.length),
);
