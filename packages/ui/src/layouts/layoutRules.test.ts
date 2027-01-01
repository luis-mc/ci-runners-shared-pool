// CRSP915: the guards of UX-102, UX-103, UX-105, UX-106, UX-108 and UX-111, one pass over every registered layout (a
// layout added to the registry is read at once, so it cannot skip a rule). Static: it reads the CSS and the registry
// and renders nothing. Each block says what it proves and, where the rule says more, what it does not prove yet.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { layoutScope, topLevelParts } from '../testing/layoutScope';
import { LAYOUTS, defaultThemeAlias } from './registry';

const SRC = join(import.meta.dirname, '..');

function cssFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== 'fonts') out.push(...cssFiles(p));
    } else if (name.endsWith('.css')) out.push(p);
  }
  return out.sort();
}

const noComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');

/** The CSS a layout owns: every .css file of its folder, comments dropped. */
function layoutCss(slug: string): { file: string; css: string }[] {
  return cssFiles(join(SRC, 'layouts', slug)).map((f) => ({
    file: f.slice(SRC.length + 1).replace(/\\/g, '/'),
    css: noComments(readFileSync(f, 'utf8')),
  }));
}

interface Rule {
  selector: string;
  body: string;
  inKeyframes: boolean;
}

/** Flat rule list of a stylesheet: nested @media/@supports/@layer rules are read, @keyframes and @font-face bodies are kept as one rule. */
function rules(css: string, inKeyframes = false): Rule[] {
  const out: Rule[] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const head = css.slice(i, open).split(';').pop()?.trim() ?? '';
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth > 0) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}') depth--;
      j++;
    }
    const body = css.slice(open + 1, j - 1);
    if (/^@(?:media|supports|layer|container)/.test(head)) out.push(...rules(body));
    else if (/^@keyframes/.test(head))
      out.push({ selector: head, body, inKeyframes: true });
    else if (head.startsWith('@')) out.push({ selector: head, body, inKeyframes: false });
    else out.push({ selector: head, body, inKeyframes });
    i = j;
  }
  return out;
}

const SLUGS = LAYOUTS.map((l) => l.slug);
// Relative colour syntax (`oklch(from var(--ds-color-x) ...)`) derives from the theme and is allowed (UX-103).
const COLOUR_LITERAL =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\((?!\s*from\b)/;

describe('the registry of layouts (UX-102)', () => {
  it('lists the ten layouts, each with its own root class and its own <slug>-default theme', () => {
    expect(LAYOUTS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(LAYOUTS.map((l) => l.rootClass)).size).toBe(LAYOUTS.length);
    expect(new Set(LAYOUTS.map((l) => l.theme)).size).toBe(LAYOUTS.length);
    for (const l of LAYOUTS) {
      expect(l.rootClass, l.slug).toMatch(/^layout-[a-z]+$/);
      expect(l.theme, l.slug).toBe(defaultThemeAlias(l.slug));
    }
  });

  // A theme owns only colour values: the token file of a layout is custom properties and nothing that moves, hides
  // or adds a part, in a dark block and a light block.
  it.each(SLUGS)(
    '%s: its theme file sets custom properties only, for dark and for light',
    (slug) => {
      const files = layoutCss(slug).filter((f) => f.file.endsWith('.tokens.css'));
      if (slug === 'current') {
        // Terminal's palettes are the generated block of current.css (gen-themes.ts), checked by themes.test.ts.
        expect(files).toHaveLength(1);
      } else
        expect(
          files.length,
          'a layout ships its theme as <slug>.tokens.css',
        ).toBeGreaterThan(0);
      for (const f of files) {
        let dark = false;
        let light = false;
        for (const r of rules(f.css)) {
          if (/light/.test(r.selector)) light = true;
          else dark = true;
          for (const d of r.body
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean))
            expect(d, `${f.file}: ${r.selector}`).toMatch(/^--[\w-]+\s*:/);
        }
        if (slug !== 'current')
          expect(dark && light, `${f.file} has a dark and a light block`).toBe(true);
      }
    },
  );
});

describe('a layout takes every colour from the theme (UX-103)', () => {
  it.each(SLUGS)('%s: no colour literal outside its theme data', (slug) => {
    for (const { file, css } of layoutCss(slug)) {
      // The tokens files are the theme data. Terminal's generated palette block (shape:start to shape:end, written by
      // gen-themes.ts from the theme data) is theme data too: the rest of current.css is held to the rule.
      if (file.endsWith('.tokens.css')) continue;
      let text = css;
      if (file.endsWith('current/current.css')) {
        const raw = readFileSync(join(SRC, file), 'utf8');
        const a = raw.indexOf('/* shape:start');
        const b = raw.indexOf('/* shape:end */');
        expect(a).toBeGreaterThanOrEqual(0);
        expect(b).toBeGreaterThan(a);
        text = noComments(raw.slice(0, a) + raw.slice(b));
      }
      expect(text, file).not.toMatch(COLOUR_LITERAL);
    }
  });

  it('the shared parts (components.css) hold no colour literal either', () => {
    expect(noComments(readFileSync(join(SRC, 'components.css'), 'utf8'))).not.toMatch(
      COLOUR_LITERAL,
    );
  });
});

