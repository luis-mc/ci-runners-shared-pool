// IMG9, caches R5.55, web-console R5.197: the images one machine holds, each with its state, and the two actions.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn, viewer } from '../../testing/mock';
import type { Schemas } from '../../api/api';

afterEach(cleanup);

const built = (over: Partial<Schemas['ImageBuilt']>): Schemas['ImageBuilt'] => ({
  key: 'k-one',
  short_id: 'one-one-',
  layers: [],
  size_bytes: 3_000_000_000,
  state: 'cached',
  built_at: '2026-12-03T10:00:00Z',
  ...over,
});

const image = (
  items: Schemas['ImageBuilt'][],
  over: Partial<Schemas['Image']> = {},
): Schemas['Image'] => ({
  id: 'img_m1_linux',
  machine_id: 'm1',
  os: 'linux',
  base: 'ubuntu-24.04',
  base_tools: [{ name: 'Ubuntu', version: '24.04' }],
  extra_packages: [],
  layers: [
    {
      id: 'browsers',
      name: 'Browsers',
      enabled: true,
      size_bytes: 1,
      adds: [{ name: 'chromium' }],
      purpose: 'your tests drive a browser',
      needed_by: { count: 0, repositories: [], failing: 0 },
    },
  ],
  size_bytes: 3_000_000_000,
  newest: true,
  state: 'ready',
  can_act: true,
  built_images: items,
  ...over,
});

const api = (img: Schemas['Image']) =>
  signedIn()
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/images', { items: [img] });

describe('Images on a machine (IMG9)', () => {
  it('lists a Windows host with Linux containers: key, layers, version, size and each state', async () => {
    const now = Date.now();
    const img = image([
      built({
        key: 'k-use',
        short_id: 'inuse-aa',
        state: 'in_use',
        layers: ['browsers'],
        version: '1.4.2',
      }),
      built({
        key: 'k-new',
        short_id: 'ready-bb',
        state: 'ready',
        switches_when_idle: true,
        version: '1.4.2',
      }),
      built({ key: 'k-old', short_id: 'cache-cc', state: 'cached', version: '1.4.1' }),
      built({ key: 'k-stl', short_id: 'stale-dd', state: 'stale' }),
      built({
        key: 'k-bld',
        short_id: 'build-ee',
        state: 'building',
        building_since: new Date(now - 125_000).toISOString(),
      }),
      built({
        key: 'k-bad',
        short_id: 'fails-ff',
        state: 'failed',
        error: 'no space left on device',
      }),
    ]);
    renderApp(api(img), '/setup/images');
    const table = await screen.findByRole('table', { name: 'Images on build-1' });
    for (const id of [
      'inuse-aa',
      'ready-bb',
      'cache-cc',
      'stale-dd',
      'build-ee',
      'fails-ff',
    ])
      expect(within(table).getByText(id)).toBeTruthy();
    expect(within(table).getByText('In use')).toBeTruthy();
    expect(within(table).getByText('Ready · switches when idle')).toBeTruthy();
    expect(within(table).getByText('Cached')).toBeTruthy();
    expect(within(table).getByText('Stale')).toBeTruthy();
    expect(within(table).getByText(/^Building · 2 min/)).toBeTruthy();
    expect(within(table).getByText('Failed')).toBeTruthy();
    expect(within(table).getByText('Browsers')).toBeTruthy();
    expect(within(table).getAllByText('1.4.2').length).toBe(2);
    expect(within(table).getAllByText('unknown').length).toBeGreaterThan(0);
  });

  it('Rebuild now and Delete unused call the API and say they work while they do', async () => {
    const img = image([
      built({ key: 'k-use', short_id: 'inuse-aa', state: 'in_use' }),
      built({ key: 'k-old', short_id: 'cache-cc', state: 'cached' }),
    ]);
    const mock = api(img).on('POST', '/api/v1/images/:id/actions', {
      machine_id: 'm1',
      action: 'rebuild',
    });
    renderApp(mock, '/setup/images');
    fireEvent.click(await screen.findByRole('button', { name: 'Rebuild now' }));
    await waitFor(() =>
      expect(mock.count('POST', '/api/v1/images/img_m1_linux/actions')).toBe(1),
    );
    expect(mock.calls.find((c) => c.method === 'POST')?.body).toEqual({
      action: 'rebuild',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete unused' }));
    await waitFor(() =>
      expect(mock.count('POST', '/api/v1/images/img_m1_linux/actions')).toBe(2),
    );
    expect(mock.calls.filter((c) => c.method === 'POST')[1]?.body).toEqual({
      action: 'delete_unused',
    });
  });

  it('turns Delete unused off when every image is in use or the newest, and says why', async () => {
    const img = image([built({ key: 'k-use', short_id: 'inuse-aa', state: 'in_use' })]);
    renderApp(api(img), '/setup/images');
    const del = await screen.findByRole('button', { name: 'Delete unused' });
    expect(
      (del as HTMLButtonElement).disabled || del.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(screen.getByText('Every image is in use or the newest.')).toBeTruthy();
  });

  it('shows Building as the busy word on Rebuild now while a build runs', async () => {
    const img = image([
      built({
        key: 'k-bld',
        short_id: 'build-ee',
        state: 'building',
        building_since: '2026-12-03T10:00:00Z',
      }),
    ]);
    renderApp(api(img), '/setup/images');
    expect(await screen.findByRole('button', { name: /Building/ })).toBeTruthy();
    expect(screen.getByText(/switches to it when it is idle/)).toBeTruthy();
  });

  it('says why the buttons are off when the machine is offline, and for a viewer', async () => {
    const img = image([built({ state: 'cached' })], { can_act: false });
    renderApp(api(img), '/setup/images');
    expect(
      await screen.findAllByText(
        'The machine is offline or its agent is too old to do this.',
      ),
    ).toBeTruthy();
    cleanup();
    renderApp(
      signedIn(viewer)
        .on('GET', '/api/v1/machines', { items: [machine()] })
        .on('GET', '/api/v1/images', { items: [image([built({ state: 'cached' })])] }),
      '/setup/images',
    );
    const rebuild = await screen.findByRole('button', { name: 'Rebuild now' });
    expect(
      (rebuild as HTMLButtonElement).disabled ||
        rebuild.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
  });

  it('keeps the list of an older machine that has not reported its images', async () => {
    const { built_images: _b, can_act: _c, ...rest } = image([]);
    renderApp(api(rest), '/setup/images');
    expect(await screen.findByText('Has what its repositories need')).toBeTruthy();
    expect(screen.queryByRole('table', { name: 'Images on build-1' })).toBeNull();
  });
});
