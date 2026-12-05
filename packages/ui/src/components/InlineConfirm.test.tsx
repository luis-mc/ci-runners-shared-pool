// @vitest-environment jsdom
// Component 113 (LOOK127, UX-115): the in-page confirmation of a bulk removal, with per-item progress.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InlineConfirm, type ConfirmWords } from './InlineConfirm';

afterEach(cleanup);
const words: ConfirmWords = {
  title: 'Remove 3 leftovers?',
  runningTitle: 'Removing 3 leftovers',
  lead: 'Made by an older install.',
  note: 'Services are stopped, then deleted.',
  runningNote: 'Running.',
  confirm: 'Remove 3 items',
  busyLabel: 'Removing 1 of 3',
  cancel: 'Cancel',
  progressLabel: '1 of 3 removed',
  states: { removed: 'removed', removing: 'removing', queued: 'queued' },
};
const groups = [
  {
    name: 'mac-1',
    items: [
      { key: 'a', name: 'svc-a', kind: 'service' },
      { key: 'b', name: 'dir-b', kind: 'folder' },
    ],
  },
  { name: 'pc-2', items: [{ key: 'c', name: 'svc-c', kind: 'service' }] },
];

describe('InlineConfirm (component 113)', () => {
  it('before the yes: every item with its kind, no bar, Remove and Cancel on', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { container } = render(
      <InlineConfirm
        groups={groups}
        phase="confirm"
        done={0}
        words={words}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Remove 3 leftovers?' })).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll('li')).map((l) =>
        l.textContent?.replace(/^\S+\s/, ''),
      ),
    ).toHaveLength(3);
    expect(container.textContent).toContain('service');
    expect(container.textContent).toContain('folder');
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Remove 3 items' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
  it('while it runs: items removed, removing, queued; a bar; yes busy; Cancel off', () => {
    const { container } = render(
      <InlineConfirm
        groups={groups}
        phase="running"
        done={1}
        words={words}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    );
    const states = Array.from(container.querySelectorAll('.ds-status__word')).map(
      (s) => s.textContent,
    );
    expect(states).toEqual(['removed', 'removing', 'queued']);
    const bar = container.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('1');
    expect(bar.getAttribute('aria-valuemax')).toBe('3');
    const yes = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Removing 1 of 3',
    });
    expect(yes.disabled).toBe(true);
    expect(yes.getAttribute('aria-busy')).toBe('true');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled,
    ).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Running.');
  });
});
