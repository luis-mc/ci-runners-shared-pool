// LOOK504 (UX-58): a status is a word, a glyph and a colour; the word is always there, colour never stands alone.
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Status, STATUS_GLYPH, type StatusKind } from './Status';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const KINDS: StatusKind[] = ['ok', 'waiting', 'failed', 'info', 'running'];

describe('Status (UX-58)', () => {
  it('uses the glyphs the rule names', () => {
    expect(KINDS.map((k) => STATUS_GLYPH[k])).toEqual(['✓', '◷', '✕', 'ⓘ', '▶']);
  });
  it.each(KINDS)('%s draws its glyph and its word', (kind) => {
    const { container } = render(<Status kind={kind} word={`word-${kind}`} />);
    expect(container.textContent).toContain(STATUS_GLYPH[kind]);
    expect(screen.getByText(`word-${kind}`)).toBeTruthy();
  });
  it.each(KINDS)('%s in icon form keeps the word for screen readers', (kind) => {
    render(<Status kind={kind} word={`word-${kind}`} iconOnly />);
    expect(screen.getByRole('img', { name: `word-${kind}` })).toBeTruthy();
  });
  it('every kind has a colour rule', () => {
    for (const k of KINDS) expect(css).toContain(`.ds-status[data-status='${k}']`);
  });
});
