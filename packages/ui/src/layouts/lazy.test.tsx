// @vitest-environment jsdom
// CRSP494 (R6.14): a layout other than Terminal arrives as a chunk of its own. Until it has arrived, its Frame draws
// Terminal's frame around the same page (usable, never blank) and its Preview keeps the 120 by 80 picture box.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { FrameProps } from '../components/Shell';
import { lazyLayout, type LayoutParts } from './lazy';
import { LAYOUTS, TERMINAL_LAYOUT, defaultThemeAlias } from './registry';

afterEach(cleanup);

function OwnFrame({ children }: FrameProps) {
  return <div data-testid="own-frame">{children}</div>;
}
function OwnPreview() {
  return <svg data-testid="own-preview" />;
}

/** A layout chunk that arrives when the test says so. */
function chunk() {
  let arrive: (p: LayoutParts) => void = () => undefined;
  let calls = 0;
  const load = () => {
    calls += 1;
    return new Promise<LayoutParts>((r) => (arrive = r));
  };
  return { load, arrive: (p: LayoutParts) => arrive(p), calls: () => calls };
}

describe('lazyLayout', () => {
  it('names its root class and its <slug>-default theme from the slug', () => {
    const l = lazyLayout('neon', chunk().load);
    expect(l.slug).toBe('neon');
    expect(l.rootClass).toBe('layout-neon');
    expect(l.theme).toBe(defaultThemeAlias('neon'));
  });

  it("draws Terminal's frame around the page until the chunk arrives, then its own", async () => {
    const c = chunk();
    const l = lazyLayout('pixel', c.load);
    const { container } = render(
      <l.Frame header={null} menu={null}>
        <p>page</p>
      </l.Frame>,
    );
    expect(container.querySelector('.ds-frame')).not.toBeNull();
    expect(screen.getByText('page')).toBeTruthy();
    expect(screen.queryByTestId('own-frame')).toBeNull();
    await act(() => {
      c.arrive({ Frame: OwnFrame, Preview: OwnPreview });
      return Promise.resolve();
    });
    expect(await screen.findByTestId('own-frame')).toBeTruthy();
    expect(screen.getByText('page')).toBeTruthy();
    expect(container.querySelector('.ds-frame')).toBeNull();
  });

  it('keeps the picture box while the chunk loads, and loads the chunk once for Frame and Preview', async () => {
    const c = chunk();
    const l = lazyLayout('radar', c.load);
    const { container } = render(
      <>
        <l.Preview mode="dark" />
        <l.Frame header={null} menu={null}>
          <p>page</p>
        </l.Frame>
      </>,
    );
    const box = container.querySelector('svg[data-layout-preview="loading"]');
    expect(box?.getAttribute('viewBox')).toBe('0 0 120 80');
    await act(() => {
      c.arrive({ Frame: OwnFrame, Preview: OwnPreview });
      return Promise.resolve();
    });
    expect(await screen.findByTestId('own-preview')).toBeTruthy();
    expect(c.calls()).toBe(1);
  });
});

describe('lazyLayout screens (CRSP508)', () => {
  const data = undefined;
  const slots = {
    notices: null,
    tiles: <p>tiles</p>,
    savings: null,
    alert: null,
    bestNext: null,
    machines: null,
    nextToStart: null,
    labels: null,
    timeline: null,
  };
  it('has no screens unless the layout names them, so the console page shows', () => {
    expect(lazyLayout('neon', chunk().load).screens).toBeUndefined();
  });

  it("draws the console's own page until the chunk arrives, then the layout's arrangement of the same slots", async () => {
    const c = chunk();
    const l = lazyLayout('radar', c.load, { screens: ['overview'] });
    const Overview = l.screens?.overview;
    expect(Overview).toBeDefined();
    if (!Overview) return;
    render(
      <Overview title="Overview" lead="lead" data={data} slots={slots}>
        <p>console page</p>
      </Overview>,
    );
    expect(screen.getByText('console page')).toBeTruthy();
    await act(() => {
      c.arrive({
        Frame: OwnFrame,
        Preview: OwnPreview,
        screens: {
          overview: (p) => <section data-testid="own-overview">{p.slots.tiles}</section>,
        },
      });
      return Promise.resolve();
    });
    expect(await screen.findByTestId('own-overview')).toBeTruthy();
    expect(screen.getByText('tiles')).toBeTruthy();
    expect(screen.queryByText('console page')).toBeNull();
  });

  it("keeps the console's page when the chunk brings no template for a named screen", async () => {
    const c = chunk();
    const l = lazyLayout('pixel', c.load, { screens: ['overview'] });
    const Overview = l.screens?.overview;
    if (!Overview) throw new Error('no overview');
    render(
      <Overview title="Overview" lead="lead" data={data} slots={slots}>
        <p>console page</p>
      </Overview>,
    );
    await act(() => {
      c.arrive({ Frame: OwnFrame, Preview: OwnPreview });
      return Promise.resolve();
    });
    expect(await screen.findByText('console page')).toBeTruthy();
  });
});

describe('the registry', () => {
  // LOOK260 (D442): every layout draws the one shared frame; only its Preview is a chunk. The frame is not lazy any more.
  it('keeps every layout on the shared frame, with its own root class and the one default scheme', () => {
    for (const l of LAYOUTS) {
      expect(l.rootClass).toBe(
        l.slug === 'current' ? 'layout-terminal' : `layout-${l.slug}`,
      );
      expect(l.theme).toBe('terminal-dracula');
      expect(typeof l.Frame).toBe('function');
      expect(typeof l.Preview).toBe('function');
    }
    expect(new Set(LAYOUTS.map((l) => l.Frame)).size).toBe(1);
    expect(LAYOUTS[0]?.slug).toBe(TERMINAL_LAYOUT.slug);
  });
});
