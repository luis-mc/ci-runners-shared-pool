// LOOK348 (LOOK316): `onPress` makes the row the link: a click on the row, and Enter on the focused row, open it; a link,
// button or box inside the row does its own thing.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Table, type Column } from './Table';

afterEach(cleanup);

interface Row {
  id: string;
  name: string;
}
const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => <a href={`#${r.id}`}>{r.name}</a> },
  { id: 'note', header: 'Note', cell: () => 'note' },
];
const rows: Row[] = [
  { id: 'a', name: 'alpha' },
  { id: 'b', name: 'beta' },
];
function show(onPress: (r: Row) => void) {
  render(
    <Table
      caption="Things"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      onPress={onPress}
    />,
  );
}

describe('Table onPress', () => {
  it('marks the row as pressable', () => {
    show(() => undefined);
    expect(screen.getByText('alpha').closest('tr')?.hasAttribute('data-press')).toBe(
      true,
    );
  });
  it('a click on a cell presses the row', () => {
    const on = vi.fn();
    show(on);
    fireEvent.click(screen.getAllByText('note')[1] as HTMLElement);
    expect(on).toHaveBeenCalledWith(rows[1]);
  });
  it('a click on a link inside the row does not press it', () => {
    const on = vi.fn();
    show(on);
    fireEvent.click(screen.getByText('alpha'));
    expect(on).not.toHaveBeenCalled();
  });
  it('Enter on the focused row presses it', () => {
    const on = vi.fn();
    show(on);
    const tr = screen.getByText('beta').closest('tr') as HTMLElement;
    fireEvent.keyDown(tr, { key: 'Enter' });
    expect(on).toHaveBeenCalledWith(rows[1]);
  });
  it('has no pressable mark without onPress', () => {
    render(<Table caption="T" columns={columns} rows={rows} rowKey={(r) => r.id} />);
    expect(screen.getByText('alpha').closest('tr')?.hasAttribute('data-press')).toBe(
      false,
    );
  });
});
