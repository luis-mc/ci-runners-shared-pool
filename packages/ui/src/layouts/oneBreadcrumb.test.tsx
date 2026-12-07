// CRSP715 guard (UX-112): every layout draws ONE breadcrumb, the frame's, from `place`. A page draws no second trail.
import { cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Header, type FrameProps, type NavItem } from '../components/Shell';
import { Frame as CurrentFrame } from './current/Frame';
import { BulletinFrame } from './bulletin/Frame';
import { GatesFrame } from './gates/Frame';
import { MissionFrame } from './mission/Frame';
import { NeonFrame } from './neon/Frame';
import { PhosphorFrame } from './phosphor/Frame';
import { PixelFrame } from './pixel/Frame';
import { PromptFrame } from './prompt/Frame';
import { RadarFrame } from './radar/Frame';
import { SheetFrame } from './sheet/Frame';

afterEach(cleanup);

const FRAMES: [string, ComponentType<FrameProps>][] = [
  ['current', CurrentFrame],
  ['neon', NeonFrame],
  ['gates', GatesFrame],
  ['prompt', PromptFrame],
  ['bulletin', BulletinFrame],
  ['phosphor', PhosphorFrame],
  ['mission', MissionFrame],
  ['pixel', PixelFrame],
  ['sheet', SheetFrame],
  ['radar', RadarFrame],
];

const AREAS: NavItem[] = [
  { to: '/pool', label: 'Now', pages: [{ to: '/pool/now', label: 'Now' }] },
  {
    to: '/analytics',
    label: 'Analytics',
    pages: [{ to: '/analytics/savings', label: 'Savings' }],
  },
];

const PLACE = {
  trail: [{ label: 'Analytics', to: '/analytics' }, { label: 'Savings' }],
  path: '/analytics/savings',
};

function show(Frame: ComponentType<FrameProps>) {
  return render(
    <MemoryRouter initialEntries={['/analytics/savings']}>
      <Frame
        header={
          <Header
            product="CI Runners Shared Pool"
            status="1 of 1 machine online"
            live="live updates"
            paletteHint="Ctrl+K"
            onPalette={() => undefined}
            menu={<button type="button">octo</button>}
          />
        }
        menu={<nav aria-label="Areas">menu</nav>}
        areas={AREAS}
        place={PLACE}
      >
        <p>the page</p>
      </Frame>
    </MemoryRouter>,
  );
}

describe('one breadcrumb on every layout (UX-112)', () => {
  for (const [slug, Frame] of FRAMES) {
    it(`${slug}: the frame draws one trail with a link up and the page as the current step`, () => {
      const { container } = show(Frame);
      const trails = container.querySelectorAll('nav[aria-label="You are here"]');
      expect(trails).toHaveLength(1);
      const trail = trails[0] as HTMLElement;
      expect(trail.querySelector('a[href="/analytics"]')?.textContent).toBe('Analytics');
      expect(trail.querySelector('[aria-current="page"]')?.textContent).toBe('Savings');
      // No "Back to <parent>" link beside it: the parent step is the way up.
      expect(
        [...container.querySelectorAll('a')].filter((a) =>
          /^(← )?Back to /.test(a.textContent ?? ''),
        ),
      ).toHaveLength(0);
    });
  }
});
