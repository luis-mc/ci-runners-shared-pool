// @vitest-environment jsdom
// Component 111 (LOOK127, UX-113): one range for an area, default 14 days.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RANGE, RANGE_OPTIONS, RangeControl, rangeDays } from './RangeControl';

afterEach(cleanup);

describe('RangeControl (component 111)', () => {
  it('has the five ranges and defaults to 14 days', () => {
    expect(RANGE_OPTIONS.map((o) => o.value)).toEqual(['24h', '7d', '14d', '30d', '90d']);
    expect(DEFAULT_RANGE).toBe('14d');
    expect(RANGE_OPTIONS.map((o) => rangeDays(o.value))).toEqual([1, 7, 14, 30, 90]);
  });
  it('marks the value and says the note', () => {
    render(
      <RangeControl
        label="Range for all of Analytics"
        note="Every number follows this."
        value="14d"
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByRole('group', { name: 'Range for all of Analytics' }),
    ).toBeTruthy();
    expect(screen.getByText('Every number follows this.')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '14 days' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });
  it('a press changes the range; pressing the chosen one keeps it', async () => {
    const onChange = vi.fn();
    render(<RangeControl label="Range" note="n" value="14d" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: '90 days' }));
    expect(onChange).toHaveBeenCalledWith('90d');
    onChange.mockClear();
    await userEvent.click(screen.getByRole('button', { name: '14 days' }));
    expect(onChange).not.toHaveBeenCalledWith('');
  });
});
