// LOOK276 (D510): the "All jobs" list of a run.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RunJobsList, runState } from './RunJobsList';
import type { RunFlowNode } from './RunFlow';

afterEach(cleanup);

const node = (id: string, extra: Partial<RunFlowNode> = {}): RunFlowNode => ({
  id,
  label: id,
  status: 'ok',
  word: 'passed',
  ...extra,
});
const groupText = (n: number) => `${n} jobs`;

describe('RunJobsList', () => {
  it('lists the jobs in order, a button when it opens something', () => {
    const open = vi.fn();
    render(
      <RunJobsList
        nodes={[node('lint', { onOpen: open }), node('plan')]}
        label="All jobs"
        empty="No jobs"
        groupText={groupText}
      />,
    );
    const list = screen.getByRole('list', { name: 'All jobs' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /lint/ }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /plan/ })).toBeNull();
  });
  it('says so when there are no jobs', () => {
    render(
      <RunJobsList nodes={[]} label="All jobs" empty="No jobs" groupText={groupText} />,
    );
    expect(screen.getByText('No jobs')).toBeTruthy();
  });
  it('marks the job on show as current', () => {
    render(
      <RunJobsList
        nodes={[node('a', { current: true, onOpen: () => undefined })]}
        label="L"
        empty=""
        groupText={groupText}
      />,
    );
    expect(screen.getByRole('button', { name: /a/ }).getAttribute('aria-current')).toBe(
      'true',
    );
  });
  it('folds three or more jobs of a matrix into one row with the worst state, and opens it', () => {
    const nodes = [
      node('t1', { group: 'tests' }),
      node('t2', { group: 'tests', status: 'failed', word: 'failed' }),
      node('t3', { group: 'tests' }),
    ];
    render(<RunJobsList nodes={nodes} label="L" empty="" groupText={groupText} />);
    const row = screen.getByRole('button', { name: /tests/ });
    expect(row.getAttribute('data-status')).toBe('failed');
    expect(row.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('t1')).toBeNull();
    fireEvent.click(row);
    expect(row.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('t1')).toBeTruthy();
  });
  it('starts a group open when it holds the current job', () => {
    const nodes = ['t1', 't2', 't3'].map((id) =>
      node(id, { group: 'tests', current: id === 't2' }),
    );
    render(<RunJobsList nodes={nodes} label="L" empty="" groupText={groupText} />);
    expect(screen.getByText('t2')).toBeTruthy();
  });
  it('shows the lead entry with the state of the run', () => {
    const onOpen = vi.fn();
    const { container } = render(
      <RunJobsList
        nodes={[node('a'), node('b', { status: 'running', word: 'running' })]}
        label="L"
        empty=""
        groupText={groupText}
        lead={{ label: 'Summary', current: true, onOpen }}
      />,
    );
    const lead = screen.getByRole('button', { name: /Summary/ });
    expect(lead.getAttribute('data-status')).toBe('running');
    fireEvent.click(lead);
    expect(onOpen).toHaveBeenCalled();
    expect(container.querySelector('.ds-jobslist__lead')).toBeTruthy();
  });
  it('reads the state of a run from its jobs', () => {
    expect(runState([])).toBeUndefined();
    expect(runState([{ status: 'ok' }, { status: 'failed' }])).toBe('failed');
    expect(runState([{ status: 'ok' }, { status: 'waiting' }])).toBe('waiting');
    expect(runState([{ status: 'off' }])).toBe('off');
  });
});
