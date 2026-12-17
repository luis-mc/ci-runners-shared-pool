import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RowMenu } from './RowMenu';

afterEach(cleanup);

const items = [
  { value: '', label: 'Automatic', current: true },
  { value: 'heavy', label: 'Heavy' },
];

describe('RowMenu', () => {
  it('opens a short list, marks the choice in force and reports a pick', () => {
    const onPick = vi.fn();
    render(<RowMenu label="Change size" name="build" items={items} onPick={onPick} />);
    fireEvent.click(screen.getByRole('button', { name: /Change size/ }));
    expect(screen.getByRole('button', { name: 'Automatic (now)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Heavy' }));
    expect(onPick).toHaveBeenCalledWith('heavy');
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('changes nothing when the choice in force is pressed, and closes on Escape', () => {
    const onPick = vi.fn();
    render(<RowMenu label="Change size" name="build" items={items} onPick={onPick} />);
    fireEvent.click(screen.getByRole('button', { name: /Change size/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Automatic (now)' }));
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Change size/ }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group')).toBeNull();
  });
});
