// R5.27, R5.28: settings sub-pages. The owner adds a user, changes a role, removes a user; there is one owner.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { owner, renderApp, signedIn, viewer } from '../../testing/mock';
import { section } from './testSection';
import { showMirroredLook } from '../../shell/lookPreferences';
import { LAYOUT_ORDER } from '@crsp/ui';

afterEach(cleanup);

// Compare 112 (LOOK396): Settings, Look is three tabs; a test opens the one it needs.
const openTab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

const alice = {
  id: 3,
  login: 'alice',
  role: 'admin' as const,
  added_by: 'octo',
  added_at: '2026-11-03T09:00:00Z',
};

describe('Users and roles (R5.28)', () => {
  const api = () => signedIn().on('GET', '/api/v1/users', { items: [owner, alice] });

  it('lists users with role, added by and added at; the owner has no Remove', async () => {
    renderApp(api(), '/settings/users');
    const table = await screen.findByRole('table', { name: 'Users' });
    expect(within(table).getByText('alice')).toBeTruthy();
    expect(within(table).getByText('2026-11-03 09:00')).toBeTruthy();
    expect(within(table).getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
    expect(within(table).getByText('The owner')).toBeTruthy();
  });

  it('adds a GitHub login with a role', async () => {
    const a = api().on('POST', '/api/v1/users', {
      id: 4,
      login: 'bob',
      role: 'viewer',
      added_at: 'x',
    });
    renderApp(a, '/settings/users');
    await screen.findByRole('table', { name: 'Users' });
    fireEvent.change(screen.getByRole('textbox', { name: 'GitHub login' }), {
      target: { value: 'bob' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/users')).toBe(1));
    expect(a.calls.find((c) => c.method === 'POST')?.body).toEqual({
      login: 'bob',
      role: 'viewer',
    });
  });

  it('shows the mistake when no login is written', async () => {
    renderApp(api(), '/settings/users');
    await screen.findByRole('table', { name: 'Users' });
    fireEvent.click(screen.getByRole('radio', { name: /Admin/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Write the GitHub login to add.')).toBeTruthy();
  });

  it('changes a role', async () => {
    const a = api().on('PATCH', '/api/v1/users/:id', { ...alice, role: 'viewer' });
    renderApp(a, '/settings/users');
    await screen.findByRole('table', { name: 'Users' });
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit alice' });
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Viewer' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/users/3')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PATCH')?.body).toEqual({ role: 'viewer' });
  });

  it('removes a user only after a question that names the login (UX-62)', async () => {
    const a = api().on('DELETE', '/api/v1/users/:id', undefined);
    renderApp(a, '/settings/users');
    await screen.findByRole('table', { name: 'Users' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove alice?' });
    expect(within(dialog).getByText('User alice can no longer sign in.')).toBeTruthy();
    expect(a.count('DELETE', '/api/v1/users/3')).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(a.count('DELETE', '/api/v1/users/3')).toBe(1));
  });

  it('tells a non-owner that only the owner can change users', async () => {
    renderApp(signedIn(viewer), '/settings/users');
    expect(
      await screen.findByText(/Only the owner can see and change users/),
    ).toBeTruthy();
  });
});

// The look on screen is one shared store (CRSP469): every test starts from a browser with nothing mirrored.
const mirror = () =>
  JSON.parse(window.localStorage.getItem('crsp.look') ?? '{}') as Record<string, unknown>;
beforeEach(() => {
  window.localStorage.clear();
  showMirroredLook();
});

describe('Appearance (UX-60)', () => {
  it('saves the mode at once and applies it', async () => {
    const a = signedIn().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look?tab=display');
    const light = await screen.findByRole('button', { name: 'Light' });
    fireEvent.click(light);
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ mode: 'light' });
    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light'),
    );
  });
});

describe('Colour themes (UX-60)', () => {
  it('has the Colour scheme as one list of 24 cards, no Default entry, no "Terminal" before a palette, Micro (C64) by default (LOOK287, LOOK359)', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme-name');
    renderApp(signedIn(), '/settings/look?tab=scheme');
    const list = await screen.findByRole('group', { name: 'Colour scheme' });
    for (const gone of [
      'Look',
      'Palette',
      'Theme',
      'Colour themes',
      'Terminal palettes',
      'Layout palettes',
    ])
      expect(screen.queryByRole('group', { name: gone })).toBeNull();
    const values = within(list)
      .getAllByRole('radio')
      .map((r) => (r as HTMLInputElement).value);
    expect(values).toEqual([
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
    expect(within(list).queryByRole('radio', { name: /^Default colours/ })).toBeNull();
    expect(within(list).queryByRole('radio', { name: /^Terminal / })).toBeNull();
    // Every card shows a dark and a light swatch (component 95).
    expect(list.querySelectorAll('.ds-theme-swatch')).toHaveLength(48);
    expect(list.querySelectorAll('.ds-theme-preview')).toHaveLength(0);
    expect(within(list).getByRole('img', { name: 'Nord, Light' })).toBeTruthy();
    const amberLight = within(list).getByRole('img', { name: 'Amber, Light' });
    expect(amberLight.getAttribute('data-pal')).toBe('amber');
    expect(amberLight.getAttribute('data-theme')).toBe('light');
    const amber = within(list).getByRole('img', { name: 'Amber, Dark' });
    expect(amber.getAttribute('data-theme-name')).toBe('terminal');
    expect(amber.getAttribute('data-pal')).toBe('amber');
    // A new user: Terminal with Micro (C64), and the Theme line says so (LOOK359).
    expect(
      within(list).getByRole<HTMLInputElement>('radio', { name: /^Micro \(C64\)/ })
        .checked,
    ).toBe(true);
    expect(screen.getByText('Theme: Terminal · Micro (C64)')).toBeTruthy();
  });

  it('applies a Terminal card at once: theme terminal and its palette', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-pal');
    renderApp(signedIn(), '/settings/look?tab=scheme');
    fireEvent.click(await screen.findByRole('radio', { name: /^Amber/ }));
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('terminal');
    expect(document.documentElement.getAttribute('data-pal')).toBe('amber');
    expect(mirror().theme).toBe('terminal-amber');
    fireEvent.click(screen.getByRole('radio', { name: /^Green/ }));
    expect(document.documentElement.hasAttribute('data-pal')).toBe(false);
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('terminal');
    fireEvent.click(screen.getByRole('radio', { name: /^Gruvbox/ }));
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('gruvbox');
  });

  it('shows the saved Terminal palette of the record as its Terminal card', async () => {
    const a = signedIn().on('GET', '/api/v1/me/preferences', {
      layout: 'current',
      theme: 'terminal-ice',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    });
    renderApp(a, '/settings/look?tab=scheme');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /^Ice/ })).checked,
    ).toBe(true);
    expect(document.documentElement.getAttribute('data-pal')).toBe('ice');
  });

  it('keeps a saved colour theme as it was', async () => {
    const a = signedIn().on('GET', '/api/v1/me/preferences', {
      layout: 'current',
      theme: 'nord',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    });
    renderApp(a, '/settings/look?tab=scheme');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /^Nord/ })).checked,
    ).toBe(true);
  });

  it('offers the graph style as its own setting in every theme and keeps it in this browser (CRSP398)', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-graphs');
    renderApp(signedIn(), '/settings/look?tab=display');
    await screen.findByRole('group', { name: 'Graphs' });
    // A colour theme shows it, and Blocks is the default.
    const graphs = screen.getByRole('group', { name: 'Graphs' });
    expect(
      within(graphs)
        .getByRole('button', { name: /^Blocks/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.queryByText(/Terminal themes/)).toBeNull();
    fireEvent.click(within(graphs).getByRole('button', { name: /^Dots/ }));
    expect(document.documentElement.getAttribute('data-graphs')).toBe('dotted');
    expect(mirror().graphs).toBe('dots');
    // The choice stays when the theme changes, to a Terminal theme and to another colour theme.
    openTab('Colour scheme');
    fireEvent.click(screen.getByRole('radio', { name: /^Mocha/ }));
    openTab('Display');
    expect(screen.getByRole('group', { name: 'Graphs' })).toBeTruthy();
    expect(document.documentElement.getAttribute('data-graphs')).toBe('dotted');
    openTab('Colour scheme');
    fireEvent.click(screen.getByRole('radio', { name: /^Nord/ }));
    expect(document.documentElement.getAttribute('data-graphs')).toBe('dotted');
    openTab('Display');
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Graphs' })).getByRole('button', {
        name: /^Blocks/,
      }),
    );
    expect(document.documentElement.hasAttribute('data-graphs')).toBe(false);
  });

  it('applies the new Terminal palettes at once: btop, Dracula and Mocha (CRSP397)', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-pal');
    renderApp(signedIn(), '/settings/look?tab=scheme');
    for (const [name, pal] of [
      ['btop', 'btop'],
      ['Dracula', 'dracula'],
      ['Mocha', 'mocha'],
    ] as const) {
      fireEvent.click(
        await screen.findByRole('radio', {
          name: new RegExp(`^${name}`),
        }),
      );
      expect(document.documentElement.getAttribute('data-theme-name')).toBe('terminal');
      expect(document.documentElement.getAttribute('data-pal')).toBe(pal);
      expect(mirror().theme).toBe(`terminal-${pal}`);
    }
  });

  it('shows Layout, Colour scheme, Graphs, Text size and Mode in that order, Graphs and Mode one row each (UX-100)', async () => {
    renderApp(signedIn(), '/settings/look');
    await screen.findByRole('group', { name: 'Layout' });
    // The tabs come in that order and each holds its own sections: Layout, Colour scheme, then Display with Graphs, Text size, Mode.
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Layout',
      'Colour scheme',
      'Display',
    ]);
    openTab('Colour scheme');
    await screen.findByRole('group', { name: 'Colour scheme' });
    openTab('Display');
    const order = ['Graphs', 'Text size', 'Mode'].map((n) =>
      screen.getByRole('group', { name: n }),
    );
    for (let i = 1; i < order.length; i++)
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    // Graphs and Mode are one Segmented row each: a group of buttons, one of them pressed.
    for (const n of ['Graphs', 'Mode']) {
      const buttons = within(screen.getByRole('group', { name: n })).getAllByRole(
        'button',
      );
      expect(buttons.length).toBeGreaterThan(1);
      expect(
        buttons.filter((b) => b.getAttribute('aria-pressed') === 'true'),
      ).toHaveLength(1);
    }
  });

  it('offers only the registered layouts, Terminal marked current', async () => {
    renderApp(signedIn(), '/settings/look');
    const layout = await screen.findByRole('group', { name: 'Layout' });
    const cards = within(layout).getAllByRole('button');
    // LOOK260: the picker lists the layouts in the prototype's order, Terminal first.
    expect(cards.map((c) => c.getAttribute('data-slug'))).toEqual([...LAYOUT_ORDER]);
    expect(cards[0]!.getAttribute('aria-pressed')).toBe('true');
    expect(within(layout).getByText('✓ Current')).toBeTruthy();
  });

  it('keeps the screen value when a save fails, and the route stays', async () => {
    const a = signedIn().on('PUT', '/api/v1/me/preferences', () => {
      throw new Error('no');
    });
    renderApp(a, '/settings/look?tab=scheme');
    fireEvent.click(await screen.findByRole('radio', { name: /^Nord/ }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(1));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Nord/ }).checked).toBe(
      true,
    );
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('nord');
  });

  it('offers the text size as seven equal buttons, applies it at once and saves it (CRSP399, CRSP469, component 105)', async () => {
    document.documentElement.removeAttribute('data-text-size');
    const a = signedIn().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look?tab=display');
    const group = await screen.findByRole('group', { name: 'Text size' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual([
      '70%',
      '80%',
      '90%',
      '100%',
      '110%',
      '120%',
      '130%',
    ]);
    expect(buttons[3]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(group).getByRole('button', { name: '130%' }));
    expect(document.documentElement.getAttribute('data-text-size')).toBe('130');
    expect(mirror().textSize).toBe(130);
    await waitFor(() =>
      expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ textSize: 130 }),
    );
    fireEvent.click(within(group).getByRole('button', { name: '100%' }));
    expect(document.documentElement.hasAttribute('data-text-size')).toBe(false);
    expect(mirror().textSize).toBe(100);
    fireEvent.click(within(group).getByRole('button', { name: '70%' }));
    expect(document.documentElement.getAttribute('data-text-size')).toBe('70');
    expect(screen.queryByLabelText('Text size', { selector: 'select' })).toBeNull();
  });

  it("changing the layout keeps the route and applies the layout's own scheme (LOOK286)", async () => {
    const a = signedIn().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look?tab=scheme');
    fireEvent.click(await screen.findByRole('radio', { name: /^Nord/ }));
    openTab('Layout');
    const layout = screen.getByRole('group', { name: 'Layout' });
    fireEvent.click(within(layout).getByRole('button', { name: /^Terminal/ })); // the current layout: no change, no call
    fireEvent.click(within(layout).getByRole('button', { name: /^Prompt/ }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(2));
    expect(a.calls.filter((c) => c.method === 'PUT').map((c) => c.body)).toEqual([
      { theme: 'nord' },
      { layout: 'prompt', theme: 'prompt-default' },
    ]);
    expect(mirror().theme).toBe('prompt-default');
    expect(mirror().layout).toBe('prompt');
    expect(document.documentElement.getAttribute('data-layout')).toBe('prompt');
    // The route stays: Settings, Look is still on screen.
    expect(await screen.findByRole('group', { name: 'Layout' })).toBeTruthy();
  });

  it('picks a theme, applies it at once and saves it for the user', async () => {
    const a = signedIn().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look?tab=scheme');
    fireEvent.click(await screen.findByRole('radio', { name: /^Nord/ }));
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('nord');
    expect(mirror().theme).toBe('nord');
    await waitFor(() =>
      expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ theme: 'nord' }),
    );
    expect(window.localStorage.getItem('crsp.theme-name')).toBeNull();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Nord/ }).checked).toBe(
      true,
    );
  });

  it('applies the saved theme on load, and the mode choice stays separate', async () => {
    document.documentElement.removeAttribute('data-theme-name');
    const a = signedIn().on('GET', '/api/v1/me/preferences', {
      layout: 'current',
      theme: 'gruvbox',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    });
    renderApp(a, '/settings/look?tab=scheme');
    await screen.findByRole('radio', { name: /^Gruvbox/ });
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('gruvbox');
    openTab('Display');
    expect(screen.getByRole('group', { name: 'Mode' })).toBeTruthy();
  });
});

