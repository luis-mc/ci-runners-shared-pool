// CRSP715 guard (UX-112): every layout draws ONE breadcrumb, the frame's, from `place`. A page draws no second trail.
// LOOK261 (D442): there is one frame now, so the guard mounts it under every layout's page root, once each; and (owner,
// 09 Dec 18:40, LOOK258) the trail shows from three steps, because a page of one or two steps is already lit in the menu.
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Frame, Header, type FramePlace, type NavItem } from '../components/Shell';
import { LAYOUTS } from './registry';
import { applyLayoutRoot } from './index';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('class');
  document.documentElement.removeAttribute('data-layout');
});

const AREAS: NavItem[] = [
  { to: '/pool', label: 'Now', pages: [{ to: '/pool/now', label: 'Now' }] },
  {
    to: '/analytics',
    label: 'Analytics',
    pages: [{ to: '/analytics/savings', label: 'Savings' }],
  },
];

const DEEP: FramePlace = {
  trail: [
    { label: 'Analytics', to: '/analytics' },
    { label: 'Savings', to: '/analytics/savings' },
    { label: 'Last week' },
  ],
  path: '/analytics/savings/week',
};

function show(place: FramePlace) {
  return render(
    <MemoryRouter initialEntries={[place.path]}>
      <Frame
        header={
          <Header
            product="CI Runners Shared Pool"
            status="1 of 1 machine online"
            paletteHint="Ctrl+K"
            onPalette={() => undefined}
            menu={<button type="button">octo</button>}
          />
        }
        menu={<nav aria-label="Areas">menu</nav>}
        areas={AREAS}
        place={place}
      >
        <p>the page</p>
      </Frame>
    </MemoryRouter>,
  );
}

describe('one breadcrumb on every layout (UX-112)', () => {
  for (const layout of LAYOUTS) {
    it(`${layout.slug}: the frame draws one trail with a link up and the page as the current step`, () => {
      applyLayoutRoot(layout);
      const { container } = show(DEEP);
      const trails = container.querySelectorAll('nav[aria-label="You are here"]');
      expect(trails).toHaveLength(1);
      const trail = trails[0] as HTMLElement;
      expect(trail.querySelector('a[href="/analytics"]')?.textContent).toBe('Analytics');
      expect(trail.querySelector('a[href="/analytics/savings"]')?.textContent).toBe(
        'Savings',
      );
      expect(trail.querySelector('[aria-current="page"]')?.textContent).toBe('Last week');
      // No "Back to <parent>" link beside it: the parent step is the way up.
      expect(
        [...container.querySelectorAll('a')].filter((a) =>
          /^(← )?Back to /.test(a.textContent ?? ''),
        ),
      ).toHaveLength(0);
    });
  }

  // LOOK258 (owner, 09 Dec 18:40): an area page (one step) or a section page (two) is already lit in the menu.
  it('draws no trail for one or two steps, and one from three', () => {
    const one = show({ trail: [{ label: 'Analytics' }], path: '/analytics' });
    expect(one.container.querySelectorAll('nav[aria-label="You are here"]')).toHaveLength(
      0,
    );
    expect(one.container.querySelector('[data-frame-crumb]')).toBeNull();
    one.unmount();
    const two = show({
      trail: [{ label: 'Analytics', to: '/analytics' }, { label: 'Savings' }],
      path: '/analytics/savings',
    });
    expect(two.container.querySelectorAll('nav[aria-label="You are here"]')).toHaveLength(
      0,
    );
    two.unmount();
    const three = show(DEEP);
    expect(
      three.container.querySelectorAll('nav[aria-label="You are here"]'),
    ).toHaveLength(1);
  });
});
