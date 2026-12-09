// CRSP522: the Needs row of a layer the jobs need (the browsers layer for Playwright first), on the repository page.
// The button adds the layer or rebuilds the image, "Always add what jobs need" sets Automatic, progress and failure
// have words, and the row turns Ready only when the server says so.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp, repository, signedIn, type MockApi } from '../../testing/mock';
import { TIMING } from '../../timing';
import { LAYER_WORDS } from './layerStep';

afterEach(cleanup);
TIMING.layerPollMs = 5;

type Need = Schemas['RepositoryNeed'];
type Needs = Schemas['RepositoryNeeds'];
type Layer = Schemas['RepositoryNeedLayer'];

const layer = (over: Partial<Layer> = {}): Layer => ({
  id: 'browsers',
  title: 'Browsers for Playwright',
  route: 'files',
  state: 'off',
  detected_by: ['@playwright/test in package.json'],
  ...over,
});

const building = (l: Layer) => l.state === 'adding' || l.state === 'checking';

const layerNeed = (l: Layer, over: Partial<Need> = {}): Need =>
  ({
    id: 'pw',
    status: l.state === 'on' ? 'ready' : building(l) ? 'getting_ready' : 'needs_fix',
    os: 'linux',
    container: false,
    hosted: false,
    labels: ['self-hosted', 'linux'],
    served_by: ['home-1'],
    action:
      l.state === 'on' || building(l)
        ? 'none'
        : l.route === 'image'
          ? 'rebuild_for_layer'
          : 'add_layer',
    problem:
      l.state === 'on'
        ? undefined
        : 'Browsers layer is off on this pool. Found: @playwright/test in package.json.',
    jobs: [{ workflow: '.github/workflows/ci.yml', job: 'e2e', line: 20 }],
    layer: l,
    ...over,
  }) as Need;

const needsOf = (n: Need): Needs => ({
  repository_id: 7,
  full_name: 'octo/app',
  status: n.status === 'ready' || n.status === 'getting_ready' ? n.status : 'needs_fix',
  scanned_at: '2026-11-14T09:00:00Z',
  actions_url: 'https://github.com/octo/app/actions',
  items: [n],
});

const base = (current: () => Needs): MockApi =>
  signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: true })],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
    .on('GET', '/api/v1/repositories/:id/needs', () => current());

const ADD = '/api/v1/repositories/7/needs/pw/add-layer';
const addBody = (api: MockApi) => api.calls.find((c) => c.path === ADD)?.body;