describe('Retention and backups', () => {
  it('saves retention (Keep job history, from 7 days: SETTING_DEFS history)', async () => {
    let kept = 90;
    const a = signedIn()
      .on('GET', '/api/v1/settings', () => ({ retention_job_history_days: kept }))
      .on('PATCH', '/api/v1/settings', (c) => {
        kept = (c.body as { retention_job_history_days: number })
          .retention_job_history_days;
        return c.body;
      });
    renderApp(a, '/settings/history');
    await screen.findByRole('heading', { name: 'Keep job history', level: 1 });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(
      true,
    );
    fireEvent.click(
      section('retention').getByRole('button', { name: /^Keep job history/ }),
    );
    const keypad = await screen.findByRole('dialog');
    fireEvent.click(within(keypad).getByRole('button', { name: '8' }));
    fireEvent.click(within(keypad).getByRole('button', { name: 'Done' }));
    expect(await screen.findByText('Unsaved change')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PATCH', '/api/v1/settings')).toBe(1));
    expect(
      (
        a.calls.find((c) => c.method === 'PATCH')?.body as {
          retention_job_history_days: number;
        }
      ).retention_job_history_days,
    ).not.toBe(90);
    // After a save the page says Saved and what the list now says (settings6.tsx SettingScreen).
    expect(await screen.findByText(/^Saved\. The list now says/)).toBeTruthy();
  });

  it('lists backups and makes one on demand', async () => {
    const a = signedIn()
      .on('GET', '/api/v1/settings', {})
      .on('GET', '/api/v1/backups', {
        items: [
          {
            id: 'b1',
            file: 'crsp-2026-11-14.db',
            created_at: '2026-11-14T03:00:00Z',
            size_bytes: 4200000,
            state: 'good',
          },
        ],
      })
      .on('POST', '/api/v1/backups', {
        id: 'b2',
        file: 'x',
        created_at: 'x',
        state: 'writing',
      });
    renderApp(a, '/settings/backups');
    const table = await screen.findByRole('table', { name: 'Backups' });
    expect(within(table).getByText('4.2 MB')).toBeTruthy();
    expect(within(table).getByText('ok')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back up now' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/backups')).toBe(1));
  });

  it('says what to do when there is no backup', async () => {
    const a = signedIn()
      .on('GET', '/api/v1/settings', {})
      .on('GET', '/api/v1/backups', { items: [] });
    renderApp(a, '/settings/backups');
    expect(
      await screen.findByText('No backups yet. Back up now to make the first one.'),
    ).toBeTruthy();
  });
});

