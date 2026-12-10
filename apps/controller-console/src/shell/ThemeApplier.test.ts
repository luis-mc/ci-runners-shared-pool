// CRSP469: the look is read from the server, saved at once, mirrored, and the old keys move to the server once.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { ApiProvider } from '../api/api';
import { createApiClient } from '@crsp/contract';
import { MockApi, apiError } from '../testing/mock';
import { ThemeApplier } from './ThemeApplier';
import { LOOK_STORAGE, saveLook, showMirroredLook } from './lookPreferences';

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
      layout: 'current',
      theme: 'nord',
      mode: 'light',
      textSize: 120,
      graphs: 'dots',
    });
  });

  it('uses the defaults for a record that has none of the theme: Terminal Dracula', async () => {
    mount(new MockApi().on('GET', '/api/v1/me/preferences', record));
    await waitFor(() =>
      expect(root.getAttribute('data-theme-id')).toBe('terminal-dracula'),
    );
    expect(root.getAttribute('data-layout')).toBe('current');
  });

  it('keeps the mirrored look when the server cannot be reached', async () => {
    window.localStorage.setItem(LOOK_STORAGE, JSON.stringify({ theme: 'gruvbox' }));
    const api = new MockApi().on('GET', '/api/v1/me/preferences', () =>
      apiError(503, 'unavailable', 'down'),
    );
    mount(api);
    await waitFor(() => expect(api.count('GET', '/api/v1/me/preferences')).toBe(1));
    expect(root.getAttribute('data-theme-id')).toBe('gruvbox');
  });

  it('sends the old keys once, then removes them', async () => {
    window.localStorage.setItem('crsp.theme-name', 'nord');
    window.localStorage.setItem('crsp.theme-mode', 'light');
    window.localStorage.setItem('crsp.theme-graphs', 'dotted');
    window.localStorage.setItem('crsp.text-size', '90');
    window.localStorage.setItem('crsp.theme-last', 'nord');
    const api = new MockApi()
      .on('GET', '/api/v1/me/preferences', record)
      .on('PUT', '/api/v1/me/preferences', (c) => ({ ...record, ...(c.body as object) }));
    mount(api);
    await waitFor(() => expect(root.getAttribute('data-theme-id')).toBe('nord'));
    expect(api.calls.find((c) => c.method === 'PUT')?.body).toEqual({
      theme: 'nord',
      mode: 'light',
      graphs: 'dots',
      textSize: 90,
    });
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
  });

  it('keeps the old keys when the server did not take them', async () => {
    window.localStorage.setItem('crsp.theme-name', 'nord');
    const api = new MockApi()
      .on('GET', '/api/v1/me/preferences', record)
      .on('PUT', '/api/v1/me/preferences', () => apiError(400, 'invalid', 'refused'));
    mount(api);
    await waitFor(() => expect(api.count('PUT', '/api/v1/me/preferences')).toBe(1));
    expect(window.localStorage.getItem('crsp.theme-name')).toBe('nord');
  });
});

describe('the first screen of a browser with old keys', () => {
  it('shows what the old keys stand for, not the defaults, while the server answers', () => {
    window.localStorage.removeItem(LOOK_STORAGE);
    window.localStorage.setItem('crsp.theme-name', 'gruvbox');
    window.localStorage.setItem('crsp.text-size', '120');
    showMirroredLook();
    expect(root.getAttribute('data-theme-id')).toBe('gruvbox');
    expect(root.getAttribute('data-text-size')).toBe('120');
  });
});

describe('a reply from before CRSP468', () => {
  it('reads the mode that came as the theme', async () => {
    mount(new MockApi().on('GET', '/api/v1/me/preferences', { theme: 'light' }));
    await waitFor(() => expect(root.getAttribute('data-theme')).toBe('light'));
    expect(root.getAttribute('data-layout')).toBe('radar');
    // D461, D469: a scheme is free of the layout; no saved scheme paints Terminal Dracula under every layout.
    expect(root.getAttribute('data-theme-id')).toBe('terminal-dracula');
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