describe('a Needs row for a layer', () => {
  it('shows Add browsers layer with its line, and the server problem in Why', async () => {
    const api = base(() => needsOf(layerNeed(layer())));
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    expect(within(table).getByText('Browsers for Playwright layer')).toBeTruthy();
    expect(
      within(table).getByRole('button', { name: 'Add browsers layer' }),
    ).toBeTruthy();
    expect(within(table).getByText(LAYER_WORDS.underFiles)).toBeTruthy();
    expect(
      within(table).getByText(/Found: @playwright\/test in package.json/),
    ).toBeTruthy();
    expect(within(table).getByText('Fixable')).toBeTruthy();
  });

  it('posts always:false on the press, shows progress, and turns Ready only when the server says so', async () => {
    let now = needsOf(layerNeed(layer()));
    const api = base(() => now).on('POST', ADD, () => {
      now = needsOf(
        layerNeed(layer({ state: 'adding', runners_restarted: 1, runners_total: 3 })),
      );
      return { outcome: 'adding', mode: 'offer', needs: now };
    });
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    fireEvent.click(await screen.findByRole('button', { name: 'Add browsers layer' }));
    expect(
      await screen.findByText('Adding browsers layer: 1 of 3 runners restarted.'),
    ).toBeTruthy();
    expect(addBody(api)).toEqual({ always: false });
    // Still not Ready: the server has not said so.
    expect(screen.queryByText('Ready')).toBeNull();
    now = needsOf(layerNeed(layer({ state: 'checking' })));
    expect(await screen.findByText(LAYER_WORDS.checking)).toBeTruthy();
    expect(screen.queryByText('Ready')).toBeNull();
    now = needsOf(layerNeed(layer({ state: 'on' })));
    await waitFor(() => expect(screen.getAllByText('Ready').length).toBeGreaterThan(0));
    expect(screen.queryByRole('button', { name: 'Add browsers layer' })).toBeNull();
  });

  it('while crsp adds the layer the row and the header say getting ready, with no fix and no Scan again (LOOK115, CRSP629)', async () => {
    const api = base(() =>
      needsOf(
        layerNeed(layer({ state: 'adding', runners_restarted: 5, runners_total: 13 })),
      ),
    );
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    expect(
      within(table).getByText('Adding browsers layer: 5 of 13 runners restarted.'),
    ).toBeTruthy();
    expect(within(table).getByText('Getting ready')).toBeTruthy();
    expect(within(table).queryByText('Fixable')).toBeNull();
    expect(within(table).queryByRole('button', { name: 'Scan again' })).toBeNull();
    expect(within(table).getByText(LAYER_WORDS.noAction)).toBeTruthy();
    expect(within(table).getByText(LAYER_WORDS.gettingReady('browsers'))).toBeTruthy();
    expect(screen.getByText('getting ready')).toBeTruthy();
    expect(screen.queryByText('needs a fix')).toBeNull();
    expect(screen.queryByText(/wait for 1 fix/)).toBeNull();
  });

  it('an image build shows its step and the usual time; a failed build shows its reason and Try again (CRSP629)', async () => {
    let now = needsOf(
      layerNeed(
        layer({
          route: 'image',
          state: 'adding',
          build: { step: 2, steps_total: 5, typical_seconds: 600 },
        }),
      ),
    );
    const api = base(() => now);
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    expect(within(table).getByText('Getting ready')).toBeTruthy();
    expect(
      within(table).getByRole('progressbar', {
        name: LAYER_WORDS.buildStep('browsers', 2, 5),
      }),
    ).toBeTruthy();
    expect(within(table).getByText(LAYER_WORDS.buildTime(600))).toBeTruthy();
    expect(within(table).queryByRole('button', { name: 'Scan again' })).toBeNull();
    now = needsOf(
      layerNeed(
        layer({ route: 'image', state: 'check_failed', reason: 'no space left' }),
        { status: 'needs_fix', action: 'rebuild_for_layer' },
      ),
    );
    expect(
      await screen.findByText(LAYER_WORDS.buildFailed('browsers', 'no space left')),
    ).toBeTruthy();
    expect(within(table).getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByText('needs a fix')).toBeTruthy();
  });

  it('Always add what jobs need posts always:true and says Automatic', async () => {
    const api = base(() => needsOf(layerNeed(layer()))).on('POST', ADD, {
      outcome: 'adding',
      mode: 'automatic',
      needs: needsOf(
        layerNeed(layer({ state: 'adding', runners_restarted: 0, runners_total: 2 })),
      ),
    });
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Always add what jobs need' }),
    );
    expect(await screen.findByText(LAYER_WORDS.automatic)).toBeTruthy();
    expect(addBody(api)).toEqual({ always: true });
  });

  it('a layer that needs an image rebuild shows Rebuild the image with browsers layer', async () => {
    const off = layerNeed(layer({ route: 'image' }));
    const api = base(() => needsOf(off)).on('POST', ADD, {
      outcome: 'rebuild_started',
      mode: 'offer',
      needs: needsOf(off),
    });
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    expect(await screen.findByText(LAYER_WORDS.underImage)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Rebuild the image with browsers layer' }),
    );
    expect(await screen.findByText(LAYER_WORDS.rebuildStarted)).toBeTruthy();
    expect(addBody(api)).toEqual({ always: false });
    expect(screen.queryByText('Ready')).toBeNull();
  });

  it('says Could not add browsers layer when the server refuses', async () => {
    const off = needsOf(layerNeed(layer()));
    const api = base(() => off).on('POST', ADD, {
      outcome: 'refused',
      reason: 'No Linux pool serves this repository.',
      mode: 'offer',
      needs: off,
    });
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    fireEvent.click(await screen.findByRole('button', { name: 'Add browsers layer' }));
    expect(
      await screen.findByText(
        'Could not add browsers layer. No Linux pool serves this repository.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(LAYER_WORDS.automatic)).toBeNull();
  });

  it('a failed launch check is a Needs-you message with the reason and the button again', async () => {
    const api = base(() =>
      needsOf(
        layerNeed(
          layer({ state: 'check_failed', reason: 'chromium exited with code 127' }),
        ),
      ),
    );
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    expect(
      await screen.findByText(
        'Browsers layer is in place, but the launch check failed: chromium exited with code 127. Press Try again, or rebuild the image from Setup, Size and backends.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(
      0,
    );
  });

  it('Automatic mode waiting for an idle pool has its line and no button', async () => {
    const api = base(() =>
      needsOf(layerNeed(layer({ route: 'image', state: 'waits_idle' }))),
    );
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    expect(await screen.findByText(LAYER_WORDS.waitsIdle)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Rebuild the image/ })).toBeNull();
  });
});
