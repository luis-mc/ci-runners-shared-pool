// Component 138: card lines. One inline line per fact: bold numbers, named rows, state rows, unit blocks.
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CountLine, InlineFacts, QuietLine, StateLines, UnitBlocks } from './CardLines';

afterEach(cleanup);

describe('CountLine', () => {
  it('draws each number bold, joined by a muted dot, with a tone only above zero', () => {
    const { container } = render(
      <CountLine
        items={[
          { count: 5, word: 'running' },
          { count: 0, word: 'failing', tone: 'danger' },
          { count: 2, word: 'need you', tone: 'warning' },
        ]}
      />,
    );
    const line = container.querySelector('.ds-count-line');
    expect(line?.textContent).toBe('5 running · 0 failing · 2 need you');
    expect([...container.querySelectorAll('strong')].map((s) => s.textContent)).toEqual([
      '5',
      '0',
      '2',
    ]);
    const items = container.querySelectorAll('.ds-count-line__item');
    expect(items[1]?.getAttribute('data-tone')).toBeNull();
    expect(items[2]?.getAttribute('data-tone')).toBe('warning');
  });
});

describe('InlineFacts', () => {
  it('puts each name and its value on one row of a description list', () => {
    const { container } = render(
      <InlineFacts
        items={[
          { name: 'Passed, last 24 h', value: '76%' },
          { name: 'Longest wait now', value: <a href="/j/1">1 min, link check</a> },
        ]}
      />,
    );
    const rows = container.querySelectorAll('.ds-inline-facts__row');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.querySelector('dt')?.textContent).toBe('Passed, last 24 h');
    expect(rows[0]?.querySelector('dd')?.textContent).toBe('76%');
    expect(screen.getByRole('link', { name: '1 min, link check' })).toBeTruthy();
    // Never the fact grid's small-caps stack.
    expect(container.querySelector('.ds-fact-grid')).toBeNull();
  });
});

describe('StateLines', () => {
  it('is a named list, the state on the left and the thing on the right', () => {
    render(
      <StateLines
        label="Newest runs"
        items={[
          {
            key: '1',
            state: 'running',
            body: <a href="/r/1">Fix cache · CI #777 · app</a>,
          },
          { key: '2', state: 'waiting', body: <a href="/r/2">Docs · CI #778 · app</a> },
        ]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Newest runs' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]?.querySelector('.ds-state-lines__state')?.textContent).toBe('running');
    expect(within(rows[0] as HTMLElement).getByRole('link').textContent).toBe(
      'Fix cache · CI #777 · app',
    );
  });
});

describe('UnitBlocks and QuietLine', () => {
  it('draws a head, an aside and a second line per block', () => {
    render(
      <>
        <QuietLine>5 of 5 online, 4 of 20 slots busy.</QuietLine>
        <UnitBlocks
          label="Machines"
          items={[
            {
              key: 'a',
              head: 'GameRoomPC online',
              aside: '4 of 6 busy',
              line: 'CPU 34%',
            },
            { key: 'b', head: 'Mac mini online' },
          ]}
        />
      </>,
    );
    expect(screen.getByText('5 of 5 online, 4 of 20 slots busy.')).toBeTruthy();
    const rows = within(screen.getByRole('list', { name: 'Machines' })).getAllByRole(
      'listitem',
    );
    expect(rows[0]?.querySelector('.ds-unit-blocks__aside')?.textContent).toBe(
      '4 of 6 busy',
    );
    expect(rows[0]?.querySelector('.ds-unit-blocks__line')?.textContent).toBe('CPU 34%');
    expect(rows[1]?.querySelector('.ds-unit-blocks__aside')).toBeNull();
  });
});
