// D477 (LOOK266): the frame's two optional slots, the status line and the ruler row. Both are drawn by the one frame in
// every layout, hidden by the shared CSS, and turned on by a look in its CSS only: Mission Control turns on the status
// line, the Worksheet turns on the ruler row, no other look turns either on and no look has TSX of its own for them.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { FrameAttention } from '../../components/Shell';
import { Frame } from './Frame';

afterEach(cleanup);

const attention: FrameAttention = {
  tone: 'problem',
  word: 'Problem',
  items: [
    {
      id: 'a',
      text: 'build-01 is offline.',
      action: 'Open',
      to: '/pool/timeline?show=jobs',
    },
    { id: 'b', text: 'No runner has the labels.', action: 'Open', to: '/repositories' },
  ],
};

const draw = (a?: FrameAttention) =>
  render(
    <MemoryRouter>
      <Frame header={<header>h</header>} menu={<nav>m</nav>} attention={a}>
        <p>page</p>
        <button type="button">go</button>
      </Frame>
    </MemoryRouter>,
  );

describe('frame slot: status line (D477)', () => {
  it('is drawn over the page, before the banner, while something needs the owner', () => {
    const { container } = draw(attention);
    const slot = container.querySelector('.ds-frame-status');
    expect(slot).not.toBeNull();
    expect(slot?.getAttribute('data-frame-slot')).toBe('status-line');
    expect(slot?.getAttribute('data-tone')).toBe('problem');
    expect(slot?.querySelector('h2')?.textContent).toBe('build-01 is offline.');
    expect(slot?.querySelectorAll('.ds-frame-status__more')).toHaveLength(1);
    const main = container.querySelector('main');
    expect(
      (slot as Node).compareDocumentPosition(main as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it('is not drawn when nothing needs the owner', () => {
    expect(draw().container.querySelector('.ds-frame-status')).toBeNull();
  });
});

describe('frame slot: ruler row (D477)', () => {
  it('is drawn before the main column with its letters as a counter, not as text', () => {
    const { container } = draw();
    const ruler = container.querySelector('.ds-frame-ruler');
    expect(ruler?.getAttribute('data-frame-slot')).toBe('ruler-row');
    expect(ruler?.getAttribute('aria-hidden')).toBe('true');
    expect(ruler?.textContent).toBe('');
    expect(container.querySelectorAll('.ds-frame-ruler__l').length).toBeGreaterThan(1);
  });
  it('follows the focus: the address and the text under the cursor, the column lit', () => {
    const { container } = draw();
    fireEvent.focusIn(container.querySelector('button') as HTMLElement);
    const addr = container.querySelector('.ds-frame-ruler__addr')?.getAttribute('data-v');
    expect(addr).toMatch(/^[A-P][1-9]\d*$/);
    expect(container.querySelector('.ds-frame-ruler__text')?.getAttribute('data-v')).toBe(
      'go',
    );
    expect(
      container.querySelectorAll('.ds-frame-ruler__l[data-lit="true"]'),
    ).toHaveLength(1);
  });
});

describe('frame slots in the CSS: on in the looks that use them, absent in the others (D477)', () => {
  const root = join(import.meta.dirname, '..');
  const cssOf = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return f === 'fonts' ? [] : cssOf(p);
      return p.endsWith('.css') ? [p] : [];
    });
  const layouts = readdirSync(root).filter((f) => statSync(join(root, f)).isDirectory());
  const turnsOn = (slot: string) =>
    layouts.filter((l) =>
      cssOf(join(root, l)).some((f) => {
        const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        return new RegExp(
          String.raw`:root\[data-layout='${l}'\][^{}]*\.${slot}\s*\{[^}]*display:\s*(?!none)`,
        ).test(css);
      }),
    );
  it('hides both in the shared CSS', () => {
    const css = readFileSync(join(root, '..', 'components.css'), 'utf8');
    expect(css).toMatch(/\.ds-frame-status,\s*\.ds-frame-ruler\s*\{\s*display:\s*none;/);
  });
  it('only Mission Control turns on the status line', () => {
    expect(turnsOn('ds-frame-status')).toEqual(['mission']);
  });
  it('only the Worksheet turns on the ruler row', () => {
    expect(turnsOn('ds-frame-ruler')).toEqual(['sheet']);
  });
  it('no layout has TSX of its own for either slot', () => {
    for (const l of layouts) {
      if (l === 'current') continue;
      const tsx = (function walk(d: string): string[] {
        return readdirSync(d).flatMap((f) => {
          const p = join(d, f);
          if (statSync(p).isDirectory()) return walk(p);
          return /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [];
        });
      })(join(root, l));
      for (const f of tsx)
        expect(readFileSync(f, 'utf8'), f).not.toMatch(/ds-frame-(status|ruler)/);
    }
  });
});
