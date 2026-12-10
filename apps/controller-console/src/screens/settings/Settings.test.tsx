// R5.27, R5.28: settings sub-pages. The owner adds a user, changes a role, removes a user; there is one owner.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { owner, renderApp, signedIn, viewer } from '../../testing/mock';
import { section } from './testSection';
import { showMirroredLook } from '../../shell/lookPreferences';
import { LAYOUT_ORDER } from '@crsp/ui';

afterEach(cleanup);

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
    renderApp(a, '/settings/look');
    const light = await screen.findByRole('radio', { name: 'Light' });
    fireEvent.click(light);
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ mode: 'light' });
    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-theme')).toBe('light'),
    );
  });
});

describe('Colour themes (UX-60)', () => {
  it('has the Colour scheme in three groups (themes, Terminal palettes, layout palettes), 22 cards, Terminal Dracula by default (D459, D461)', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme-name');
    renderApp(signedIn(), '/settings/look');
    const themes = await screen.findByRole('group', { name: 'Colour themes' });
    expect(screen.queryByRole('group', { name: 'Look' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Palette' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Theme' })).toBeNull();
    const values = (g: HTMLElement) =>
      within(g)
        .getAllByRole('radio')
        .map((r) => (r as HTMLInputElement).value);
    expect(values(themes)).toEqual([
      'default',
      'phosphor',
      'tokyo-night',
      'catppuccin',
      'gruvbox',
      'solarized',
      'nord',
    ]);
    const terminal = screen.getByRole('group', { name: 'Terminal palettes' });
    expect(values(terminal)).toEqual([
      'terminal-green',
      'terminal-amber',
      'terminal-ice',
      'terminal-btop',
      'terminal-dracula',
      'terminal-mocha',
    ]);
    const palettes = screen.getByRole('group', { name: 'Layout palettes' });
    expect(values(palettes)).toHaveLength(9);
    // Every card shows a dark and a light swatch (component 95).
    const all = [themes, terminal, palettes];
    expect(
      all.reduce((n, g) => n + g.querySelectorAll('.ds-theme-swatch').length, 0),
    ).toBe(44);
    expect(themes.querySelectorAll('.ds-theme-preview')).toHaveLength(0);
    expect(within(themes).getByRole('img', { name: 'Nord, Light' })).toBeTruthy();
    const amberLight = within(terminal).getByRole('img', {
      name: 'Terminal Amber, Light',
    });
    expect(amberLight.getAttribute('data-pal')).toBe('amber');
    expect(amberLight.getAttribute('data-theme')).toBe('light');
    const amber = within(terminal).getByRole('img', { name: 'Terminal Amber, Dark' });
    expect(amber.getAttribute('data-theme-name')).toBe('terminal');
    expect(amber.getAttribute('data-pal')).toBe('amber');
    // A new user: Terminal with Dracula, and the Theme line says so (D469).
    expect(
      within(terminal).getByRole<HTMLInputElement>('radio', { name: /^Terminal Dracula/ })
        .checked,
    ).toBe(true);
    expect(screen.getByText('Theme: Terminal · Dracula')).toBeTruthy();
  });

  it('applies a Terminal card at once: theme terminal and its palette', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-pal');
    renderApp(signedIn(), '/settings/look');
    fireEvent.click(await screen.findByRole('radio', { name: /^Terminal Amber/ }));
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('terminal');
    expect(document.documentElement.getAttribute('data-pal')).toBe('amber');
    expect(mirror().theme).toBe('terminal-amber');
    fireEvent.click(screen.getByRole('radio', { name: /^Terminal Green/ }));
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
    renderApp(a, '/settings/look');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /^Terminal Ice/ }))
        .checked,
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
    renderApp(a, '/settings/look');
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /^Nord/ })).checked,
    ).toBe(true);
  });

  it('offers the graph style as its own setting in every theme and keeps it in this browser (CRSP398)', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-graphs');
    renderApp(signedIn(), '/settings/look');
    await screen.findByRole('group', { name: 'Colour themes' });
    // A colour theme shows it, and Blocks is the default.
    const graphs = screen.getByRole('group', { name: 'Graphs' });
    expect(
      within(graphs).getByRole<HTMLInputElement>('radio', { name: /^Blocks/ }).checked,
    ).toBe(true);
    expect(screen.queryByText(/Terminal themes/)).toBeNull();
    fireEvent.click(within(graphs).getByRole('radio', { name: /^Dots/ }));
    expect(document.documentElement.getAttribute('data-graphs')).toBe('dotted');
    expect(mirror().graphs).toBe('dots');
    // The choice stays when the theme changes, to a Terminal theme and to another colour theme.
    fireEvent.click(screen.getByRole('radio', { name: /^Terminal Mocha/ }));
    expect(screen.getByRole('group', { name: 'Graphs' })).toBeTruthy();
    expect(document.documentElement.getAttribute('data-graphs')).toBe('dotted');
    fireEvent.click(screen.getByRole('radio', { name: /^Nord/ }));
    expect(document.documentElement.getAttribute('data-graphs')).toBe('dotted');
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Graphs' })).getByRole('radio', {
        name: /^Blocks/,
      }),
    );
    expect(document.documentElement.hasAttribute('data-graphs')).toBe(false);
  });

  it('applies the new Terminal palettes at once: btop, Dracula and Mocha (CRSP397)', async () => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-pal');
    renderApp(signedIn(), '/settings/look');
    for (const [name, pal] of [
      ['btop', 'btop'],
      ['Dracula', 'dracula'],
      ['Mocha', 'mocha'],
    ] as const) {
      fireEvent.click(
        await screen.findByRole('radio', {
          name: new RegExp(`^Terminal ${name}`),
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
    const order = ['Layout', 'Colour themes', 'Graphs', 'Text size', 'Mode'].map((n) =>
      n === 'Text size'
        ? screen.getByRole('radiogroup', { name: n })
        : screen.getByRole('group', { name: n }),
    );
    for (let i = 1; i < order.length; i++)
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    for (const n of ['Graphs', 'Mode'])
      expect(screen.getByRole('group', { name: n }).hasAttribute('data-short')).toBe(
        true,
      );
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
    renderApp(a, '/settings/look');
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
    renderApp(a, '/settings/look');
    const group = await screen.findByRole('radiogroup', { name: 'Text size' });
    const buttons = within(group).getAllByRole('radio');
    expect(buttons.map((b) => b.textContent)).toEqual([
      '70%',
      '80%',
      '90%',
      '100%',
      '110%',
      '120%',
      '130%',
    ]);
    expect(buttons[3]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(group).getByRole('radio', { name: '130%' }));
    expect(document.documentElement.getAttribute('data-text-size')).toBe('130');
    expect(mirror().textSize).toBe(130);
    await waitFor(() =>
      expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ textSize: 130 }),
    );
    fireEvent.click(within(group).getByRole('radio', { name: '100%' }));
    expect(document.documentElement.hasAttribute('data-text-size')).toBe(false);
    expect(mirror().textSize).toBe(100);
    fireEvent.click(within(group).getByRole('radio', { name: '70%' }));
    expect(document.documentElement.getAttribute('data-text-size')).toBe('70');
    expect(screen.queryByLabelText('Text size', { selector: 'select' })).toBeNull();
  });

  it('changing the layout keeps the route and the theme', async () => {
    const a = signedIn().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look');
    fireEvent.click(await screen.findByRole('radio', { name: /^Nord/ }));
    const layout = screen.getByRole('group', { name: 'Layout' });
    fireEvent.click(within(layout).getByRole('button', { name: /^Terminal/ })); // the current layout: no change, no call
    fireEvent.click(within(layout).getByRole('button', { name: /^Prompt/ }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/me/preferences')).toBe(2));
    expect(a.calls.filter((c) => c.method === 'PUT').map((c) => c.body)).toEqual([
      { theme: 'nord' },
      { layout: 'prompt' },
    ]);
    expect(mirror().theme).toBe('nord');
    expect(mirror().layout).toBe('prompt');
    expect(document.documentElement.getAttribute('data-layout')).toBe('prompt');
    // The route stays: Settings, Look is still on screen.
    expect(await screen.findByRole('group', { name: 'Layout' })).toBeTruthy();
  });

  it('picks a theme, applies it at once and saves it for the user', async () => {
    const a = signedIn().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look');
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
    renderApp(a, '/settings/look');
    await screen.findByRole('radio', { name: /^Gruvbox/ });
    expect(document.documentElement.getAttribute('data-theme-name')).toBe('gruvbox');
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

  it('shows Terminal with Dracula when no layout was ever chosen (D461, D469; was Radar)', async () => {
    renderApp(look(), '/settings/look', fresh);
    const layout = await screen.findByRole('group', { name: 'Layout' });
    await waitFor(() => expect(pressed(layout)).toEqual(['current']));
    expect(document.documentElement.getAttribute('data-layout')).toBe('current');
    expect(document.documentElement.getAttribute('data-theme-id')).toBe(
      'terminal-dracula',
    );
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
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ layout: 'radar' });
    expect(mirror().layout).toBe('radar');
    expect(mirror().v).toBe(2);
    expect(document.documentElement.getAttribute('data-layout')).toBe('radar');
  });

  it('picking a layout keeps the colour scheme, and picking a scheme keeps the layout (D469)', async () => {
    const a = look().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look', fresh);
    const layout = await screen.findByRole('group', { name: 'Layout' });
    fireEvent.click(await screen.findByRole('radio', { name: /^Nord/ }));
    fireEvent.click(within(layout).getByRole('button', { name: /^Neon/ }));
    const root = document.documentElement;
    expect(root.getAttribute('data-layout')).toBe('neon');
    expect(root.getAttribute('data-theme-id')).toBe('nord');
    expect(screen.getByText('Theme: Neon · Nord')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /^Radar palette/ }));
    expect(root.getAttribute('data-layout')).toBe('neon');
    expect(root.getAttribute('data-theme-id')).toBe('radar-default');
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(mirror()).toMatchObject({ v: 2, layout: 'neon', theme: 'radar-default' });
  });
});
