// LOOK344 (port of LOOK287, LOOK303): the colour scheme list is named without the word Terminal, ids stay, and every
// palette of the theme data says how a running job is told (its own colour, or the accent colour with a stripe).
import { describe, expect, it } from 'vitest';
import { TERMINAL, TERMINAL_LIGHT, THEME_DATA } from './themeData';
import {
  SCHEME_CHOICES,
  TERMINAL_CHOICE_PREFIX,
  TERMINAL_PALETTE_CHOICES,
  THEME_CHOICES,
  resolveSchemeId,
} from './themes';

describe('the scheme list names (LOOK287)', () => {
  it('has no entry called Default and no name that starts with Terminal', () => {
    for (const list of [THEME_CHOICES, SCHEME_CHOICES]) {
      for (const t of list) {
        expect(t.name).not.toMatch(/^Terminal/);
        expect(t.name).not.toMatch(/default/i);
      }
    }
  });

  it('names the six palettes Green, Amber, Ice, btop, Dracula and Mocha, with the ids unchanged', () => {
    const palettes = THEME_CHOICES.filter((t) => t.id.startsWith(TERMINAL_CHOICE_PREFIX));
    expect(palettes.map((t) => t.name)).toEqual([
      'Green',
      'Amber',
      'Ice',
      'btop',
      'Dracula',
      'Mocha',
    ]);
    expect(palettes.map((t) => t.id)).toEqual(
      TERMINAL_PALETTE_CHOICES.map((p) => TERMINAL_CHOICE_PREFIX + p.id),
    );
    expect(palettes.map((t) => t.id)).toContain('terminal-amber');
  });

  it('an old `terminal-amber` link still resolves to itself', () => {
    expect(resolveSchemeId('terminal-amber')).toBe('terminal-amber');
  });
});

describe('the running colour of a palette (LOOK303, D531)', () => {
  const all = [
    ...THEME_DATA.flatMap((t) => [t.dark, t.light]),
    ...Object.values(TERMINAL),
    ...Object.values(TERMINAL_LIGHT),
  ];

  it('every palette has a running colour in hex', () => {
    for (const p of all) expect(p.running).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('a palette told by a stripe keeps the accent colour; a palette with distinct hues has a running colour of its own', () => {
    for (const p of all) {
      if (p.stripe) expect(p.running).toBe(p.primary);
      else expect(p.running).not.toBe(p.done);
    }
  });

  it('the single-colour looks are Phosphor, Green, Amber, Ice and btop; Dracula and Mocha have distinct hues', () => {
    expect(THEME_DATA.find((t) => t.id === 'phosphor')?.dark.stripe).toBe(true);
    for (const k of ['green', 'amber', 'ice', 'btop'] as const) {
      expect(TERMINAL[k].stripe, k).toBe(true);
      expect(TERMINAL_LIGHT[k].stripe, k).toBe(true);
    }
    for (const k of ['dracula', 'mocha'] as const) {
      expect(TERMINAL[k].stripe, k).toBeUndefined();
      expect(TERMINAL_LIGHT[k].stripe, k).toBeUndefined();
    }
  });
});
