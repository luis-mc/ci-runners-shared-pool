// LOOK430 (D770): "Saved · Undo" shows for a new token, Undo runs, undone says so.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SavedUndo } from './SavedUndo';

afterEach(cleanup);

describe('SavedUndo', () => {
  it('shows nothing before a save', () => {
    const { container } = render(
      <SavedUndo token={undefined} onUndo={() => undefined} />,
    );
    expect(container.textContent).toBe('');
  });

  it('says Saved with what, and Undo runs the undo', () => {
    const onUndo = vi.fn();
    render(<SavedUndo token={1} what="Share of this PC: 60%" onUndo={onUndo} />);
    expect(screen.getByText('Saved · Share of this PC: 60%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalled();
  });

  it('says Undone with no button', () => {
    render(<SavedUndo token={2} undone onUndo={() => undefined} />);
    expect(screen.getByText('Undone')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});
