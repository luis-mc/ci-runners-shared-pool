// CRSP469: the look is read from the server, saved at once and mirrored (version 2, LOOK265). D461: the old keys and a mirror without `v: 2` are dropped, never sent.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { ApiProvider } from '../api/api';
import { createApiClient } from '@crsp/contract';
import { MockApi, apiError } from '../testing/mock';
import { ThemeApplier } from './ThemeApplier';
import { LOOK_STORAGE, loadLook, saveLook, showMirroredLook } from './lookPreferences';

const root = document.documentElement;
const ATTRS = [
  'data-layout',
  'data-theme-id',
  'data-theme-name',
  'data-pal',
  'data-theme',
  'data-mode',
  'data-text-size',
  'data-graphs',
];
const record = {
  layout: 'current',
  theme: 'default',
  mode: 'dark',
  textSize: 100,
  graphs: 'blocks',
};

function reset(): void {
  window.localStorage.clear();
  for (const a of ATTRS) root.removeAttribute(a);
  showMirroredLook();
}
beforeEach(reset);
afterEach(reset);

const clientOf = (api: MockApi) =>
  createApiClient('http://controller.test', api.fetch as typeof fetch);

function mount(api: MockApi) {
  return render(
    createElement(ApiProvider, {
      client: clientOf(api),
      children: createElement(ThemeApplier),
    }),
  );
}
const mirrored = () =>
  JSON.parse(window.localStorage.getItem(LOOK_STORAGE) ?? '{}') as Record<
    string,
    unknown
  >;

describe('ThemeApplier', () => {
  it('shows the server record and mirrors it', async () => {
    const api = new MockApi().on('GET', '/api/v1/me/preferences', {
      layout: 'current',
      theme: 'nord',
      mode: 'light',
      textSize: 120,
      graphs: 'dots',
    });
    mount(api);
    await waitFor(() => expect(root.getAttribute('data-theme-id')).toBe('nord'));
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(root.getAttribute('data-text-size')).toBe('120');
    expect(root.getAttribute('data-graphs')).toBe('dotted');
    expect(mirrored()).toEqual({
      v: 2,
      layout: 'current',
      theme: 'nord',
      mode: 'light',
      textSize: 120,
      graphs: 'dots',
      crt: 'full',
    });
  });

  it('uses the defaults for a record that has none of the theme: Terminal Micro (C64)', async () => {
    mount(new MockApi().on('GET', '/api/v1/me/preferences', record));
    await waitFor(() => expect(root.getAttribute('data-theme-id')).toBe('micro-c64'));
    expect(root.getAttribute('data-layout')).toBe('current');
  });

  it('keeps the mirrored look when the server cannot be reached', async () => {
    window.localStorage.setItem(LOOK_STORAGE, JSON.stringify({ v: 2, theme: 'gruvbox' }));
    const api = new MockApi().on('GET', '/api/v1/me/preferences', () =>
      apiError(503, 'unavailable', 'down'),
    );
    mount(api);
    await waitFor(() => expect(api.count('GET', '/api/v1/me/preferences')).toBe(1));
    expect(root.getAttribute('data-theme-id')).toBe('gruvbox');
  });

  it('sends the old mode, graphs and text size, drops the old scheme and removes the keys (D461, D473)', async () => {
    window.localStorage.setItem('crsp.theme-name', 'nord');
    window.localStorage.setItem('crsp.theme-mode', 'light');
    window.localStorage.setItem('crsp.theme-graphs', 'dotted');
    window.localStorage.setItem('crsp.text-size', '90');
    window.localStorage.setItem('crsp.theme-last', 'nord');
    const api = new MockApi()
      .on('GET', '/api/v1/me/preferences', record)
      .on('PUT', '/api/v1/me/preferences', {
        ...record,
        mode: 'light',
        graphs: 'dots',
        textSize: 90,
      });
    mount(api);
    await waitFor(() => expect(api.count('GET', '/api/v1/me/preferences')).toBe(1));
    await waitFor(() =>
      expect(window.localStorage.getItem('crsp.theme-name')).toBeNull(),
    );
    for (const k of [
      'crsp.theme-name',
      'crsp.theme-palette',
      'crsp.theme-mode',
      'crsp.theme-graphs',
      'crsp.theme-last',
      'crsp.text-size',
    ])
      expect(window.localStorage.getItem(k)).toBeNull();
    expect(api.count('PUT', '/api/v1/me/preferences')).toBe(1);
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      mode: 'light',
      graphs: 'dots',
      textSize: 90,
    });
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(root.getAttribute('data-text-size')).toBe('90');
  });
});