describe('Default layout (CRSP558)', () => {
  const look = (layout?: string) =>
    signedIn().on(
      'GET',
      '/api/v1/me/preferences',
      layout === undefined ? {} : { layout },
    );
  const fresh = { freshInstall: true };
  const pressed = (g: HTMLElement) =>
    within(g)
      .getAllByRole('button')
      .filter((c) => c.getAttribute('aria-pressed') === 'true')
      .map((c) => c.getAttribute('data-slug'));

  it('shows Terminal with Micro (C64) when no layout was ever chosen (D461, LOOK359; was Radar)', async () => {
    renderApp(look(), '/settings/look', fresh);
    const layout = await screen.findByRole('group', { name: 'Layout' });
    await waitFor(() => expect(pressed(layout)).toEqual(['current']));
    expect(document.documentElement.getAttribute('data-layout')).toBe('current');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe('micro-c64');
  });

  it('keeps a chosen layout, Terminal included', async () => {
    renderApp(look('current'), '/settings/look', fresh);
    // The first paint is Terminal; the saved record then wins and the picker is drawn again.
    await waitFor(() =>
      expect(pressed(screen.getByRole('group', { name: 'Layout' }))).toEqual(['current']),
    );
    expect(document.documentElement.getAttribute('data-layout')).toBe('current');
  });

  it('the layout switch changes it and saves the choice', async () => {
    const a = look().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look', fresh);
    const layout = await screen.findByRole('group', { name: 'Layout' });
    await waitFor(() => expect(pressed(layout)).toEqual(['current']));
    fireEvent.click(within(layout).getByRole('button', { name: /^Radar/ }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      layout: 'radar',
      theme: 'radar-default',
    });
    expect(mirror().layout).toBe('radar');
    expect(mirror().v).toBe(2);
    expect(document.documentElement.getAttribute('data-layout')).toBe('radar');
  });

  it("picking a layout applies the layout's own scheme, and a scheme picked after it stays with the layout (LOOK286)", async () => {
    const a = look().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look?tab=scheme', fresh);
    fireEvent.click(await screen.findByRole('radio', { name: /^Nord/ }));
    openTab('Layout');
    const layout = screen.getByRole('group', { name: 'Layout' });
    fireEvent.click(within(layout).getByRole('button', { name: /^Neon/ }));
    openTab('Colour scheme');
    const root = document.documentElement;
    expect(root.getAttribute('data-layout')).toBe('neon');
    expect(root.getAttribute('data-theme-id')).toBe('neon-default');
    expect(screen.getByText('Theme: Neon · Neon palette')).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /^Neon palette/ }).checked,
    ).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /^Radar palette/ }));
    expect(root.getAttribute('data-layout')).toBe('neon');
    expect(root.getAttribute('data-theme-id')).toBe('radar-default');
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(mirror()).toMatchObject({ v: 2, layout: 'neon', theme: 'radar-default' });
    // Each save went out in the order of the picks, so the last one is what the server keeps.
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(3));
    expect(a.calls.filter((c) => c.method === 'PUT').map((c) => c.body)).toEqual([
      { theme: 'nord' },
      { layout: 'neon', theme: 'neon-default' },
      { theme: 'radar-default' },
    ]);
  });
});
