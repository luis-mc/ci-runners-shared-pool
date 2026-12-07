// UX-2 (LOOK35): the top menu marks the open item by aria-current only; no class `active` that no rule styles.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Frame, Header, PhoneMenu, StatusLine, TopMenu, type NavItem } from './Shell';
import { KeyHints } from './KeyHints';

afterEach(cleanup);

describe('TopMenu', () => {
  it('marks the open item with aria-current and never adds the class active', () => {
    render(
      <MemoryRouter initialEntries={['/pool']}>
        <TopMenu
          items={[
            { to: '/', label: 'Overview', end: true },
            { to: '/pool', label: 'Pool' },
          ]}
        />
      </MemoryRouter>,
    );
    const open = screen.getByRole('link', { name: 'Pool' });
    const other = screen.getByRole('link', { name: 'Overview' });
    expect(open.getAttribute('aria-current')).toBe('page');
    expect(other.getAttribute('aria-current')).toBeNull();
    expect(open.className).toBe('ds-topmenu__link');
    expect(other.className).toBe('ds-topmenu__link');
  });
});

const AREAS: NavItem[] = [
  { to: '/', label: 'Overview', end: true, glyph: '◆' },
  {
    to: '/pool',
    label: 'Pool',
    pages: [
      { to: '/pool/machines', label: 'Machines' },
      { to: '/pool/queue', label: 'Queue' },
    ],
  },
  { to: '/doctor', label: 'Doctor' },
];

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

const rail = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TopMenu items={AREAS} placement="rail" />
      <Where />
    </MemoryRouter>,
  );

describe('TopMenu placement top (unchanged)', () => {
  it('draws no number, glyph, toggle or rail class unless asked', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/pool']}>
        <TopMenu items={[{ to: '/pool', label: 'Pool' }]} />
      </MemoryRouter>,
    );
    const link = container.querySelector('a');
    expect(link?.innerHTML).toBe('Pool');
    expect(link?.hasAttribute('aria-keyshortcuts')).toBe(false);
    const nav = container.querySelector('nav');
    expect(nav?.className).toBe('ds-topmenu');
    expect(nav?.hasAttribute('data-placement')).toBe(false);
    expect(container.querySelector('button')).toBeNull();
  });

  it('opens the nth area on a number key only when numberKeys is on', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <TopMenu items={AREAS} numberKeys />
        <Where />
      </MemoryRouter>,
    );
    fireEvent.keyDown(document.body, { key: '3' });
    expect(screen.getByTestId('where').textContent).toBe('/doctor');
  });
});

describe('TopMenu placement rail', () => {
  it('marks the open area with aria-current and shows its sub-pages only', () => {
    rail('/pool/queue');
    expect(screen.getByRole('link', { name: /Pool/ }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      screen.getByRole('link', { name: /Overview/ }).getAttribute('aria-current'),
    ).toBeNull();
    expect(screen.getByRole('link', { name: 'Queue' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(
      screen.getByRole('link', { name: 'Machines' }).getAttribute('aria-current'),
    ).toBeNull();
  });

  it('hides the sub-pages of an area that is not open', () => {
    rail('/doctor');
    expect(screen.queryByRole('link', { name: 'Machines' })).toBeNull();
  });

  it('numbers the areas for the reader and the key, and hides the digit and glyph from speech', () => {
    rail('/');
    const link = screen.getByRole('link', { name: /Pool/ });
    expect(link.getAttribute('aria-keyshortcuts')).toBe('2');
    expect(link.querySelector('.ds-topmenu__num')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(
      screen.getByRole('link', { name: /Overview/ }).querySelector('.ds-topmenu__glyph')
        ?.textContent,
    ).toBe('◆');
  });

  it('opens the area with that number on a number key, but not while typing', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <TopMenu items={AREAS} placement="rail" />
        <input aria-label="Search" />
        <Where />
      </MemoryRouter>,
    );
    fireEvent.keyDown(document.body, { key: '2' });
    expect(screen.getByTestId('where').textContent).toBe('/pool');
    fireEvent.keyDown(screen.getByLabelText('Search'), { key: '3' });
    expect(screen.getByTestId('where').textContent).toBe('/pool');
    fireEvent.keyDown(document.body, { key: '3', ctrlKey: true });
    expect(screen.getByTestId('where').textContent).toBe('/pool');
    fireEvent.keyDown(document.body, { key: '9' });
    expect(screen.getByTestId('where').textContent).toBe('/pool');
  });

  it('turns number keys off when asked', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <TopMenu items={AREAS} placement="rail" numberKeys={false} />
        <Where />
      </MemoryRouter>,
    );
    fireEvent.keyDown(document.body, { key: '2' });
    expect(screen.getByTestId('where').textContent).toBe('/');
  });

  it('walks with the arrow keys, Home and End, and stops at both ends', () => {
    rail('/pool');
    const overview = screen.getByRole('link', { name: /Overview/ });
    overview.focus();
    fireEvent.keyDown(overview, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /Pool/ }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Machines' }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'End' });
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /Doctor/ }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /Doctor/ }));
    fireEvent.keyDown(document.activeElement as Element, { key: 'Home' });
    expect(document.activeElement).toBe(overview);
    fireEvent.keyDown(overview, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(overview);
  });

  it('has a Menu button for a phone that names the open area, and Esc closes it', () => {
    rail('/pool');
    const nav = screen.getByRole('navigation', { name: 'Areas' });
    const toggle = screen.getByRole('button', { name: 'Menu: Pool' });
    expect(nav.hasAttribute('data-open')).toBe(false);
    fireEvent.click(toggle);
    expect(nav.hasAttribute('data-open')).toBe(true);
    expect(screen.getByRole('button', { name: 'Close the menu' })).toBeTruthy();
    const link = screen.getByRole('link', { name: /Overview/ });
    link.focus();
    fireEvent.keyDown(link, { key: 'Escape' });
    expect(nav.hasAttribute('data-open')).toBe(false);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Menu: Pool' }),
    );
  });

  it('closes the phone menu when a link is followed', () => {
    rail('/');
    fireEvent.click(screen.getByRole('button', { name: 'Menu: Overview' }));
    fireEvent.click(screen.getByRole('link', { name: /Doctor/ }));
    expect(
      screen.getByRole('navigation', { name: 'Areas' }).hasAttribute('data-open'),
    ).toBe(false);
  });

  it('registers the number keys as a key hint', () => {
    render(
      <MemoryRouter>
        <Frame
          header={null}
          menu={<TopMenu items={AREAS} placement="rail" />}
          hints={<KeyHints variant="inline" />}
          menuPlacement="rail"
        >
          page
        </Frame>
      </MemoryRouter>,
    );
    expect(screen.getByRole('list', { name: 'Keys' }).textContent).toContain(
      'Go to an area',
    );
  });
});

