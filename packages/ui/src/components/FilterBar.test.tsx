// LOOK221 (D362): the filter bar folds to one line on a phone; a wide screen keeps the control row.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FilterBar, type FilterDef } from './FilterBar';

function phoneWidth(on: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (q: string) =>
      ({
        matches: on && q.includes('699px'),
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
  window.matchMedia = globalThis.matchMedia;
}

function Jobs({ start = {} as Record<string, string>, tick = 0 }) {
  const [v, setV] = useState<Record<string, string>>(start);
  const filters: FilterDef[] = [
    {
      id: 'state',
      label: 'State',
      value: v.state ?? '',
      allLabel: 'All',
      kind: 'chips',
      options: [
        { value: 'running', label: 'Running' },
        { value: 'waiting', label: 'Waiting' },
      ],
    },
    {
      id: 'repo',
      label: 'Repository',
      value: v.repo ?? '',
      allLabel: 'Every repository',
      options: [{ value: 'api', label: 'api' }],
    },
  ];
  return (
    <MemoryRouter>
      <FilterBar
        label="Jobs"
        filters={filters}
        onChange={(id, value) => setV((o) => ({ ...o, [id]: value }))}
        count={`${12 + tick} jobs`}
      />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('FilterBar on a phone', () => {
  beforeEach(() => phoneWidth(true));

  it('is folded to one line: Filters with the number on, the count, a chip per filter on', () => {
    render(<Jobs start={{ state: 'running', repo: 'api' }} />);
    const button = screen.getByRole('button', { name: 'Filters · 2' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('12 jobs')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Repository: api' }));
    expect(screen.getByRole('button', { name: 'Filters · 1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove Repository: api' })).toBeNull();
  });

  it('opens in place, focus moves in, Escape closes and focus returns', () => {
    render(<Jobs />);
    const button = screen.getByRole('button', { name: 'Filters' });
    act(() => button.click());
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
    expect(panel?.hidden).toBe(false);
    expect(panel?.contains(document.activeElement)).toBe(true);
    expect(screen.getByRole('combobox')).toBeTruthy();
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('Clear all turns every filter off; Done folds it', () => {
    render(<Jobs start={{ state: 'waiting' }} />);
    act(() => screen.getByRole('button', { name: 'Filters · 1' }).click());
    act(() => screen.getByRole('button', { name: 'Clear all' }).click());
    expect(screen.getByRole('button', { name: 'Filters' })).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'Done' }).click());
    expect(
      screen.getByRole('button', { name: 'Filters' }).getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('stays open when the data refreshes', () => {
    const { rerender } = render(<Jobs tick={0} />);
    act(() => screen.getByRole('button', { name: 'Filters' }).click());
    rerender(<Jobs tick={1} />);
    expect(screen.getByText('13 jobs')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Filters' }).getAttribute('aria-expanded'),
    ).toBe('true');
    act(() => screen.getByRole('button', { name: 'Done' }).click());
  });
});

describe('FilterBar on a wide screen', () => {
  beforeEach(() => phoneWidth(false));

  it('keeps the one control row with no Filters button', () => {
    render(<Jobs start={{ repo: 'api' }} />);
    expect(screen.queryByRole('button', { name: /^Filters/ })).toBeNull();
    expect(screen.getByRole('combobox')).toBeTruthy();
    expect(screen.getByText('1 filter on')).toBeTruthy();
  });
});
