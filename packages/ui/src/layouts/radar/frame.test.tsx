// CRSP508: the Radar frame is the prototype's frame (concept 14): brand mark and product, the real main menu with the
// sub-menu of the current area, the prompt line with its command field, the page, and the foot line.
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeyHints } from '../../components/KeyHints';
import { Header, type FrameCommand, type NavItem } from '../../components/Shell';
import { RadarFrame, placeOf, placeWords } from './Frame';

afterEach(cleanup);

const AREAS: NavItem[] = [
  { to: '/', label: 'Overview', end: true },
  {
    to: '/setup',
    label: 'Setup',
    pages: [
      { to: '/setup/summary', label: 'Summary' },
      { to: '/setup/machines', label: 'Machines' },
    ],
  },
  {
    to: '/pool',
    label: 'Pool',
    pages: [
      { to: '/pool', label: 'Overview', end: true },
      { to: '/pool/jobs', label: 'Jobs' },
    ],
  },
];
const COMMANDS: FrameCommand[] = [
  { id: 'area:/setup', label: 'Setup', hint: 'area', to: '/setup' },
  { id: 'machine:1', label: 'build-1', hint: 'machine', to: '/setup/machines/1' },
];

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function frame(
  at: string,
  extra: Partial<Parameters<typeof RadarFrame>[0]> = {},
  onPalette = () => undefined,
) {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <RadarFrame
        header={
          <Header
            product="CI Runners Shared Pool"
            status="1 of 1 machine online"
            live="live updates"
            needs="Needs you 2"
            paletteHint="Ctrl+K"
            onPalette={onPalette}
            menu={<button type="button">octo</button>}
          />
        }
        menu={<nav data-s="menu" />}
        hints={<KeyHints items={[{ keys: '/', does: 'search' }]} />}
        areas={AREAS}
        asOf={
          <>
            Data as of <b>14:05</b>
          </>
        }
        commands={() => Promise.resolve(COMMANDS)}
        {...extra}
      >
        <p>page</p>
        <Where />
      </RadarFrame>
    </MemoryRouter>,
  );
}

