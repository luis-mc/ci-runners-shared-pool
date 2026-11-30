// Component 98: the Pool tree.
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PoolTree, type PoolTreeHandle } from './PoolTree';
import type { FoldMachine, PoolData, PoolNode } from './model';

afterEach(cleanup);

const n = (
  id: string,
  side: PoolNode['side'],
  parent: string | null,
  extra: Partial<PoolNode> = {},
): PoolNode => ({
  id,
  side,
  kind: 'x',
  label: id,
  tone: 'ok',
  parent,
  ...extra,
});
const data: PoolData = {
  nodes: [
    n('repo', 'work', null),
    n('j1', 'work', 'repo'),
    n('sys', 'pool', null),
    n('m1', 'pool', 'sys'),
    n('m2', 'pool', 'sys'),
  ],
  links: [{ from: 'j1', to: 'm1' }],
};
const machines: FoldMachine[] = [
  { id: 'm1', worst: 'busy', jobs: 1, system: { id: 'a', name: 'Alpha' } },
  { id: 'm2', worst: 'offline', jobs: 0, system: { id: 'a', name: 'Alpha' } },
];

describe('PoolTree', () => {
  it('lights the route of a selected row and dims the rest', async () => {
    const { container } = render(<PoolTree data={data} />);
    await userEvent.click(screen.getByRole('button', { name: /j1/ }));
    const lit = [...container.querySelectorAll('[data-lit="true"]')].map(
      (e) => e.textContent,
    );
    expect(lit.some((t) => t?.includes('m1'))).toBe(true);
    expect(container.querySelector('[data-dim="true"]')?.textContent).toContain('m2');
    expect(screen.getByRole('complementary', { name: 'j1' })).toBeTruthy();
  });
  it('selects a node by id for the command line, and opens its ancestors', () => {
    const ref = createRef<PoolTreeHandle>();
    render(<PoolTree data={data} handleRef={ref} />);
    act(() => ref.current?.select('m2'));
    expect(screen.getByRole('complementary', { name: 'm2' })).toBeTruthy();
    act(() => ref.current?.select(null));
    expect(screen.queryByRole('complementary')).toBeNull();
  });
  it('folds and opens a branch with the keyboard-reachable twist', async () => {
    render(<PoolTree data={data} />);
    expect(screen.getByRole('button', { name: /m1/ })).toBeTruthy();
    const pool = screen.getByRole('tree', { name: 'Pool' });
    await userEvent.click(within(pool).getAllByRole('button', { name: 'Close' })[0]!);
    expect(within(pool).queryByRole('button', { name: /m1/ })).toBeNull();
  });
  it('folds a big pool into closed groups that show the worst state, and opens one', async () => {
    render(<PoolTree data={data} fold="system" machines={machines} />);
    const pool = screen.getByRole('tree', { name: 'Pool' });
    expect(within(pool).getByText('Alpha')).toBeTruthy();
    expect(within(pool).getByText('2 machines')).toBeTruthy();
    expect(within(pool).queryByRole('button', { name: /m1/ })).toBeNull();
    const group = within(pool).getByText('Alpha').closest('li')!;
    expect(group.getAttribute('data-tone')).toBe('problem');
    await userEvent.click(within(group).getByRole('button', { name: 'Open' }));
    expect(within(pool).getByRole('button', { name: /m1/ })).toBeTruthy();
  });
  it('shows one side only, and the route as chips for a phone', () => {
    const { container, rerender } = render(<PoolTree data={data} only="work" />);
    expect(screen.queryByRole('tree', { name: 'Pool' })).toBeNull();
    rerender(<PoolTree data={data} />);
    expect(container.querySelector('.ds-pooltree__chips')).toBeTruthy();
  });
  it('draws no travelling token under reduced motion', () => {
    vi.stubGlobal(
      'matchMedia',
      (q: string) =>
        ({
          matches: q.includes('reduce'),
          media: q,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    try {
      const { container } = render(<PoolTree data={data} selected="j1" />);
      expect(container.querySelectorAll('.ds-pooltree__wires line')).toHaveLength(1);
      expect(container.querySelector('.ds-pooltree__token')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('draws a token on a lit wire when motion is allowed', () => {
    const { container } = render(<PoolTree data={data} selected="j1" />);
    expect(container.querySelector('.ds-pooltree__token')).toBeTruthy();
  });
});
