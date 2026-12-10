import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Frame } from '../components/Shell';
import { LayoutProvider, applyLayoutRoot, applyLookRoot } from './index';
import { LAYOUTS, TERMINAL_LAYOUT, resolveLook } from './registry';
import { TEST_LAYOUT } from './__tests__/testLayout';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('class');
  for (const a of [
    'data-layout',
    'data-mode',
    'data-theme',
    'data-theme-id',
    'data-graphs',
  ])
    document.documentElement.removeAttribute(a);
});

function Window() {
  return (
    <Frame header={<header>head</header>} menu={<nav>menu</nav>}>
      <p>page</p>
    </Frame>
  );
}

describe('the app frame', () => {
  it('mounts the Terminal Frame without a provider', () => {
    const { container } = render(<Window />);
    expect(container.querySelector('.ds-frame')).not.toBeNull();
    expect(screen.getByText('page')).toBeTruthy();
  });

  // LOOK261 (D442; replaces "mounts the chosen layout Frame", a layout no longer brings a frame): whatever layout is
  // chosen, the app mounts the same frame, with every slot and the page.
  it.each(LAYOUTS.map((l) => l.slug))(
    '%s: mounts the one frame, with every slot and the page',
    (slug) => {
      const layout = LAYOUTS.find((l) => l.slug === slug) as (typeof LAYOUTS)[number];
      const { container } = render(
        <LayoutProvider layout={layout}>
          <Window />
        </LayoutProvider>,
      );
      expect(container.querySelectorAll('.ds-frame')).toHaveLength(1);
      expect(container.querySelector('[data-test-frame]')).toBeNull();
      for (const t of ['head', 'menu', 'page']) expect(screen.getByText(t)).toBeTruthy();
    },
  );
});

describe('the page root', () => {
  it('carries the Terminal class and data-layout, and mirrors the mode', () => {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'light');
    applyLayoutRoot(TERMINAL_LAYOUT);
    expect(root.classList.contains('layout-terminal')).toBe(true);
    expect(root.getAttribute('data-layout')).toBe('current');
    expect(root.getAttribute('data-mode')).toBe('light');
    root.removeAttribute('data-theme');
    applyLayoutRoot(TERMINAL_LAYOUT);
    expect(root.getAttribute('data-mode')).toBe('system');
  });

  it('swaps the root class of a layout and leaves other classes alone', () => {
    const root = document.documentElement;
    root.className = 'layout-terminal other';
    const layouts = [...LAYOUTS, TEST_LAYOUT];
    applyLayoutRoot(TEST_LAYOUT, root, layouts);
    expect(root.className.split(' ').sort()).toEqual(['layout-test', 'other']);
    expect(root.getAttribute('data-layout')).toBe('sheet');
    applyLayoutRoot(TERMINAL_LAYOUT, root, layouts);
    expect(root.className.split(' ').sort()).toEqual(['layout-terminal', 'other']);
  });

  it('applies a whole look: theme id, mode, graphs; data-theme-name and data-pal stay as they are', () => {
    const root = document.documentElement;
    root.setAttribute('data-theme-name', 'terminal');
    root.setAttribute('data-pal', 'dracula');
    applyLookRoot(resolveLook({ mode: 'dark', graphs: 'dots', theme: 'nord' }));
    expect(root.getAttribute('data-theme-id')).toBe('nord');
    expect(root.getAttribute('data-mode')).toBe('dark');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-graphs')).toBe('dotted');
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(root.getAttribute('data-pal')).toBe('dracula');
    applyLookRoot(resolveLook({}));
    expect(root.getAttribute('data-mode')).toBe('system');
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.hasAttribute('data-graphs')).toBe(false);
  });
});