describe('Radar frame: the top block', () => {
  it('draws the scope mark and CRSP, the pool status and the account; the long name is not visible text (CRSP792, owner rule A)', () => {
    frame('/setup/machines');
    expect(document.querySelector('.radar-logo')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(document.querySelector('.radar-logo__word')?.textContent).toBe('CRSP');
    expect(screen.getByRole('img', { name: 'CI Runners Shared Pool' })).toBeTruthy();
    expect(screen.queryByText('CI Runners Shared Pool')).toBeNull();
    const state = document.querySelector('.ds-header__state')?.textContent;
    expect(state).toContain('1 of 1 machine online');
    expect(state).toContain('Needs you 2');
    expect(screen.getByRole('button', { name: 'octo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Commands/ })).toBeTruthy();
  });
  it('is the shared header, not nested in another header, with the version side of the account before Commands (CRSP792, owner rule B)', () => {
    frame('/setup/machines');
    expect(document.querySelectorAll('header')).toHaveLength(1);
    expect(document.querySelector('.radar-top > header.ds-header')).not.toBeNull();
    expect(screen.getAllByRole('button', { name: 'octo' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Commands/ })).toHaveLength(1);
    const user = screen.getByRole('button', { name: 'octo' });
    const cmd = screen.getByRole('button', { name: /Commands/ });
    expect(
      user.compareDocumentPosition(cmd) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
  it('shows the real main menu and the sub-menu of the open area, each marking its open item', () => {
    frame('/setup/machines');
    const areas = screen.getByRole('navigation', { name: 'Areas' });
    expect(areas.querySelector('[aria-current="page"]')?.textContent).toBe('Setup');
    const sub = screen.getByRole('navigation', { name: 'Setup sections' });
    expect(sub.querySelector('[aria-current="page"]')?.textContent).toBe('Machines');
    expect(sub.querySelectorAll('a')).toHaveLength(2);
  });
  it('has no sub-menu on an area without sub-pages', () => {
    frame('/');
    expect(screen.queryByRole('navigation', { name: /sections/ })).toBeNull();
  });
  it('opens the first page of the area by its own address only (end), not every page under it', () => {
    frame('/pool/jobs');
    const sub = screen.getByRole('navigation', { name: 'Pool sections' });
    expect(sub.querySelector('[aria-current="page"]')?.textContent).toBe('Jobs');
  });
  it('draws the prompt: crsp, the words of the place and the real address', () => {
    frame('/setup/machines');
    const prompt = document.querySelector('.radar-prompt__place');
    expect(prompt?.textContent).toBe('❯ crsp Setup > Machines /setup/machines');
  });
  it('says a page named as its area once, and resolves "/" to the first page of the home area (CRSP704)', () => {
    expect(placeWords('Now', 'Now')).toBe('Now');
    expect(placeWords('Setup', 'Machines')).toBe('Setup > Machines');
    expect(placeWords('Now', undefined)).toBe('Now');
    const home: NavItem[] = [
      {
        to: '/',
        label: 'Now',
        end: true,
        pages: [
          { to: '/pool/now', label: 'Now' },
          { to: '/pool/history', label: 'History' },
        ],
      },
    ];
    expect(placeOf(home, '/').page?.to).toBe('/pool/now');
    expect(placeOf(AREAS, '/pool/nowhere').page).toBeUndefined();
    frame('/');
    expect(document.querySelector('.radar-prompt__place')?.textContent).toBe(
      '❯ crsp Overview /',
    );
    cleanup();
    frame('/pool/now', {
      areas: [{ to: '/pool', label: 'Now', pages: [{ to: '/pool/now', label: 'Now' }] }],
    });
    expect(document.querySelector('.radar-prompt__place')?.textContent).toBe(
      '❯ crsp Now /pool/now',
    );
  });
  it('leaves the prompt line out without a command field: the menu and its section row name the place (LOOK222)', () => {
    frame('/setup/machines', { commands: undefined });
    expect(document.querySelector('.radar-prompt')).toBeNull();
    const sub = screen.getByRole('navigation', { name: 'Setup sections' });
    expect(sub.querySelector('[aria-current="page"]')?.textContent).toBe('Machines');
  });
  it('draws the wide menu on a wide window and the phone tab bar on a phone', () => {
    frame('/setup/machines');
    expect(document.querySelector('.radar-menu__panel')).not.toBeNull();
    expect(document.querySelector('[data-tabbar]')).toBeNull();
    cleanup();
    const was = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    window.matchMedia = ((q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    try {
      frame('/setup/machines');
      expect(document.querySelector('.radar-menu__panel')).toBeNull();
      // LOOK224 (D367): the areas are the bottom tab bar, the open one marked.
      const bar = screen.getByRole('navigation', { name: 'Areas' });
      expect(
        within(bar).getByRole('link', { name: 'Setup' }).getAttribute('aria-current'),
      ).toBe('page');
      // CRSP792: Commands and the account stay once on the page, in the header; the tab bar has no More sheet that
      // repeats them.
      expect(within(bar).queryByRole('button', { name: 'More' })).toBeNull();
      expect(screen.getAllByRole('button', { name: /Commands/ })).toHaveLength(1);
      expect(screen.getAllByRole('button', { name: 'octo' })).toHaveLength(1);
    } finally {
      if (was) Object.defineProperty(window, 'matchMedia', was);
      else Reflect.deleteProperty(window, 'matchMedia');
    }
  });
});

describe('Radar frame: the command line', () => {
  const field = () => screen.getByRole('combobox', { name: /Search areas/ });
  it('Ctrl+K and / reach the field, Escape leaves it', () => {
    frame('/');
    fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
    expect(document.activeElement).toBe(field());
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(document.activeElement).not.toBe(field());
    fireEvent.keyDown(document.body, { key: '/' });
    expect(document.activeElement).toBe(field());
  });
  it('keeps the shell palette shortcut from firing when the field takes Ctrl+K', () => {
    const shell = vi.fn();
    document.addEventListener('keydown', shell);
    frame('/');
    fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });
    document.removeEventListener('keydown', shell);
    expect(shell).not.toHaveBeenCalled();
  });
  it('does not take / while typing in another field', () => {
    render(
      <MemoryRouter>
        <input aria-label="other" />
      </MemoryRouter>,
    );
    frame('/');
    const other = screen.getByLabelText('other');
    other.focus();
    fireEvent.keyDown(other, { key: '/' });
    expect(document.activeElement).toBe(other);
  });
  it('lists areas, machines and commands, filters by what is typed and goes to the pick', async () => {
    frame('/');
    fireEvent.focus(field());
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    fireEvent.change(field(), { target: { value: 'build' } });
    const hits = screen.getAllByRole('option');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.textContent).toContain('build-1');
    expect(hits[0]?.textContent).toContain('machine');
    fireEvent.keyDown(field(), { key: 'Enter' });
    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/setup/machines/1'),
    );
  });
  it('moves the choice with the arrow keys', async () => {
    frame('/');
    fireEvent.focus(field());
    await screen.findAllByRole('option');
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    await waitFor(() =>
      expect(screen.getByTestId('where').textContent).toBe('/setup/machines/1'),
    );
  });
  it('says so when nothing matches', async () => {
    frame('/');
    fireEvent.focus(field());
    await screen.findAllByRole('option');
    fireEvent.change(field(), { target: { value: 'zzz' } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });
  it('the Commands button goes to the field when there is one, else opens the palette', () => {
    frame('/');
    fireEvent.click(screen.getByRole('button', { name: /Commands/ }));
    expect(document.activeElement).toBe(field());
    cleanup();
    const onPalette = vi.fn();
    frame('/', { commands: undefined }, onPalette);
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Commands/ }));
    expect(onPalette).toHaveBeenCalledTimes(1);
  });
});

describe('Radar frame: the foot and the plain window', () => {
  it('puts the key hints and the time the data is from in one foot line, in the flow', () => {
    frame('/');
    const foot = document.querySelector('.radar-foot');
    expect(foot?.querySelector('.ds-keyhints')?.textContent).toContain('search');
    expect(foot?.querySelector('.radar-foot__asof')?.textContent).toBe(
      'Data as of 14:05',
    );
  });
  it('is the plain shared window when it gets no areas', () => {
    frame('/', { areas: undefined });
    expect(document.querySelector('[data-s="menu"]')).toBeTruthy();
    expect(document.querySelector('.radar-top')).toBeNull();
  });
});

describe('placeOf', () => {
  it('picks the longest page address, so /pool/jobs is Jobs and not Overview', () => {
    expect(placeOf(AREAS, '/pool/jobs').page?.label).toBe('Jobs');
    expect(placeOf(AREAS, '/pool').page?.label).toBe('Overview');
    expect(placeOf(AREAS, '/setup/machines/7').page?.label).toBe('Machines');
    expect(placeOf(AREAS, '/nowhere').area).toBeUndefined();
  });
});

describe('frame.css', () => {
  const css = readFileSync(join(import.meta.dirname, 'frame.css'), 'utf8');
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(40);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-radar/);
  });
  it('holds no raw colour, sizes its text from the type scale and has its reduced motion block', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|rgba|hsl)\(/);
    expect(css).not.toMatch(/font-size:\s*\d+px/);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