describe('the first screen of a browser with a look from before version 2', () => {
  it('paints Terminal Micro (C64) with the old text size while the server answers (D473)', () => {
    window.localStorage.removeItem(LOOK_STORAGE);
    window.localStorage.setItem('crsp.theme-name', 'gruvbox');
    window.localStorage.setItem('crsp.text-size', '120');
    showMirroredLook();
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(root.getAttribute('data-layout')).toBe('current');
    expect(root.getAttribute('data-text-size')).toBe('120');
  });

  it('drops a mirror without v: 2 and never sends it', async () => {
    window.localStorage.setItem(
      LOOK_STORAGE,
      JSON.stringify({ layout: 'bulletin', theme: 'nord', mode: 'light' }),
    );
    showMirroredLook();
    expect(root.getAttribute('data-layout')).toBe('current');
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    const api = new MockApi().on('GET', '/api/v1/me/preferences', () =>
      apiError(503, 'unavailable', 'down'),
    );
    mount(api);
    await waitFor(() => expect(api.count('GET', '/api/v1/me/preferences')).toBe(1));
    expect(api.count('PUT', '/api/v1/me/preferences')).toBe(0);
    expect(root.getAttribute('data-layout')).toBe('current');
  });

  it('paints a mirror that holds v: 2', () => {
    window.localStorage.setItem(
      LOOK_STORAGE,
      JSON.stringify({ v: 2, layout: 'bulletin', theme: 'nord' }),
    );
    showMirroredLook();
    expect(root.getAttribute('data-layout')).toBe('bulletin');
    expect(root.getAttribute('data-theme-id')).toBe('nord');
  });
});

describe('a reply from before CRSP468', () => {
  it('reads the mode that came as the theme', async () => {
    mount(new MockApi().on('GET', '/api/v1/me/preferences', { theme: 'light' }));
    await waitFor(() => expect(root.getAttribute('data-theme')).toBe('light'));
    expect(root.getAttribute('data-layout')).toBe('current');
    // D469, LOOK286: no saved scheme paints the layout's own one, Micro (C64) under Terminal (LOOK359).
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
  });
});

describe('saveLook', () => {
  it('shows and mirrors a change at once, and sends only the changed field', async () => {
    const api = new MockApi().on('PUT', '/api/v1/me/preferences', (c) => ({
      ...record,
      ...(c.body as object),
    }));
    const ok = await saveLook(clientOf(api), { textSize: 130 });
    expect(ok).toBe(true);
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({ textSize: 130 });
    expect(root.getAttribute('data-text-size')).toBe('130');
    expect(mirrored().textSize).toBe(130);
  });

  it('keeps the screen value and shows the failure notice when the save fails', async () => {
    const api = new MockApi()
      .on('GET', '/api/v1/me/preferences', record)
      .on('PUT', '/api/v1/me/preferences', () =>
        apiError(400, 'invalid', 'The server said no'),
      );
    mount(api);
    await waitFor(() => expect(api.count('GET', '/api/v1/me/preferences')).toBe(1));
    expect(await saveLook(clientOf(api), { theme: 'solarized', mode: 'light' })).toBe(
      false,
    );
    expect(root.getAttribute('data-theme-id')).toBe('solarized');
    expect(root.getAttribute('data-theme')).toBe('light');
    const notice = (await screen.findAllByText(/Could not save your look/))[0]!;
    expect(notice.textContent).toContain('The server said no');
  });
});

/** A request the test answers when it wants: the reply waits on `release`. */
function held<T>(value: T) {
  let release = () => {};
  const reply = new Promise<T>((done) => {
    release = () => done(value);
  });
  return { reply, release: () => release() };
}

