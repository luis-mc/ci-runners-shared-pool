// LOOK187 (prototype `ImagesScreen`, `ImageProblems`, `ImageFolds`): one page, no tab row; what needs you first,
// Images beside Caches, then four folds. The route is wired at the Setup switch (P38), so this test serves the page
// where the old screen is routed today.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Schemas } from '../../api/api';
import { apiError, machine, renderApp, signedIn } from '../../testing/mock';

vi.mock('./ImagesAndCaches', async (orig) => {
  const real = await orig<typeof import('./ImagesAndCaches')>();
  const page = await import('./ImagesPage');
  return { ...real, ImagesAndCaches: page.ImagesPage };
});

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
    .on('GET', '/api/v1/registry/overview', {
      where: { host: 'h:1', folder: '/r', read_only: false, running: true },
      budgets: [],
      last_7_days: { pulls: 118, builds_avoided: 0, saved_seconds: 0, bytes_pulled: 0 },
      recommendations: [],
      images: { standard: 0, custom: 0 },
      in_flight: { builds: 0, pulls: 0, pushes: 0 },
    });

describe('Images and caches page', () => {
  it('is one page with no tab row and the four folds', async () => {
    renderApp(api([image()], [cache()]), '/setup/images');
    await screen.findByRole('heading', { name: 'Images and caches', level: 1 });
    expect(screen.queryByRole('tab', { name: 'Caches' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Registry' })).toBeNull();
    for (const t of ['Image for each repository', 'Cache use', 'Registry', 'Downloads'])
      expect(await screen.findByRole('heading', { name: t })).toBeTruthy();
    expect(screen.queryByText('Needs you')).toBeNull();
  });

  it('groups images by system with the prototype row words', async () => {
    renderApp(
      api([image(), image({ id: 'i2', os: 'macos', machine_id: 'm1' })]),
      '/setup/images',
    );
    const linux = await screen.findByRole('heading', { name: /^Linux/ });
    expect(linux).toBeTruthy();
    expect(screen.getByRole('heading', { name: /^macOS/ })).toBeTruthy();
    expect(screen.getAllByText('up to date').length).toBe(2);
    expect(screen.getAllByRole('button', { name: 'Rebuild now' }).length).toBe(2);
  });

  it('puts a failed build first, with the old image still used, and Build again', async () => {
    renderApp(
      api([image({ state: 'failed', error: 'the download timed out' })]),
      '/setup/images',
    );
    const needs = await screen.findByRole('heading', { name: /Needs you/ });
    expect(needs).toBeTruthy();
    expect(screen.getByText(/the download timed out/)).toBeTruthy();
    expect(screen.getByText(/is still used\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Build again' })).toBeTruthy();
  });

  it('clears a cache after asking, and says what it keeps', async () => {
    const a = api([image()], [cache()]).on('POST', '/api/v1/caches/:id/wipe', () =>
      apiError(409, 'needs_confirmation', 'Needs a yes.', [
        { kind: 'cache', id: 'c1', text: 'Tool cache of crsp-linux-1, 3.2 GB' },
      ]),
    );
    renderApp(a, '/setup/images');
    fireEvent.click(await screen.findByRole('button', { name: 'Clear' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Clear Tool cache of crsp-linux-1?',
    });
    expect(within(dialog).getByText('Tool cache of crsp-linux-1, 3.2 GB')).toBeTruthy();
    expect(a.calls.filter((c) => c.query.get('confirm')).length).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      screen.getByText(
        /crsp clears the oldest entries by itself when a machine runs low/,
      ),
    ).toBeTruthy();
  });
});
