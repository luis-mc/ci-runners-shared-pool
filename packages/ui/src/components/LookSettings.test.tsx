// @vitest-environment jsdom
// Components 94 (Layout picker), 96 (Look settings) and the Theme choice extension (42 with 95).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LayoutPicker } from './LayoutPicker';
import { ArrowNavigation } from './Navigation';
import { LookSettings, type LookValue } from './LookSettings';

afterEach(cleanup);

const look: LookValue = {
  layout: 'current',
  theme: 'terminal-dracula',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};
const two = [
  { slug: 'current', theme: 'terminal-dracula', preview: <i>a</i> },
  { slug: 'neon', theme: 'nord', preview: <i>b</i> },
];

describe('Layout picker', () => {
  const cards = [
    { slug: 'current', name: 'Terminal', description: 'One.', preview: <i /> },
    { slug: 'neon', name: 'Neon', description: 'Two.', preview: <i /> },
    { slug: 'tree', name: 'Tree', description: 'Three.', preview: <i /> },
  ];
  it('marks the current card in words and aria-pressed, and picks another', () => {
    const onPick = vi.fn();
    render(
      <LayoutPicker
        layouts={cards}
        current="neon"
        onPick={onPick}
        label="Layout"
        currentLabel="Current"
      />,
    );
    const group = screen.getByRole('group', { name: 'Layout' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(within(buttons[1]!).getByText('✓ Current')).toBeTruthy();
    fireEvent.click(buttons[1]!);
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(buttons[2]!);
    expect(onPick).toHaveBeenCalledWith('tree');
  });
  it('moves focus between cards with the arrows', () => {
    render(
      <LayoutPicker
        layouts={cards}
        current="current"
        onPick={() => {}}
        label="Layout"
        currentLabel="Current"
      />,
    );
    const b = screen.getAllByRole('button');
    b[0]!.focus();
    fireEvent.keyDown(b[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(b[1]);
    fireEvent.keyDown(b[1]!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(b[0]);
  });
  it('leaves Up and Down to the page walk, so Down from the last card reaches the next control (UX-57)', () => {
    render(
      <ArrowNavigation>
        <LayoutPicker
          layouts={cards}
          current="current"
          onPick={() => {}}
          label="Layout"
          currentLabel="Current"
        />
        <button type="button">After</button>
      </ArrowNavigation>,
    );
    const b = within(screen.getByRole('group', { name: 'Layout' })).getAllByRole(
      'button',
    );
    const last = b[b.length - 1]!;
    last.focus();
    fireEvent.keyDown(last, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'After' }));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(last);
    b[1]!.focus();
    fireEvent.keyDown(b[1]!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(b[0]);
  });
  it('draws the picture aria-hidden and says it is busy while a layout loads', () => {
    render(
      <LayoutPicker
        layouts={cards}
        current="current"
        onPick={() => {}}
        label="Layout"
        currentLabel="Current"
        busy
        busyLabel="Loading the layout"
      />,
    );
    expect(
      document.querySelectorAll('.ds-layout-card__picture[aria-hidden="true"]'),
    ).toHaveLength(3);
    expect(screen.getByRole('status').textContent).toBe('Loading the layout');
  });
});

describe('Look settings', () => {
  it('lists the layout, theme, graphs, text size and mode in that order, one change per pick', () => {
    const onChange = vi.fn();
    render(<LookSettings look={look} layouts={two} onChange={onChange} />);
    const names = ['Layout', 'Theme', 'Graphs', 'Text size', 'Mode'];
    const els = names.map((n) =>
      n === 'Text size'
        ? screen.getByRole('radiogroup', { name: n })
        : screen.getByRole('group', { name: n }),
    );
    for (let i = 1; i < els.length; i++)
      expect(
        els[i - 1]!.compareDocumentPosition(els[i]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Neon/ }));
    expect(onChange).toHaveBeenLastCalledWith({ layout: 'neon' });
    fireEvent.click(screen.getByRole('radio', { name: /^Nord/ }));
    expect(onChange).toHaveBeenLastCalledWith({ theme: 'nord' });
    fireEvent.click(screen.getByRole('radio', { name: 'Dots' }));
    expect(onChange).toHaveBeenLastCalledWith({ graphs: 'dots' });
    fireEvent.click(screen.getByRole('radio', { name: '80%' }));
    expect(onChange).toHaveBeenLastCalledWith({ textSize: 80 });
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'light' });
  });

  it("puts the layout's own theme first as {layout} (Default) and does not list it twice", () => {
    render(
      <LookSettings
        look={{ ...look, layout: 'neon', theme: 'nord' }}
        layouts={two}
        onChange={() => {}}
      />,
    );
    const values = within(screen.getByRole('group', { name: 'Theme' }))
      .getAllByRole('radio')
      .map((r) => (r as HTMLInputElement).value);
    expect(values[0]).toBe('nord');
    expect(values.filter((v) => v === 'nord')).toHaveLength(1);
    expect(values).toHaveLength(12);
    expect(screen.getByRole('radio', { name: /^Neon \(Default\)/ })).toBeTruthy();
  });

  it('shows a dark and a light swatch on every theme card', () => {
    render(<LookSettings look={look} layouts={two} onChange={() => {}} />);
    const group = screen.getByRole('group', { name: 'Theme' });
    expect(group.querySelectorAll('.ds-theme-swatch[data-theme="dark"]')).toHaveLength(
      12,
    );
    expect(group.querySelectorAll('.ds-theme-swatch[data-theme="light"]')).toHaveLength(
      12,
    );
  });
});
