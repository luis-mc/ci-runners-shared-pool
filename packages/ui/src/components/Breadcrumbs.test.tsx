// @vitest-environment jsdom
// Component 112 (LOOK127, UX-112; amends component 2): a sub-page trail and one Back link to its parent.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Breadcrumbs } from './Shell';

afterEach(cleanup);
const trail = [{ to: '/analytics', label: 'Analytics' }, { label: 'Tests' }];

describe('Breadcrumbs back link (component 112)', () => {
  it('no back sentence keeps the old trail', () => {
    const { container } = render(
      <MemoryRouter>
        <Breadcrumbs trail={trail} />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-back]')).toBeNull();
  });
  it('one Back link to the nearest parent with an address, named from the trail', () => {
    const { container } = render(
      <MemoryRouter>
        <Breadcrumbs trail={trail} back="← Back to {name}" />
      </MemoryRouter>,
    );
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(['Analytics', '← Back to Analytics']);
    expect(links[1]?.getAttribute('href')).toBe('/analytics');
    expect(container.querySelectorAll('[data-back]')).toHaveLength(1);
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('Tests');
  });
  it('a trail with no parent address draws no Back link', () => {
    const { container } = render(
      <MemoryRouter>
        <Breadcrumbs
          trail={[{ label: 'Home' }, { label: 'Here' }]}
          back="Back to {name}"
        />
      </MemoryRouter>,
    );
    expect(container.querySelector('[data-back]')).toBeNull();
  });
});
