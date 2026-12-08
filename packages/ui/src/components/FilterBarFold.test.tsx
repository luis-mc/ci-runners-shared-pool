// CRSP742 (UX-11): a bar with more than three filters keeps the first three in the row and folds the rest behind a
// "More filters" button; the folded ones are reached by Tab once it is open, and Select all N and Clear stay in the row.
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilterBar, type FilterDef } from './FilterBar';

afterEach(cleanup);

const def = (id: string, label: string, value = ''): FilterDef => ({
  id,
  label,
  value,
  allLabel: `Any ${id}`,
  options: [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ],
});

const six = (set: Record<string, string> = {}): FilterDef[] => [
  def('state', 'State', set.state),
  def('machine', 'Machine', set.machine),
  def('os', 'System', set.os),
  def('iso', 'Isolation', set.iso),
  def('kind', 'Kind', set.kind),
  def('size', 'Size', set.size),
];

const bar = (filters: FilterDef[], onChange = vi.fn()) =>
  render(
    <FilterBar
      label="Runners"
      filters={filters}
      onChange={onChange}
      count="3 runners"
      extra={<button type="button">Select all 3</button>}
    />,
  );

describe('FilterBar fold', () => {
  it('shows three filters or fewer without a fold', () => {
    bar(six().slice(0, 3));
    expect(screen.queryByRole('button', { name: /More filters/ })).toBeNull();
    expect(screen.getByRole('combobox', { name: 'System' })).toBeTruthy();
  });

  it('folds the filters after the third behind a closed More filters button', () => {
    bar(six());
    for (const n of ['State', 'Machine', 'System'])
      expect(screen.getByRole('combobox', { name: n })).toBeTruthy();
    for (const n of ['Isolation', 'Kind', 'Size'])
      expect(screen.queryByRole('combobox', { name: n })).toBeNull();
    const more = screen.getByRole('button', { name: 'More filters' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('button', { name: 'Select all 3' })).toBeTruthy();
    expect(screen.getByText('3 runners')).toBeTruthy();
  });

  it('opens the folded filters and Tab reaches each of them', async () => {
    const user = userEvent.setup();
    bar(six());
    const more = screen.getByRole('button', { name: 'More filters' });
    await user.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    const group = screen.getByRole('group', { name: 'More filters' });
    expect(more.getAttribute('aria-controls')).toBe(group.id);
    for (const n of ['Isolation', 'Kind', 'Size'])
      expect(within(group).getByRole('combobox', { name: n })).toBeTruthy();
    within(group).getByRole('combobox', { name: 'Isolation' }).focus();
    await user.tab();
    expect(document.activeElement).toBe(
      within(group).getByRole('combobox', { name: 'Kind' }),
    );
    await user.tab();
    expect(document.activeElement).toBe(
      within(group).getByRole('combobox', { name: 'Size' }),
    );
    await user.click(more);
    expect(screen.queryByRole('group', { name: 'More filters' })).toBeNull();
  });

  it('counts the folded filters that are set on the button', () => {
    bar(six({ kind: 'a', size: 'b', state: 'a' }));
    expect(screen.getByRole('button', { name: 'More filters · 2' })).toBeTruthy();
    expect(screen.getByText('3 filters on')).toBeTruthy();
  });

  it('passes a folded filter change to the page', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    bar(six(), onChange);
    await user.click(screen.getByRole('button', { name: 'More filters' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Size' }), 'b');
    expect(onChange).toHaveBeenCalledWith('size', 'b');
  });
});
