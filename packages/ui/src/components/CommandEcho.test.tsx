// Component 102: the command, a Copy button, `Copied` after a press.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandEcho } from './CommandEcho';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CommandEcho', () => {
  it('shows the prompt glyph hidden from a reader, the command, and a named group', () => {
    render(<CommandEcho cli="crsp pool status" label="Read the pool status" />);
    expect(screen.getByRole('group', { name: 'Read the pool status' })).toBeTruthy();
    expect(screen.getByText(/crsp pool status/).textContent).toBe('❯ crsp pool status');
    expect(document.querySelector('[aria-hidden="true"]')?.textContent).toBe('❯');
  });

  it('copies the command and says Copied', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<CommandEcho cli="crsp pool status" label="x" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => screen.getByRole('button', { name: 'Copied' }));
    expect(writeText).toHaveBeenCalledWith('crsp pool status');
  });

  it('says Copy again when the command changes', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.resolve() } });
    const { rerender } = render(<CommandEcho cli="crsp a" label="x" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => screen.getByRole('button', { name: 'Copied' }));
    rerender(<CommandEcho cli="crsp b" label="x" />);
    await waitFor(() => screen.getByRole('button', { name: 'Copy' }));
  });

  it('stays on Copy when the clipboard is refused', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('no')));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<CommandEcho cli="crsp a" label="x" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });
});
