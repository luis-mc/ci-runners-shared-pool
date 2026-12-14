// LOOK359 (LOOK280, LOOK284): the CRT axis and the 80s Terminal. The CSS is read as text: Off draws no overlay, Subtle and
// Full differ, reduced motion stills the animation, Phosphor has no glass or glow of its own, and the three machine
// schemes keep all text at 4.5:1 or more.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyLookRoot } from '../layouts';
import { LAYOUT_ORDER, resolveLook } from '../layouts/registry';
import { defaultCrtOf, MACHINE_SCHEME_CHOICES, SCHEME_CHOICES } from '../themes';

const read = (...p: string[]) => readFileSync(join(import.meta.dirname, ...p), 'utf8');
const crt = read('crt.css');
const eighties = read('eighties.css');
const machines = read('..', 'layouts', 'current', 'eighties.tokens.css');
const phosphor = read('..', 'layouts', 'phosphor', 'phosphor.css');

/** The rules of a stylesheet as [selector, body] pairs; at-rule wrappers are flattened. */
function rules(css: string): [string, string][] {
  const out: [string, string][] = [];
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = re.exec(bare); m; m = re.exec(bare))
    out.push([(m[1] as string).replace(/\s+/g, ' ').trim(), (m[2] as string).trim()]);
  return out;
}

describe('CRT defaults per layout (LOOK359)', () => {
  it('opens Terminal and Phosphor Full, every other layout Off', () => {
    for (const slug of LAYOUT_ORDER)
      expect(resolveLook({ layout: slug }).crt).toBe(
        slug === 'current' || slug === 'phosphor' ? 'full' : 'off',
      );
    expect(defaultCrtOf('radar')).toBe('off');
    expect(defaultCrtOf('unknown')).toBe('off');
  });

  it('opens a fresh Terminal in Micro (C64) with CRT Full', () => {
    const look = resolveLook();
    expect(look.layout.slug).toBe('current');
    expect(look.themeId).toBe('micro-c64');
    expect(look.crt).toBe('full');
  });

  it('keeps a saved CRT, and ignores a value it does not know', () => {
    expect(resolveLook({ layout: 'radar', crt: 'subtle' }).crt).toBe('subtle');
    expect(resolveLook({ layout: 'current', crt: 'off' }).crt).toBe('off');
    expect(resolveLook({ layout: 'current', crt: 'max' }).crt).toBe('full');
  });

  it('keeps the scheme of a look saved before the CRT layer and gives it its layout default', () => {
    const old = resolveLook({
      layout: 'current',
      theme: 'terminal-dracula',
      mode: 'dark',
    });
    expect(old.themeId).toBe('terminal-dracula');
    expect(old.crt).toBe('full');
    expect(resolveLook({ layout: 'bulletin', theme: 'nord' })).toMatchObject({
      themeId: 'nord',
      crt: 'off',
    });
  });

  it('keeps a scheme picked after the layout', () => {
    for (const slug of LAYOUT_ORDER)
      expect(resolveLook({ layout: slug, theme: 'ibm-amber' }).themeId).toBe('ibm-amber');
  });

  it('writes data-crt and the machine scheme attributes on the root', () => {
    const root = document.createElement('html');
    applyLookRoot(
      resolveLook({ layout: 'current', theme: 'vt100-green', crt: 'subtle' }),
      root,
    );
    expect(root.getAttribute('data-crt')).toBe('subtle');
    expect(root.getAttribute('data-theme-id')).toBe('vt100-green');
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(root.hasAttribute('data-pal')).toBe(false);
    applyLookRoot(resolveLook({ layout: 'radar' }), root);
    expect(root.getAttribute('data-crt')).toBe('off');
  });
});

