// LOOK220 (D361): rows grouped under a header row (jobs under their run), one link per row, the row opens its page.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { GroupedTable, type GroupColumn } from './GroupedTable';

afterEach(cleanup);

interface Run {
  id: string;
  title: string;
  repo: string;
  state: string;
}
interface Job {
  id: string;
  run: string;
  name: string;
  state: string;
  machine: string;
  runner: string;
}
const runs: Run[] = [
  { id: 'r1', title: 'Fix cache', repo: 'moobable', state: 'running' },
  { id: 'r2', title: 'Docs', repo: 'dev-standards', state: 'running' },
];
const jobs: Job[] = [
  {
    id: 'j1',
    run: 'r1',
    name: 'build',
    state: 'running',
    machine: 'GameRoomPC',
    runner: 'pool-1',
  },
  {
    id: 'j2',
    run: 'r1',
    name: 'test',
    state: 'waiting',
    machine: 'Mac mini',
    runner: 'tart-1',
  },
  {
    id: 'j3',
    run: 'r2',
    name: 'links',
    state: 'running',
    machine: 'Pi',
    runner: 'host-1',
  },
];
const columns: GroupColumn<Run, Job>[] = [
  { id: 'status', header: 'Status', role: 'status' },
  { id: 'repo', header: 'Repository', group: (r) => r.repo, groupLine: 2 },
  { id: 'name', header: 'Run and job', role: 'name', grow: true },
  { id: 'machine', header: 'Machine', item: (j) => j.machine, itemLine: 2 },
  { id: 'runner', header: 'Runner', item: (j) => j.runner, itemLine: 2 },
  {
    id: 'time',
    header: 'Time',
    group: () => '2 min',
    item: () => '1 min',
    groupLine: 1,
    itemLine: 1,
    end: true,
  },
];

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function show(open?: boolean) {
  return render(
    <MemoryRouter initialEntries={['/list']}>
      <Routes>
        <Route
          path="/list"
          element={
            <GroupedTable<Run, Job>
              caption="Jobs by run"
              columns={columns}
              groups={runs}
              items={(r) => jobs.filter((j) => j.run === r.id)}
              open={open}
              countLabel={(n) => `${n} ${n === 1 ? 'job' : 'jobs'}`}
              group={{
                key: (r) => r.id,
                status: (r) => ({ kind: 'running', word: r.state }),
                name: (r) => r.title,
                to: (r) => `/runs/${r.id}`,
                label: (r) => `${r.title}, ${r.state}`,
              }}
              item={{
                key: (j) => j.id,
                status: (j) => ({
                  kind: j.state === 'waiting' ? 'waiting' : 'running',
                  word: j.state,
                }),
                name: (j) => j.name,
                to: (j) => `/jobs/${j.id}`,
                label: (j) => `${j.name}, ${j.state}, 1 min, on ${j.machine} ${j.runner}`,
              }}
            />
          }
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('GroupedTable', () => {
  it('draws each group row with its items under it, open by default, one link per row', () => {
    const { container } = show();
    const rows = [...container.querySelectorAll('tbody tr')];
    expect(rows.map((r) => r.getAttribute('data-row'))).toEqual([
      'group',
      'item',
      'item',
      'group',
      'item',
    ]);
    for (const r of rows) expect(r.querySelectorAll('a')).toHaveLength(1);
    expect(
      screen.getByRole('row', { name: 'build, running, 1 min, on GameRoomPC pool-1' }),
    ).toBeTruthy();
    // The repository is its own column on the group row, plain text.
    const repo = rows[0]!.querySelectorAll('td:not([data-toggle]):not([data-empty])')[1]!;
    expect(repo.textContent).toBe('moobable');
    expect(repo.querySelector('a')).toBeNull();
  });

  it('a group closes and opens with its count button', () => {
    const { container } = show();
    const btn = screen.getByRole('button', { name: /2 jobs/ });
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelectorAll('tr[data-row="item"]')).toHaveLength(1);
  });

  it('starts closed for a list of runs', () => {
    const { container } = show(false);
    expect(container.querySelectorAll('tr[data-row="item"]')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /1 job/ }));
    expect(container.querySelectorAll('tr[data-row="item"]')).toHaveLength(1);
  });

  it('the whole row opens its page, by a press and by Enter', () => {
    show();
    fireEvent.click(screen.getByText('Pi'));
    expect(screen.getByTestId('where').textContent).toBe('/jobs/j3');
    cleanup();
    show();
    const run = screen.getByRole('row', { name: 'Docs, running' });
    fireEvent.keyDown(run, { key: 'Enter' });
    expect(screen.getByTestId('where').textContent).toBe('/runs/r2');
  });

  it('leaves the state word out when every row of a kind has one state, and keeps it for a screen reader', () => {
    const { container } = show();
    const group = container.querySelector(
      'tr[data-row="group"] .ds-status',
    ) as HTMLElement;
    expect(group.classList.contains('ds-status--icon')).toBe(true);
    expect(group.getAttribute('aria-label')).toBe('running');
    // The jobs have two states: the word shows.
    const item = container.querySelector('tr[data-row="item"] .ds-status') as HTMLElement;
    expect(item.querySelector('.ds-status__word')?.textContent).toBe('running');
  });

  it('puts the phone line 2 facts in one cell, separated by " · "', () => {
    const { container } = show();
    const facts = container.querySelector(
      'tr[data-row="item"] td[data-facts]',
    ) as HTMLElement;
    expect(facts.textContent).toBe('GameRoomPC · pool-1');
    expect(facts.getAttribute('aria-hidden')).toBe('true');
  });
});