describe('Frame', () => {
  it('keeps the order header, menu, banner, strip, main, bar slot, status, hints for the top menu', () => {
    const { container } = render(
      <MemoryRouter>
        <Frame
          header={<i data-x="header" />}
          menu={<i data-x="menu" />}
          banner={<i data-x="banner" />}
          strip={<i data-x="strip" />}
          status={<i data-x="status" />}
          hints={<i data-x="hints" />}
        >
          <b data-x="child" />
        </Frame>
      </MemoryRouter>,
    );
    const frame = container.querySelector('.ds-frame');
    expect(frame?.hasAttribute('data-menu')).toBe(false);
    const order = Array.from(frame?.querySelectorAll('[data-x], .ds-bar-slot') ?? []).map(
      (e) => e.getAttribute('data-x') ?? 'bar-slot',
    );
    expect(order).toEqual([
      'header',
      'menu',
      'banner',
      'strip',
      'child',
      'bar-slot',
      'status',
      'hints',
    ]);
    expect(frame?.querySelector('.ds-frame__body')).toBeNull();
  });

  it('puts the rail beside the page, with the banner and main in the page column', () => {
    const { container } = render(
      <MemoryRouter>
        <Frame
          header={<i data-x="header" />}
          menu={<i data-x="menu" />}
          banner={<i data-x="banner" />}
          menuPlacement="rail"
        >
          <b data-x="child" />
        </Frame>
      </MemoryRouter>,
    );
    const body = container.querySelector('.ds-frame__body');
    expect(container.querySelector('.ds-frame')?.getAttribute('data-menu')).toBe('rail');
    expect(body?.children[0]?.getAttribute('data-x')).toBe('menu');
    const page = body?.querySelector('.ds-frame__page');
    expect(page?.querySelector('[data-x="banner"]')).not.toBeNull();
    expect(page?.querySelector('main#main [data-x="child"]')).not.toBeNull();
    expect(container.querySelector('.ds-frame > [data-x="header"]')).not.toBeNull();
  });
});

describe('StatusLine', () => {
  it('draws each given slot in order and skips the empty ones', () => {
    const { container } = render(
      <StatusLine
        place="Pool > Machines"
        live="live"
        hints={<KeyHints items={[{ keys: '?', does: 'Keys' }]} variant="inline" />}
      />,
    );
    const slots = Array.from(container.querySelectorAll('[data-slot]')).filter((e) =>
      e.classList.contains('ds-statusline__slot'),
    );
    expect(slots.map((e) => e.getAttribute('data-slot'))).toEqual([
      'place',
      'live',
      'hints',
    ]);
    expect(screen.getByRole('contentinfo', { name: 'Status' })).toBeTruthy();
  });

  it('draws nothing when no slot has content', () => {
    const { container } = render(<StatusLine live={null} cli={false} />);
    expect(container.textContent).toBe('');
    expect(container.innerHTML).toBe('');
  });
});