describe('the machine schemes (LOOK359, D516)', () => {
  it('join the scheme list after the six palettes', () => {
    const ids = SCHEME_CHOICES.map((s) => s.id);
    expect(MACHINE_SCHEME_CHOICES.map((m) => m.id)).toEqual([
      'vt100-green',
      'ibm-amber',
      'micro-c64',
    ]);
    expect(ids.slice(12, 15)).toEqual(['vt100-green', 'ibm-amber', 'micro-c64']);
    expect(MACHINE_SCHEME_CHOICES.map((m) => m.name)).toEqual([
      'VT100 green',
      'IBM amber',
      'Micro (C64)',
    ]);
  });

  const lum = (hex: string): number => {
    const c = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return (
      0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number)
    );
  };
  const ratio = (a: string, b: string): number => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  it('keep all text at 4.5:1 or more', () => {
    for (const m of MACHINE_SCHEME_CHOICES) {
      const block = rules(machines).find(([sel]) =>
        sel.includes(`data-theme-id='${m.id}'`),
      );
      expect(block, m.id).toBeDefined();
      const tok = Object.fromEntries(
        [
          ...(block as [string, string])[1].matchAll(
            /--ds-color-([a-z-]+): (#[0-9a-f]{6});/g,
          ),
        ].map((x) => [x[1], x[2]]),
      ) as Record<string, string>;
      const need = (fg: string, bg: string) =>
        expect(
          ratio(tok[fg] as string, tok[bg] as string),
          `${m.id} ${fg} on ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
      for (const bg of ['page', 'surface']) {
        need('text', bg);
        need('text-muted', bg);
        need('primary', bg);
      }
      need('on-primary', 'primary');
      for (const t of ['done', 'running', 'needs-you', 'problem', 'note']) {
        need(`on-${t}`, t);
        need(`on-${t}-tint`, `${t}-tint`);
      }
    }
  });
});

describe('the CRT layer (LOOK359, LOOK284)', () => {
  const overlay = rules(crt).filter(([sel]) => /::before|::after/.test(sel));

  it('draws an overlay only for Subtle and Full, never for Off', () => {
    expect(overlay.length).toBeGreaterThan(0);
    for (const [sel] of overlay) {
      expect(sel).not.toContain("data-crt='off'");
      if (!sel.includes('.ds-h1::after')) expect(sel).toMatch(/data-crt='(subtle|full)'/);
    }
    expect(crt).not.toMatch(/data-crt='off'/);
  });

  it('draws Subtle and Full differently, both in the overlay and in the text glow', () => {
    const body = (sel: string) => rules(crt).find(([s]) => s === sel)?.[1];
    expect(body(":root[data-crt='subtle']::before")).toBeDefined();
    expect(body(":root[data-crt='full']::before")).toBeDefined();
    expect(body(":root[data-crt='subtle']::before")).not.toBe(
      body(":root[data-crt='full']::before"),
    );
    expect(body(":root[data-crt='subtle'] body")).not.toBe(
      body(":root[data-crt='full'] body"),
    );
    expect(body(":root[data-crt='full']::before")).toContain('animation:');
    expect(body(":root[data-crt='subtle']::before")).not.toContain('animation');
  });

  it('stills the flicker, the band and the cursor blink under reduced motion', () => {
    const block = crt.slice(crt.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block).toContain('animation: none');
    expect(block).toContain('::after');
    expect(block).toContain('.ds-view-frame__crt');
    expect(block).toContain('.ds-h1::after');
  });

  it('uses no raw rgba colour (design-system-follow)', () => {
    expect(crt).not.toMatch(/rgba?\(/);
    expect(crt).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('takes no clicks and draws the layer inside the frame in API full screen', () => {
    expect(crt).toContain('pointer-events: none');
    expect(crt).toMatch(/\.ds-view-frame\[data-full='api'\] \.ds-view-frame__crt/);
  });
});

describe('the 80s Terminal shape (LOOK359, D518)', () => {
  it('is scoped to the Terminal layout', () => {
    for (const [sel] of rules(eighties).filter(
      ([s]) => !s.startsWith('@font-face') && s !== '',
    ))
      for (const part of sel.split(/,(?![^(]*\))/))
        expect(part.trim(), part).toContain("data-layout='current'");
  });

  it('uses the bitmap face with IBM Plex Mono as fallback, upper-case heads, box drawing and a block cursor', () => {
    expect(eighties).toContain("'Terminal VT323', 'IBM Plex Mono'");
    expect(eighties).toContain('text-transform: uppercase');
    expect(eighties).toContain("'\\2524 '");
    expect(eighties).toContain("'\\2588'");
    expect(eighties).toContain('var(--ds-color-on-primary)');
  });

  it('ships the face with its licence', () => {
    const licence = read('fonts', 'OFL.txt');
    expect(licence).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(
      readFileSync(join(import.meta.dirname, 'fonts', 'VT323.ttf')).length,
    ).toBeGreaterThan(1000);
  });
});

describe('Phosphor has no glass or glow of its own (LOOK284)', () => {
  it('draws no scanlines, band or overlay and gates every glow on CRT', () => {
    expect(phosphor).not.toContain('ph-scan');
    expect(phosphor).not.toContain('ph-roll');
    expect(phosphor).not.toMatch(/\.ds-frame::after/);
    expect(phosphor).not.toMatch(/body::before/);
  });

  it('has no literal text-shadow, so CRT Off (all glow tokens none) draws none', () => {
    const decl = [...phosphor.matchAll(/text-shadow:\s*([^;]+);/g)].map((m) =>
      (m[1] as string).trim(),
    );
    expect(decl.length).toBeGreaterThan(0);
    for (const d of decl)
      expect(d).toMatch(/^(none|var\(--ph-(glow|logo-glow|head-glow)\))$/);
    const off = rules(phosphor).find(
      ([sel]) => sel === ":root.layout-phosphor[data-crt='off']",
    );
    expect(off?.[1]).toMatch(/--ph-glow: none/);
    expect(off?.[1]).toMatch(/--ph-logo-glow: none/);
    expect(off?.[1]).toMatch(/--ph-head-glow: none/);
  });
});
