// LOOK219: the one phone card of a folded row (fold="lines"): which line and slot every column gets.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Table, foldPlan, type Column } from './Table';

afterEach(cleanup);

interface Row {
  id: string;
  note: string | null;
}
const col = (id: string, extra: Partial<Column<Row>> = {}): Column<Row> => ({
  id,
  header: id,
  cell: (r) => (id === 'note' ? r.note : id),
  ...extra,
});

describe('foldPlan', () => {
  it('without declarations: the first two columns are line 1, the rest line 2', () => {
    const plan = foldPlan([col('a'), col('b'), col('c'), col('d')]);
    expect(plan.map((p) => p.line)).toEqual([1, 1, 2, 2]);
  });

  it('declared lines win; the name is the grow column, the key number the end column', () => {
    const plan = foldPlan([
      col('status', { line: 1 }),
      col('name', { line: 1, grow: 2 }),
      col('time', { line: 1, end: true }),
      col('repo', { line: 2 }),
      col('title', { line: 3 }),
    ]);
    expect(plan.map((p) => p.slot)).toEqual([
      'mark',
      'name',
      'end',
      undefined,
      undefined,
    ]);
    expect(plan.map((p) => p.line)).toEqual([1, 1, 1, 2, 3]);
  });

  it('three line 1 columns without `end`: the last is the end', () => {
    const plan = foldPlan([
      col('a', { line: 1 }),
      col('b', { line: 1, grow: 1 }),
      col('c', { line: 1 }),
    ]);
    expect(plan.map((p) => p.slot)).toEqual(['mark', 'name', 'end']);
  });

  it('two line 1 columns without grow: the last is the name, the first the mark', () => {
    const plan = foldPlan([col('a', { line: 1 }), col('b', { line: 1 })]);
    expect(plan.map((p) => p.slot)).toEqual(['mark', 'name']);
  });

  it('a secondary column takes no slot', () => {
    const plan = foldPlan([
      col('a', { line: 1 }),
      col('b', { line: 1, secondary: true }),
    ]);
    expect(plan[1]?.slot).toBeUndefined();
    expect(plan[0]?.slot).toBe('name');
  });
});

describe('Table fold="lines" cells', () => {
  const columns = [
    col('status', { line: 1 }),
    col('name', { line: 1, grow: 2 }),
    col('time', { line: 1, end: true }),
    col('where', { line: 2 }),
    col('note', { line: 2 }),
    col('hidden', { line: 2, secondary: true }),
  ];
  const show = (note: string | null) =>
    render(
      <Table
        caption="Jobs"
        columns={columns}
        rows={[{ id: 'a', note }]}
        rowKey={(r) => r.id}
        fold="lines"
      />,
    ).container;

  it('marks each cell with its line and slot', () => {
    const c = show('x');
    const tds = [...c.querySelectorAll('tbody td')];
    expect(tds.map((t) => t.getAttribute('data-slot'))).toEqual([
      'mark',
      'name',
      'end',
      null,
      null,
      null,
    ]);
    expect(c.querySelectorAll('td[data-line="2"]').length).toBe(2);
  });

  it('a secondary cell and an empty cell are on no line, so no stray separator', () => {
    const c = show(null);
    expect(c.querySelectorAll('td[data-line="2"]').length).toBe(1);
    expect(c.querySelector('td[data-empty]')).not.toBeNull();
    const hidden = c.querySelector('td[data-secondary]');
    expect(hidden?.hasAttribute('data-line')).toBe(false);
  });
});