describe('Header slots', () => {
  it('shows the needs-you slot after the live mark, and nothing when it is empty', () => {
    const base = { product: 'crsp', paletteHint: 'Ctrl K', onPalette: () => undefined };
    const { container, rerender } = render(
      <Header {...base} live="live" needs="Needs you 2" />,
    );
    expect(container.querySelector('.ds-header__needs')?.textContent).toBe('Needs you 2');
    rerender(<Header {...base} live="live" />);
    expect(container.querySelector('.ds-header__needs')).toBeNull();
  });
});

// LOOK219: the phone menu. One sheet, every area with its pages under it, any page in two presses.
describe('PhoneMenu', () => {
  const MORE: NavItem[] = [
    ...AREAS,
    {
      to: '/analytics',
      label: 'Analytics',
      pages: [
        { to: '/analytics', label: 'Overview', end: true },
        { to: '/analytics/savings', label: 'Savings' },
      ],
    },
  ];
  const phone = (path: string, extra: Partial<Parameters<typeof PhoneMenu>[0]> = {}) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <button type="button">before</button>
        <PhoneMenu items={MORE} {...extra} />
        <Where />
      </MemoryRouter>,
    );
  const button = () => screen.getByRole('button', { name: /^Menu:/ });

  it('names the open area on the button and starts closed, with aria-expanded', () => {
    phone('/pool/queue');
    expect(button().textContent).toBe('Menu: Pool');
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the open area pages as a tab row under the button, the page open, and moves on a press', () => {
    phone('/pool/queue');
    const row = screen.getByRole('tablist', { name: 'Pool sections' });
    expect(row.getAttribute('data-scroll')).toBe('true');
    expect(
      within(row).getByRole('tab', { name: 'Queue' }).getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.click(within(row).getByRole('tab', { name: 'Machines' }));
    expect(screen.getByTestId('where').textContent).toBe('/pool/machines');
  });

  it('draws no tab row on an area without pages', () => {
    phone('/doctor');
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('opens one sheet with every area, the open one open and marked, the others closed', () => {
    phone('/pool/queue');
    fireEvent.click(button());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    const sheet = screen.getByRole('dialog', { name: 'Menu' });
    expect(sheet.getAttribute('aria-modal')).toBe('true');
    const nav = within(sheet).getByRole('navigation', { name: 'Areas' });
    const pool = within(nav).getByRole('button', { name: 'Pool' });
    expect(pool.getAttribute('aria-expanded')).toBe('true');
    expect(pool.getAttribute('aria-current')).toBe('true');
    expect(
      within(nav).getByRole('link', { name: 'Queue' }).getAttribute('aria-current'),
    ).toBe('page');
    const analytics = within(nav).getByRole('button', { name: 'Analytics' });
    expect(analytics.getAttribute('aria-expanded')).toBe('false');
    // An area without pages is a link; a closed area keeps its pages out of the reading order.
    expect(within(nav).getByRole('link', { name: 'Doctor' })).toBeTruthy();
    expect(within(nav).queryByRole('link', { name: 'Savings' })).toBeNull();
  });

  it('reaches a page of another area in two presses, without closing the sheet in between', () => {
    phone('/pool/queue');
    fireEvent.click(button());
    fireEvent.click(screen.getByRole('button', { name: 'Analytics' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Analytics' }).getAttribute('aria-expanded'),
    ).toBe('true');
    expect(
      screen.getByRole('button', { name: 'Pool' }).getAttribute('aria-expanded'),
    ).toBe('false');
    fireEvent.click(screen.getByRole('link', { name: 'Savings' }));
    expect(screen.getByTestId('where').textContent).toBe('/analytics/savings');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes on a link to the page you are on, and when an area link is followed', () => {
    phone('/doctor');
    fireEvent.click(button());
    fireEvent.click(screen.getByRole('link', { name: 'Doctor' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('moves focus into the sheet, closes on Escape and puts focus back on the button', () => {
    phone('/pool/queue');
    button().focus();
    fireEvent.click(button());
    const sheet = screen.getByRole('dialog');
    expect(sheet.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it('keeps Tab inside the sheet', () => {
    phone('/pool/queue');
    fireEvent.click(button());
    const sheet = screen.getByRole('dialog');
    const stops = Array.from(
      sheet.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    );
    const last = stops[stops.length - 1] as HTMLElement;
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(stops[0]);
    fireEvent.keyDown(stops[0] as HTMLElement, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('keeps Commands and the footer in the sheet; Commands closes it first', () => {
    let pressed = 0;
    phone('/', {
      onCommands: () => {
        pressed += 1;
      },
      footer: <a href="/updates">v1</a>,
    });
    fireEvent.click(button());
    expect(screen.getByRole('link', { name: 'v1' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Commands' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    return new Promise<void>((done) =>
      setTimeout(() => {
        expect(pressed).toBe(1);
        done();
      }, 5),
    );
  });

  it('takes its words from the page', () => {
    phone('/pool/queue', {
      words: { open: 'Go: {here}', title: 'Where to', close: 'Done' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Go: Pool' }));
    expect(screen.getByRole('dialog', { name: 'Where to' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });
});
