// @vitest-environment jsdom
// CRSP474: component 38 gains `placement: inline` and node search. Open, filter, node search, Enter chooses, Esc closes.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from './CommandPalette';

afterEach(cleanup);

const commands = [
  { id: 'pool', label: 'Open the pool', hint: 'area' },
  { id: 'setup', label: 'Open Setup', hint: 'area' },
];
const nodes = [
  { id: 'm-1', label: 'Machine build-01', hint: 'runner pool east' },
  { id: 'r-9', label: 'Runner linux-9' },
];

function setup(placement: 'inline' | 'dialog' = 'inline') {
  const onPick = vi.fn();
  render(
    <CommandPalette
      label="Command line"
      commands={commands}
      nodes={nodes}
      onPick={onPick}
      placement={placement}
    />,
  );
  return {
    onPick,
    user: userEvent.setup(),
    box: screen.getByRole(placement === 'inline' ? 'combobox' : 'textbox', {
      name: 'Command line',
    }),
  };
}
const names = () => screen.queryAllByRole('option').map((o) => o.textContent?.trim());

describe('CommandPalette inline', () => {
  it('is closed until the box is used, then opens on focus with everything listed', async () => {
    const { user, box } = setup();
    expect(box.getAttribute('aria-expanded')).toBe('false');
    expect(names()).toEqual([]);
    await user.click(box);
    expect(box.getAttribute('aria-expanded')).toBe('true');
    expect(names()).toEqual([
      'Open the pool area command',
      'Open Setup area command',
      'Machine build-01 runner pool east node',
      'Runner linux-9 node',
    ]);
  });

  it('filters while typing', async () => {
    const { user, box } = setup();
    await user.type(box, 'setup');
    expect(names()).toEqual(['Open Setup area command']);
    await user.clear(box);
    await user.type(box, 'zzz');
    expect(names()).toEqual([]);
    expect(screen.getByRole('status').textContent).toContain('Nothing matches');
  });

  it('finds a node by its name and by its hint', async () => {
    const { user, box, onPick } = setup();
    await user.type(box, 'build-01');
    expect(names()).toEqual(['Machine build-01 runner pool east node']);
    await user.clear(box);
    await user.type(box, 'east');
    expect(names()).toEqual(['Machine build-01 runner pool east node']);
    await user.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('m-1', 'node');
  });

  it('Down and Up move the choice, Enter chooses it, the box empties and the list closes', async () => {
    const { user, box, onPick } = setup();
    await user.click(box);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    const opts = screen.getAllByRole('option');
    expect(opts[2]?.getAttribute('aria-selected')).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe(opts[2]?.id);
    await user.keyboard('{ArrowUp}{Enter}');
    expect(onPick).toHaveBeenCalledWith('setup', 'command');
    expect((box as HTMLInputElement).value).toBe('');
    expect(names()).toEqual([]);
  });

  it('Enter with nothing typed chooses the first result', async () => {
    const { user, box, onPick } = setup();
    await user.click(box);
    await user.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('pool', 'command');
  });

  it('Escape closes the list and keeps what was typed; typing opens it again', async () => {
    const { user, box, onPick } = setup();
    await user.type(box, 'run');
    expect(names().length).toBeGreaterThan(0);
    await user.keyboard('{Escape}');
    expect(names()).toEqual([]);
    expect((box as HTMLInputElement).value).toBe('run');
    await user.keyboard('n');
    expect(names().length).toBeGreaterThan(0);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('a click on a result chooses it and the box keeps focus', async () => {
    const { user, box, onPick } = setup();
    await user.click(box);
    await user.click(screen.getByRole('button', { name: /Runner linux-9/ }));
    expect(onPick).toHaveBeenCalledWith('r-9', 'node');
    expect(document.activeElement).toBe(box);
  });
});

describe('CommandPalette dialog', () => {
  it('lists commands and nodes in the shell list and says the kind', async () => {
    const { user, onPick, box } = setup('dialog');
    await user.type(box, 'linux');
    expect(names()).toEqual(['Runner linux-9 node']);
    await user.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('r-9', 'node');
  });
});