describe('a layout restyles under its root class (UX-105)', () => {
  it.each(SLUGS)('%s: every selector starts with the layout root class', (slug) => {
    const byClass = layoutScope(
      (LAYOUTS.find((l) => l.slug === slug)?.rootClass ?? '').replace('layout-', ''),
    );
    const bySlug = layoutScope(slug);
    const scope = { test: (p: string) => byClass.test(p) || bySlug.test(p) };
    for (const { file, css } of layoutCss(slug)) {
      // Terminal's eighties.tokens.css is theme data, selected by the theme's own attributes (themes.test.ts reads it).
      if (slug === 'current' && file.endsWith('.tokens.css')) continue;
      for (const r of rules(css)) {
        if (r.inKeyframes || r.selector.startsWith('@')) continue;
        for (const part of topLevelParts(r.selector))
          expect(scope.test(part), `${file}: ${part}`).toBe(true);
      }
    }
  });
});

describe('motion in a layout stops when asked (UX-106, the part that holds today)', () => {
  // The Motion setting (LOOK415, D793) puts data-motion="off" on the root, from the user's choice or, on Follow
  // system, from prefers-reduced-motion (src/motion.test.ts). So the stop is a data-motion block, not a media query.
  // Not proved yet: loops change only opacity and transform (mission-pulse, px-frame-*, rdr-starting do not), the
  // 500 ms one-shot, forced-colors.
  const withLoops = SLUGS.filter((s) =>
    layoutCss(s).some(({ css }) => /@keyframes/.test(css)),
  );
  it('some layouts animate', () => expect(withLoops.length).toBeGreaterThanOrEqual(5));

  it.each(withLoops)(
    '%s: a data-motion="off" rule in its own CSS stills its animations',
    (slug) => {
      const stills = layoutCss(slug)
        .flatMap(({ css }) => rules(css))
        .filter(
          (r) =>
            /^:root\[data-motion='off'\]/.test(r.selector) &&
            /animation(?:-duration)?:\s*(?:none|0\.01ms)/.test(r.body),
        );
      expect(stills.length).toBeGreaterThan(0);
    },
  );

  it.each(withLoops)('%s: no loop runs faster than 3 times a second', (slug) => {
    for (const { file, css } of layoutCss(slug))
      for (const r of rules(css))
        for (const m of r.body.matchAll(/animation:\s*([^;]+);/g)) {
          const v = m[1] ?? '';
          if (!/infinite/.test(v) || /^none/.test(v)) continue;
          const secs = [
            ...v
              .replace(/var\(--ds-duration-loop\)/g, '1200ms')
              .matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g),
          ].map((t) => Number(t[1]) / (t[2] === 'ms' ? 1000 : 1));
          const dur = secs[0] ?? 0;
          expect(dur, `${file}: ${v}`).toBeGreaterThanOrEqual(1 / 3);
        }
  });
});

describe('a layout draws words only from content (UX-108, the part that holds today)', () => {
  // Not proved yet: the words in the layouts' .tsx files (overviewWords.ts, previews' labels).
  it.each(SLUGS)(
    '%s: CSS content strings hold glyphs, counters and key marks, no words',
    (slug) => {
      for (const { file, css } of layoutCss(slug))
        for (const m of css.matchAll(/\bcontent:\s*([^;}]+)[;}]/g)) {
          const strings = [...(m[1] ?? '').matchAll(/'([^']*)'|"([^"]*)"/g)].map(
            (s) => s[1] ?? s[2] ?? '',
          );
          for (const s of strings)
            expect(s, `${file}: content ${m[1]}`).not.toMatch(/[A-Za-z]{3,}/);
        }
    },
  );
});

describe('shared parts follow the text size (UX-111)', () => {
  const css = noComments(readFileSync(join(SRC, 'components.css'), 'utf8'));
  it('every font-size of the shared parts is on the type scale or relative', () => {
    const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) =>
      (m[1] ?? '').trim(),
    );
    expect(sizes.length).toBeGreaterThan(100);
    for (const s of sizes)
      expect(s, `font-size: ${s}`).toMatch(
        /^(?:inherit|[\d.]+em|var\(--ds-size-[\w-]+\)|calc\(.*var\(--ds-(?:size-[\w-]+|type-scale)\b.*\))$/,
      );
  });
  it('no shared part fixes its text in px through the font shorthand', () => {
    expect(css).not.toMatch(/(?<![-\w])font:\s*[^;]*\b\d+(?:\.\d+)?px/);
  });
});
