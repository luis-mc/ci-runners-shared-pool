// @vitest-environment jsdom
// Components 94 (Layout picker), 96 (Look settings: Layout and Colour scheme, D459) and the Theme choice extension (42 with 95).
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
  { slug: 'current', theme: 'current-default', preview: <i>a</i> },
  { slug: 'neon', theme: 'neon-default', preview: <i>b</i> },
];

describe('Layout picker', () => {
  const cards = [
    { slug: 'current', name: 'Terminal', description: 'One.', preview: <i /> },
    { slug: 'neon', name: 'Neon', description: 'Two.', preview: <i /> },
    { slug: 'radar', name: 'Radar', description: 'Three.', preview: <i /> },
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
    expect(onPick).toHaveBeenCalledWith('radar');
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
  it('lists the layout, colour scheme, graphs, text size and mode in that order, one change per pick', () => {
    const onChange = vi.fn();
    render(<LookSettings look={look} layouts={two} onChange={onChange} />);
    // Compare 112 (LOOK396): three tabs, Layout, Colour scheme and Display; each holds its sections in this order.
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Layout',
      'Colour scheme',
      'Display',
    ]);
    fireEvent.click(screen.getByRole('button', { name: /Neon/ }));
    expect(onChange).toHaveBeenLastCalledWith({ layout: 'neon', theme: 'neon-default' });
    fireEvent.click(screen.getByRole('tab', { name: 'Colour scheme' }));
    fireEvent.click(screen.getByRole('radio', { name: /^Nord/ }));
    expect(onChange).toHaveBeenLastCalledWith({ theme: 'nord' });
    fireEvent.click(screen.getByRole('tab', { name: 'Display' }));
    const names = ['Graphs', 'Text size', 'Mode'];
    const els = names.map((n) => screen.getByRole('group', { name: n }));
    for (let i = 1; i < els.length; i++)
      expect(
        els[i - 1]!.compareDocumentPosition(els[i]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dots' }));
    expect(onChange).toHaveBeenLastCalledWith({ graphs: 'dots' });
    fireEvent.click(screen.getByRole('button', { name: '80%' }));
    expect(onChange).toHaveBeenLastCalledWith({ textSize: 80 });
    fireEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'light' });
  });

  it('offers the 24 colour schemes in one list with no Default entry, whatever the layout (LOOK287)', () => {
    const group = (name: string) =>
      within(screen.getByRole('group', { name }))
        .getAllByRole('radio')
        .map((r) => (r as HTMLInputElement).value);
    for (const layout of ['current', 'neon']) {
      cleanup();
      render(
        <LookSettings
          tab="scheme"
          look={{ ...look, layout }}
          layouts={two}
          onChange={() => {}}
        />,
      );
      expect(screen.queryByRole('group', { name: 'Colour themes' })).toBeNull();
      expect(screen.queryByRole('group', { name: 'Terminal palettes' })).toBeNull();
      expect(screen.queryByRole('group', { name: 'Layout palettes' })).toBeNull();
      expect(group('Colour scheme')).toEqual([
        'phosphor',
        'tokyo-night',
        'catppuccin',
        'gruvbox',
        'solarized',
        'nord',
        'terminal-green',
        'terminal-amber',
        'terminal-ice',
        'terminal-btop',
        'terminal-dracula',
        'terminal-mocha',
        'vt100-green',
        'ibm-amber',
        'micro-c64',
        'radar-default',
        'bulletin-default',
        'phosphor-default',
        'neon-default',
        'gates-default',
        'prompt-default',
        'mission-default',
        'pixel-default',
        'sheet-default',
      ]);
    }
    expect(screen.queryByRole('radio', { name: /^Default colours/ })).toBeNull();
    expect(screen.queryByRole('radio', { name: /^Terminal / })).toBeNull();
    expect(screen.getByRole('radio', { name: /^Dracula/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Phosphor CRT palette/ })).toBeTruthy();
  });

  it('picking a layout sends the layout with its own scheme, picking a scheme sends the scheme only (LOOK286)', () => {
    const onChange = vi.fn();
    render(<LookSettings look={look} layouts={two} onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Colour scheme' }));
    fireEvent.click(screen.getByRole('radio', { name: /^Radar palette/ }));
    expect(onChange).toHaveBeenLastCalledWith({ theme: 'radar-default' });
    fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));
    fireEvent.click(screen.getByRole('button', { name: /Neon/ }));
    expect(onChange).toHaveBeenLastCalledWith({ layout: 'neon', theme: 'neon-default' });
  });

  it('checks the scheme a stored default paints: Dracula for default and current-default (LOOK287)', () => {
    for (const theme of ['default', 'current-default']) {
      cleanup();
      render(
        <LookSettings
          tab="scheme"
          look={{ ...look, theme }}
          layouts={two}
          onChange={() => {}}
        />,
      );
      expect(
        screen.getByRole<HTMLInputElement>('radio', { name: /^Dracula/ }).checked,
      ).toBe(true);
    }
  });

  it('names the Theme under the list: layout · scheme', () => {
    const { rerender } = render(
      <LookSettings tab="scheme" look={look} layouts={two} onChange={() => {}} />,
    );
    expect(screen.getByText('Theme: Terminal · Dracula')).toBeTruthy();
    rerender(
      <LookSettings
        tab="scheme"
        look={{ ...look, layout: 'sheet', theme: 'radar-default' }}
        layouts={two}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText('Theme: Worksheet · Radar palette')).toBeTruthy();
    rerender(
      <LookSettings
        tab="scheme"
        look={{ ...look, theme: 'nord' }}
        layouts={two}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText('Theme: Terminal · Nord')).toBeTruthy();
  });

  it('shows a dark and a light swatch on every scheme card', () => {
    const { container } = render(
      <LookSettings tab="scheme" look={look} layouts={two} onChange={() => {}} />,
    );
    expect(
      container.querySelectorAll('.ds-theme-swatch[data-theme="dark"]'),
    ).toHaveLength(24);
    expect(
      container.querySelectorAll('.ds-theme-swatch[data-theme="light"]'),
    ).toHaveLength(24);
  });
});

