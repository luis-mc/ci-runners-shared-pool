// @vitest-environment jsdom
// CRSP412: numbered steps (component 75) and the wizard step row (component 4) have their own classes. When both
// were `.ds-steps`, the numbered steps' grid stacked every wizard step on its own row at phone width, and the wizard's
// wide-screen column flow laid a suggestion's path forward sideways.
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Steps } from './Steps';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

describe('numbered steps (component 75)', () => {
  it('draws a numbered list with its own classes, never the wizard step row class', () => {
    render(<Steps label="Path forward" steps={['Open Setup.', 'Raise the slots.']} />);
    const list = screen.getByRole('list', { name: 'Path forward' });
    expect(list.className).toBe('ds-numsteps');
    expect(list.querySelectorAll('.ds-numsteps__item')).toHaveLength(2);
    expect(list.querySelector('[class^="ds-steps"]')).toBeNull();
  });

  it('keeps its style rules on .ds-numsteps, so the wizard step row keeps its own layout', () => {
    const start = css.indexOf('/* Component 75: numbered steps. */');
    const end = css.indexOf('/* Component 76', start);
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, end);
    expect(block).toContain('.ds-numsteps');
    expect(block).not.toMatch(/\.ds-steps\b/);
  });
});
