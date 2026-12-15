// CRSP768 (prototype LOOK145-review-1207 `ImagesScreen`, D346): one Images page with eight tabs, each its own
// address; a failed build waits for the owner above the tabs; Rebuild now sits on Builds, Clear on Caches.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { apiError, machine, renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const image = (over: Partial<Schemas['Image']> = {}): Schemas['Image'] => ({
  id: 'i1',
  machine_id: 'm1',
  os: 'linux',
  base: 'ubuntu-24.04',
  base_tools: [],
  extra_packages: [],
  layers: [],
  size_bytes: 3_100_000_000,
  built_at: '2026-11-14T09:00:00Z',
  newest: true,
  state: 'ready',
  ...over,
});

const cache = (over: Partial<Schemas['Cache']> = {}): Schemas['Cache'] => ({
  id: 'c1',
  kind: 'tool_cache',
  machine_id: 'm1',
  runner_id: 'r1',
  runner_name: 'crsp-linux-1',
  size_bytes: 3_200_000_000,
  state: 'ready',
  ...over,
});

const hub = (): Schemas['CacheHub'] => ({
  settings: {
    actions_cache: true,
    git_mirror: true,
    registry_mirror: false,
    package_proxy: false,
    budget_gib: 60,
    git_refresh_minutes: 15,
    warmth_hours: 24,
  },
  budget_bytes: 60 * 1024 ** 3,
  used_bytes: 14 * 1024 ** 3,
  hits: 87,
  misses: 13,
  served_bytes: 0,
  warm_machines: 1,
  cards: [],
  repos: [],
});

const api = (images: Schemas['Image'][], caches: Schemas['Cache'][] = []) =>
  signedIn()
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/images', { items: images })
    .on('GET', '/api/v1/caches', { items: caches })
    .on('GET', '/api/v1/caches/hub', hub())
    .on('GET', '/api/v1/github/repositories', { items: [] })
    .on('GET', '/api/v1/dependencies/store', { items: [] })
    .on('GET', '/api/v1/registry/images', { items: [] })
    .on('GET', '/api/v1/registry/builds', { items: [] })
    .on('GET', '/api/v1/image-profiles', { items: [] })
    .on('GET', '/api/v1/registry/overview', {
      where: { host: 'h:1', folder: '/r', read_only: false, running: true },
      budgets: [],
      last_7_days: { pulls: 118, builds_avoided: 0, saved_seconds: 0, bytes_pulled: 0 },
      recommendations: [],
      images: { standard: 0, custom: 0 },
      in_flight: { builds: 0, pulls: 0, pushes: 0 },
    });

describe('Images page', () => {
  it('has the eight tabs of the prototype, Images first, and the count of images up to date', async () => {
    renderApp(
      api([image(), image({ id: 'i2', needs_rebuild: true })]),
      '/pool/configuration/images',
    );
    await screen.findByRole('heading', { name: 'Pool configuration', level: 1 });
    const row = await screen.findByRole('tablist', { name: 'Images tabs' });
    const tabs = within(row).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([
      'Images',
      'Builds',
      'Profiles',
      'Caches',
      'Mirror',
      'Retention',
      'Scans',
      'Settings',
    ]);
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(await screen.findByText(/of 2 images up to date/)).toBeTruthy();
    expect(screen.queryByText('Image registry')).toBeNull();
  });

  it('gives each tab its own address', async () => {
    renderApp(api([image()]), '/pool/configuration/images?tab=scans');
    expect(
      (await screen.findByRole('tab', { name: 'Scans' })).getAttribute('aria-selected'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('tab', { name: 'Profiles' }));
    expect(
      (await screen.findByRole('tab', { name: 'Profiles' })).getAttribute(
        'aria-selected',
      ),
    ).toBe('true');
    expect(
      await screen.findByRole('heading', { name: /Image profile per repository/ }),
    ).toBeTruthy();
  });

  it('lists every repository on Profiles with its profile against the default (LOOK236)', async () => {
    const profile = (id: string, title: string): Schemas['ImageProfile'] =>
      ({
        id,
        title,
        kind: 'standard',
        layers: [],
        toolchains: [],
        services: [],
        repositories: [],
      }) as unknown as Schemas['ImageProfile'];
    const choice = (chosen: string): Schemas['RepositoryImageProfile'] => ({
      chosen,
      profile: profile('base', 'Base'),
      choices: [profile('base', 'Base'), profile('rust', 'Rust')],
    });
    renderApp(
      api([image()])
        .on('GET', '/api/v1/github/repositories', {
          items: [
            { id: 1, full_name: 'luis-mc/alpha' },
            { id: 2, full_name: 'luis-mc/beta' },
          ],
        })
        .on('GET', '/api/v1/repositories/1/image-profile', choice(''))
        .on('GET', '/api/v1/repositories/2/image-profile', choice('rust')),
      '/pool/configuration/images?tab=profiles',
    );
    expect(await screen.findByRole('combobox', { name: 'alpha' })).toBeTruthy();
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'beta' }).value).toBe(
      'rust',
    );
    expect(screen.getAllByText('Default: Let crsp decide')).toHaveLength(2);
    // LOOK330: a value at its default says nothing: no "Same as default", and no "Use the default" button for it.
    expect(screen.queryByText('Same as default')).toBeNull();
    expect(screen.getAllByRole('button', { name: /Use the default/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Extra packages' })).toHaveLength(2);
  });

  it('puts a failed build above the tabs, with the old image still used, and Build again', async () => {
    renderApp(
      api([image({ state: 'failed', error: 'the download timed out' })]),
      '/pool/configuration/images',
    );
    expect(await screen.findByText(/the download timed out/)).toBeTruthy();
    expect(screen.getByText(/is still used\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Build again' })).toBeTruthy();
  });

  it('keeps Rebuild now on the Builds tab, one for each machine image', async () => {
    renderApp(
      api([image(), image({ id: 'i2', os: 'macos' })]),
      '/pool/configuration/images?tab=builds',
    );
    expect(await screen.findByText(/No builds yet\./)).toBeTruthy();
    expect((await screen.findAllByRole('button', { name: /^Rebuild now/ })).length).toBe(
      2,
    );
    expect(screen.getAllByText('up to date').length).toBe(2);
  });

  it('clears a cache on the Caches tab after asking', async () => {
    const a = api([image()], [cache()]).on('POST', '/api/v1/caches/:id/wipe', () =>
      apiError(409, 'needs_confirmation', 'Needs a yes.', [
        { kind: 'cache', id: 'c1', text: 'Tool cache of crsp-linux-1, 3.2 GB' },
      ]),
    );
    renderApp(a, '/pool/configuration/images?tab=caches');
    fireEvent.click(await screen.findByRole('button', { name: /^Clear/ }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Clear Tool cache of crsp-linux-1?',
    });
    expect(within(dialog).getByText('Tool cache of crsp-linux-1, 3.2 GB')).toBeTruthy();
    expect(a.calls.filter((c) => c.query.get('confirm')).length).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
