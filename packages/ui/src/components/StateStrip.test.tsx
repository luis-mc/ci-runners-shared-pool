// @vitest-environment jsdom
// Component 106 (CRSP509): the state strip groups a list by state, one block per state as wide as its share, and says
// each state in words with its count.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StateStrip, stateTally } from './StateStrip';
import type { StatusKind } from './Status';

afterEach(cleanup);

const rows: { kind: StatusKind; word: string }[] = [
  { kind: 'waiting', word: 'waiting' },
  { kind: 'running', word: 'running' },
  { kind: 'waiting', word: 'waiting' },
  { kind: 'ok', word: 'success' },
];

describe('StateStrip', () => {
  it('counts each state in the order it first appears', () => {
    expect(
      stateTally(rows, (r) => ({ key: r.word, ...r })).map((i) => [i.word, i.count]),
    ).toEqual([
      ['waiting', 2],
      ['running', 1],
      ['success', 1],
    ]);
  });

  it('draws a block per state as wide as its share and a legend in words', () => {
    const { container } = render(
      <StateStrip
        label="4 jobs"
        items={stateTally(rows, (r) => ({ key: r.word, ...r }))}
      />,
    );
    expect(screen.getByRole('img', { name: '4 jobs' })).toBeTruthy();
    const parts = [...container.querySelectorAll<HTMLElement>('.ds-state-strip__part')];
    expect(parts.map((p) => p.style.flexGrow)).toEqual(['2', '1', '1']);
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual([
      '◷ waiting 2',
      '▶ running 1',
      '✓ success 1',
    ]);
  });

  it('draws nothing for an empty list', () => {
    const { container } = render(<StateStrip label="0 jobs" items={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
