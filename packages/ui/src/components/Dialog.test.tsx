// LOOK504: the shared overlay proves UX-35 (focus on the safe choice, back to the opener), UX-44 (title, close,
// Cancel left and one primary right, only the body scrolls), UX-45 (traps focus, locks the page), UX-46 (Escape is
// Cancel), UX-47 (role dialog, named by its title, aria-modal) and UX-62 (a destructive card names what goes).
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, QuestionCard } from './Dialog';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');

function Host({ onClose = () => undefined }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div id="root">
      <button type="button" onClick={() => setOpen(true)}>
        Opener
      </button>
      {open ? (
        <Dialog
          title="Remove runner"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
          primary={{ label: 'Remove', onPress: () => undefined }}
        >
          <input aria-label="Reason" />
        </Dialog>
      ) : null}
    </div>
  );
}

function open() {
  const opener = screen.getByRole('button', { name: 'Opener' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe('Dialog (UX-35, UX-44 to UX-47)', () => {
  it('is named for assistive technology (UX-47)', () => {
    render(<Host />);
    open();
    const dialog = screen.getByRole('dialog', { name: 'Remove runner' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
  });

  it('a non-modal dialog does not set aria-modal (UX-47)', () => {
    render(
      <Dialog title="View" modal={false} onClose={() => undefined}>
        body
      </Dialog>,
    );
    expect(screen.getByRole('dialog').hasAttribute('aria-modal')).toBe(false);
  });

  it('has a title, a close button, Cancel left of the one primary, and only the body scrolls (UX-44)', () => {
    render(<Host />);
    open();
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('h2')?.textContent).toBe('Remove runner');
    expect(dialog.querySelectorAll('.ds-dialog__head button')).toHaveLength(1);
    const foot = [...dialog.querySelectorAll('.ds-dialog__foot button')];
    expect(foot.map((b) => b.textContent)).toEqual(['Cancel', 'Remove']);
    const block = (sel: string) =>
      new RegExp(`^${sel.replace('.', '\\.')}\\s*\\{[^}]*\\}`, 'm').exec(css)?.[0] ?? '';
    expect(block('.ds-dialog__body')).toContain('overflow-y: auto');
    expect(block('.ds-dialog')).not.toMatch(/overflow/);
    // The close button is a .ds-button: never narrower than the 44 px touch target (the token is 44 px).
    expect(block('.ds-button')).toContain('min-inline-size: var(--ds-target-min)');
    expect(readFileSync(join(import.meta.dirname, '..', 'tokens.css'), 'utf8')).toContain(
      '--ds-target-min: 44px',
    );
  });

  it('puts focus on the safe choice and returns it to the opener (UX-35)', () => {
    render(<Host />);
    const opener = open();
    expect(document.activeElement?.textContent).toBe('Cancel');
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('Escape counts as Cancel (UX-46)', () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    open();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('traps Tab inside, makes the page inert and locks scroll, then undoes it (UX-45)', () => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    document.body.style.overflow = 'auto';
    const { unmount } = render(
      <Dialog
        title="Trap"
        onClose={() => undefined}
        primary={{ label: 'Go', onPress: () => undefined }}
      >
        <input aria-label="Field" />
      </Dialog>,
    );
    expect(root.hasAttribute('inert')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    const dialog = screen.getByRole('dialog');
    const go = screen.getByRole('button', { name: 'Go' });
    go.focus();
    fireEvent.keyDown(go, { key: 'Tab' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hide' }));
    fireEvent.keyDown(document.activeElement ?? go, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(go);
    unmount();
    expect(root.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('auto');
    root.remove();
  });
});

describe('QuestionCard (UX-62)', () => {
  it('lists each item that goes and each job it waits for, and asks for a yes', () => {
    const onConfirm = vi.fn();
    render(
      <QuestionCard
        title="Delete runner"
        items={['runner-1', 'runner-2']}
        waitsFor={['Job 41']}
        action="Delete 2 runners"
        busyLabel="Deleting"
        busy={false}
        onCancel={() => undefined}
        onConfirm={onConfirm}
      />,
    );
    const goes = screen.getByRole('list', { name: 'What goes' });
    expect([...goes.querySelectorAll('li')].map((l) => l.textContent)).toEqual([
      'runner-1',
      'runner-2',
    ]);
    expect(
      screen.getByRole('list', { name: 'Running jobs it waits for' }).textContent,
    ).toBe('Job 41');
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete 2 runners' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