describe('Look settings frames (CRSP658)', () => {
  it('draws one frame for each of Layout, Colour scheme and Display, with no frame inside a frame', () => {
    const { container } = render(
      <LookSettings look={look} layouts={two} onChange={() => undefined} />,
    );
    const titles: (string | null)[] = [];
    for (const tab of ['Layout', 'Colour scheme', 'Display']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      titles.push(
        ...[
          ...container.querySelectorAll('.ds-pane > .ds-pane__head h2, .ds-pane h2'),
        ].map((h) => h.textContent),
      );
    }
    expect(titles).toEqual(['Layout', 'Colour scheme', 'Display']);
    expect(container.querySelectorAll('.ds-pane .ds-pane').length).toBe(0);
    expect(screen.queryByRole('heading', { name: 'Look' })).toBeNull();
  });

  it('keeps each help line and marks only the layout in use as Current', () => {
    render(
      <LookSettings
        look={{ ...look, layout: 'neon' }}
        layouts={two}
        onChange={() => undefined}
      />,
    );
    expect(
      screen.getByText('How the console is drawn. Every layout shows the same pages.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Colour scheme' }));
    expect(
      screen.getByText('The colours. Any scheme works with any layout.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));
    const marks = screen.getAllByText('✓ Current');
    expect(marks.length).toBe(1);
    expect(marks[0]!.closest('button')!.getAttribute('data-slug')).toBe('neon');
  });

  it('shows no Save or Cancel action', () => {
    render(<LookSettings look={look} layouts={two} onChange={() => undefined} />);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(screen.queryByText('Nothing changed yet.')).toBeNull();
  });
});

describe('Layout card size (CRSP658)', () => {
  const css = readFileSync(resolve(__dirname, '../components.css'), 'utf8');
  it('sizes the cards in the shared part: fixed 14rem columns, auto-fill, two at 599px, one at 374px', () => {
    expect(css).toMatch(/\.ds-layout-picker \{[^}]*repeat\(auto-fill, 14rem\)/);
    expect(css).toMatch(
      /max-width: 599px\) \{\s*\.ds-layout-picker\[data-variant='cards'\] \{\s*grid-template-columns: repeat\(2/,
    );
    expect(css).toMatch(
      /max-width: 374px\) \{\s*\.ds-layout-picker\[data-variant='cards'\] \{\s*grid-template-columns: minmax\(0, 1fr\)/,
    );
  });
  it('no layout skin resizes the cards or the picture', () => {
    const dir = resolve(__dirname, '../layouts');
    const hits: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const f = resolve(d, e.name);
        if (e.isDirectory()) walk(f);
        else if (
          e.name.endsWith('.css') &&
          /ds-layout-(picker|card)/.test(readFileSync(f, 'utf8'))
        )
          hits.push(f);
      }
    };
    walk(dir);
    expect(hits).toEqual([]);
  });
});

describe('Look settings: Motion (LOOK415, D793)', () => {
  it('draws On, Off and Follow system when the page gives the Motion choice, and reports a pick', () => {
    const onChange = vi.fn();
    render(
      <LookSettings
        tab="display"
        look={look}
        layouts={two}
        onChange={() => undefined}
        motion={{ value: 'on', onChange }}
      />,
    );
    const group = screen.getByRole('group', { name: 'Motion' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['On', 'Off', 'Follow system']);
    fireEvent.click(within(group).getByRole('button', { name: 'Off' }));
    expect(onChange).toHaveBeenCalledWith('off');
  });

  it('draws no Motion setting when the page gives none', () => {
    render(<LookSettings look={look} layouts={two} onChange={() => undefined} />);
    expect(screen.queryByText('Motion')).toBeNull();
  });
});
