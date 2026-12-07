// LOOK223 (D366): a sortable column always shows its mark; the whole head cell is the button; a phone sort control.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { GroupedTable, type GroupColumn } from './GroupedTable';
import { Table } from './Table';
import { nextSort, sortName } from './TableSort';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const block = (start: string): string => {
  const rest = css.slice(css.indexOf(start));
  return rest.slice(0, rest.indexOf('}'));
};

type Row = { id: string; name: string; os: string; n: number };
const rows: Row[] = [
  { id: 'a', name: 'zed', os: 'linux', n: 2 },
  { id: 'b', name: 'amy', os: 'mac', n: 1 },
];
const columns = [
  { id: 'name', header: 'Name', cell: (r: Row) => r.name, sort: (r: Row) => r.name },
  { id: 'os', header: 'System', cell: (r: Row) => r.os },
  { id: 'n', header: 'Runners', cell: (r: Row) => r.n, sort: (r: Row) => r.n },
];
const head = (name: RegExp) => screen.getByRole('columnheader', { name });
const mark = (th: HTMLElement) => th.querySelector('.ds-table__sort-mark');

describe('Table sort marks (LOOK223)', () => {
  it('shows a faded ↕ on every sortable column and none on a column that does not sort', () => {
    render(
      <Table caption="Machines" columns={columns} rows={rows} rowKey={(r) => r.id} />,
    );
    for (const name of [/Name/, /Runners/]) {
      const th = head(name);
      expect(th.getAttribute('aria-sort')).toBe('none');
      expect(mark(th)?.textContent).toBe('↕');
      expect(mark(th)?.hasAttribute('data-active')).toBe(false);
    }
    const os = head(/System/);
    expect(os.hasAttribute('aria-sort')).toBe(false);
    expect(mark(os)).toBeNull();
    expect(within(os).queryByRole('button')).toBeNull();
  });
  it('shows a solid ▲ then ▼ on the active column, and names the button with its direction', () => {
    render(
      <Table caption="Machines" columns={columns} rows={rows} rowKey={(r) => r.id} />,
    );
    act(() => screen.getByRole('button', { name: 'Sort by Runners' }).click());
    expect(mark(head(/Runners/))?.textContent).toBe('▲');
    expect(mark(head(/Runners/))?.hasAttribute('data-active')).toBe(true);
    expect(mark(head(/Name/))?.textContent).toBe('↕');
    expect(screen.getAllByRole('cell')[0]?.textContent).toBe('amy');
    act(() => screen.getByRole('button', { name: 'Sort by Runners, ascending' }).click());
    expect(head(/Runners/).getAttribute('aria-sort')).toBe('descending');
    expect(mark(head(/Runners/))?.textContent).toBe('▼');
    expect(screen.getAllByRole('cell')[0]?.textContent).toBe('zed');
  });
  it('starts on the sort the page gives', () => {
    render(
      <Table
        caption="Machines"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        sortStart={{ id: 'n', dir: -1 }}
      />,
    );
    expect(head(/Runners/).getAttribute('aria-sort')).toBe('descending');
    expect(
      screen.getByRole('button', { name: 'Sort by Runners, descending' }),
    ).toBeTruthy();
  });
  it('sorts from the phone control through the picker sheet', () => {
    render(
      <MemoryRouter>
        <Table caption="Machines" columns={columns} rows={rows} rowKey={(r) => r.id} />
      </MemoryRouter>,
    );
    const open = screen.getByRole('button', { name: /^Sort/, expanded: false });
    act(() => open.click());
    const sheet = screen.getByRole('dialog', { name: 'Sort' });
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Runners' }));
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Descending ▼' }));
    act(() => within(sheet).getByRole('button', { name: 'Done' }).click());
    expect(head(/Runners/).getAttribute('aria-sort')).toBe('descending');
    expect(screen.getByRole('button', { name: /^Sort: Runners/ }).textContent).toContain(
      '▼',
    );
  });
  it('gives the whole head cell to the button, the mark faded in the muted colour', () => {
    expect(block('.ds-table th[data-sortable] {')).toContain('position: relative');
    expect(block('.ds-table th[data-sortable] > .ds-table__sort::before {')).toContain(
      'inset: 0',
    );
    expect(block('.ds-table__sort-mark {')).toContain('var(--ds-color-text-muted)');
    expect(block('.ds-table-sort {')).toContain('display: none');
  });
  it('flips the direction on the same column and starts ascending on another', () => {
    expect(nextSort(null, 'a')).toEqual({ id: 'a', dir: 1 });
    expect(nextSort({ id: 'a', dir: 1 }, 'a')).toEqual({ id: 'a', dir: -1 });
    expect(nextSort({ id: 'a', dir: -1 }, 'b')).toEqual({ id: 'b', dir: 1 });
    expect(sortName('Repository', 1)).toBe('Sort by Repository, ascending');
    expect(sortName('Repository', undefined)).toBe('Sort by Repository');
  });
});

describe('GroupedTable sort marks (LOOK223)', () => {
  interface Run {
    id: string;
    title: string;
    repo: string;
  }
  const runs: Run[] = [
    { id: 'r1', title: 'Fix cache', repo: 'moobable' },
    { id: 'r2', title: 'Docs', repo: 'dev-standards' },
  ];
  const kind = {
    key: (r: Run) => r.id,
    status: () => ({ kind: 'running' as const, word: 'running' }),
    name: (r: Run) => r.title,
    to: (r: Run) => `/runs/${r.id}`,
    label: (r: Run) => r.title,
  };
  const cols: GroupColumn<Run, Run>[] = [
    { id: 'status', header: 'Status', role: 'status' },
    { id: 'repo', header: 'Repository', group: (r) => r.repo, sort: (r) => r.repo },
    { id: 'name', header: 'Run and job', role: 'name' },
  ];
  it('marks the sortable column and sorts the groups', () => {
    render(
      <MemoryRouter>
        <GroupedTable<Run, Run>
          caption="Runs"
          columns={cols}
          groups={runs}
          items={() => []}
          group={kind}
          item={kind}
          countLabel={(n) => `${n} jobs`}
        />
      </MemoryRouter>,
    );
    expect(mark(head(/Repository/))?.textContent).toBe('↕');
    expect(mark(head(/Run and job/))).toBeNull();
    act(() => screen.getByRole('button', { name: 'Sort by Repository' }).click());
    expect(head(/Repository/).getAttribute('aria-sort')).toBe('ascending');
    const links = screen.getAllByRole('link').map((a) => a.textContent);
    expect(links).toEqual(['Docs', 'Fix cache']);
  });
});
