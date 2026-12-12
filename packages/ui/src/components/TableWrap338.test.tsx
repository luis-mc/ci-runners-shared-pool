// @vitest-environment jsdom
// LOOK338 (port, LOOK344): a long status word in a cell and a head cell that does not sort may wrap, so one long word
// or head never makes a table wider than its frame; a short word stays on one line, a sortable head stays on one line.
import { cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Status } from './Status';
import { Table } from './Table';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const mine = css.slice(css.indexOf('/* BEGIN LOOK344'), css.indexOf('/* END LOOK344 */'));
const body = (selector: string, from = mine): string => {
  const at = from.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return from.slice(at, from.indexOf('}', at));
};

type Row = { id: string; name: string; state: string; change: string };
const rows: Row[] = [
  { id: 'a', name: 'zed', state: 'Branch cache-warm, merged 2 days ago', change: 'x' },
  { id: 'b', name: 'amy', state: 'ok', change: 'y' },
];
const columns = [
  { id: 'name', header: 'Name', cell: (r: Row) => r.name, sort: (r: Row) => r.name },
  {
    id: 'state',
    header: 'State',
    cell: (r: Row) => <Status kind="waiting" word={r.state} />,
  },
  { id: 'change', header: 'Change the size here', cell: (r: Row) => r.change },
];

describe('Table wrapping (LOOK338)', () => {
  it('draws a long status word inside a body cell and a long head without a sort mark', () => {
    render(
      <MemoryRouter>
        <Table caption="Machines" rows={rows} columns={columns} rowKey={(r) => r.id} />
      </MemoryRouter>,
    );
    const long = screen.getByText('Branch cache-warm, merged 2 days ago');
    expect(long.closest('td')?.querySelector('.ds-status')).not.toBeNull();
    const head = screen.getByRole('columnheader', { name: /Change the size here/ });
    expect(head.hasAttribute('data-sortable')).toBe(false);
    expect(
      screen.getByRole('columnheader', { name: /Name/ }).hasAttribute('data-sortable'),
    ).toBe(true);
  });

  it('lets a long status word and an unsorted head wrap, in every table', () => {
    expect(body('.ds-table td .ds-status')).toContain('white-space: normal');
    expect(body('.ds-table th:not([data-sortable])')).toContain('white-space: normal');
  });

  it('lets them wrap again where the narrow-table rule sets one line (600 px and up)', () => {
    const media = mine.slice(mine.indexOf('@media (min-width: 600px)'));
    expect(
      body('.ds-table:not([data-one-line]) th:not([data-sortable])', media),
    ).toContain('white-space: normal');
    expect(body('.ds-table:not([data-one-line]) td .ds-status', media)).toContain(
      'white-space: normal',
    );
  });

  it('keeps the rules inside the LOOK344 marker block, after the Table block they override', () => {
    const tableBlock = css.indexOf('\n.ds-table th {');
    expect(tableBlock).toBeGreaterThan(0);
    expect(css.indexOf('/* BEGIN LOOK344')).toBeGreaterThan(tableBlock);
    expect(mine).not.toContain('style=');
  });
});