describe('saveLook order and the stale-fetch guard (LOOK286)', () => {
  it('sends each save after the one before it, so the later pick is the one the server keeps', async () => {
    const stored: Record<string, unknown> = { ...record };
    const first = held(undefined);
    const log: string[] = [];
    const api = new MockApi().on('PUT', '/api/v1/me/preferences', async (c) => {
      const theme = (c.body as { theme: string }).theme;
      log.push(`start ${theme}`);
      if (theme === 'nord') await first.reply;
      Object.assign(stored, c.body as object);
      log.push(`end ${theme}`);
      return stored;
    });
    const a = saveLook(clientOf(api), { theme: 'nord' });
    const b = saveLook(clientOf(api), { theme: 'gruvbox' });
    // The screen shows the later pick at once.
    expect(root.getAttribute('data-theme-id')).toBe('gruvbox');
    await waitFor(() => expect(log).toEqual(['start nord']));
    first.release();
    expect(await a).toBe(true);
    expect(await b).toBe(true);
    // The second save left only once the first was answered.
    expect(log).toEqual(['start nord', 'end nord', 'start gruvbox', 'end gruvbox']);
    expect(stored.theme).toBe('gruvbox');
    expect(root.getAttribute('data-theme-id')).toBe('gruvbox');
  });

  it('never shows a server record that was asked for before a newer pick', async () => {
    const reply = held<Record<string, unknown>>({ ...record, theme: 'solarized' });
    const api = new MockApi()
      .on('GET', '/api/v1/me/preferences', () => reply.reply)
      .on('PUT', '/api/v1/me/preferences', (c) => ({ ...record, ...(c.body as object) }));
    const loading = loadLook(clientOf(api), () => true);
    await waitFor(() => expect(api.count('GET', '/api/v1/me/preferences')).toBe(1));
    expect(await saveLook(clientOf(api), { theme: 'nord' })).toBe(true);
    reply.release();
    await loading;
    expect(root.getAttribute('data-theme-id')).toBe('nord');
    expect(mirrored().theme).toBe('nord');
  });

  it('still shows the server record when nothing was picked while it loaded', async () => {
    const api = new MockApi().on('GET', '/api/v1/me/preferences', {
      ...record,
      theme: 'solarized',
    });
    mount(api);
    await waitFor(() => expect(root.getAttribute('data-theme-id')).toBe('solarized'));
  });

  it("picking a layout applies and saves the layout's own scheme; a scheme picked after it stays", async () => {
    const api = new MockApi().on('PUT', '/api/v1/me/preferences', (c) => ({
      ...record,
      ...(c.body as object),
    }));
    expect(await saveLook(clientOf(api), { layout: 'radar' })).toBe(true);
    expect(root.getAttribute('data-layout')).toBe('radar');
    expect(root.getAttribute('data-theme-id')).toBe('radar-default');
    expect(api.calls.at(-1)?.body).toEqual({ layout: 'radar', theme: 'radar-default' });
    expect(await saveLook(clientOf(api), { theme: 'nord' })).toBe(true);
    expect(root.getAttribute('data-layout')).toBe('radar');
    expect(root.getAttribute('data-theme-id')).toBe('nord');
    // Back to Terminal: its own scheme is Micro (C64) (LOOK359).
    expect(await saveLook(clientOf(api), { layout: 'current' })).toBe(true);
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(api.calls.at(-1)?.body).toEqual({
      layout: 'current',
      theme: 'current-default',
    });
  });

  it('applies the CRT of a layout pick and keeps a CRT or scheme picked after it (LOOK359)', async () => {
    const api = new MockApi().on('PUT', '/api/v1/me/preferences', (c) => ({
      ...record,
      ...(c.body as object),
    }));
    // A fresh Terminal is Micro (C64) with CRT Full; Radar opens with CRT Off; Phosphor with CRT Full.
    expect(await saveLook(clientOf(api), { layout: 'radar' })).toBe(true);
    expect(root.getAttribute('data-crt')).toBe('off');
    expect(mirrored().crt).toBe('off');
    expect(await saveLook(clientOf(api), { layout: 'phosphor' })).toBe(true);
    expect(root.getAttribute('data-crt')).toBe('full');
    // A CRT picked after the layout is saved and kept when the scheme changes.
    expect(await saveLook(clientOf(api), { crt: 'subtle' })).toBe(true);
    expect(api.calls.at(-1)?.body).toEqual({ crt: 'subtle' });
    expect(await saveLook(clientOf(api), { theme: 'ibm-amber' })).toBe(true);
    expect(root.getAttribute('data-crt')).toBe('subtle');
    expect(root.getAttribute('data-theme-id')).toBe('ibm-amber');
    // The next layout pick brings its own CRT again.
    expect(await saveLook(clientOf(api), { layout: 'current' })).toBe(true);
    expect(root.getAttribute('data-crt')).toBe('full');
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
  });

  it('gives a record saved before the CRT layer its scheme and its layout default CRT (LOOK359)', async () => {
    mount(
      new MockApi().on('GET', '/api/v1/me/preferences', {
        ...record,
        layout: 'radar',
        theme: 'terminal-amber',
      }),
    );
    await waitFor(() =>
      expect(root.getAttribute('data-theme-id')).toBe('terminal-amber'),
    );
    expect(root.getAttribute('data-crt')).toBe('off');
  });
});
