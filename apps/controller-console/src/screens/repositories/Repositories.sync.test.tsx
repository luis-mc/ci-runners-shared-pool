// CRSP657: the repository list answers at once while the controller's first GitHub sync runs (stale, no reason). The
// page says it is reading the list from GitHub and reads again until the rows are there.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import { renderApp, repository, signedIn } from '../../testing/mock';

const poll = TIMING.repoSyncPollMs;
beforeEach(() => {
  TIMING.repoSyncPollMs = 20;
});
afterEach(() => {
  cleanup();
  TIMING.repoSyncPollMs = poll;
});

describe('Repositories while the first sync runs', () => {
  it('says it reads the list from GitHub, then shows the rows once the sync has them', async () => {
    let reads = 0;
    const api = signedIn().on('GET', '/api/v1/github/repositories', () => {
      reads += 1;
      return reads < 3
        ? { items: [], stale: { stale: true } }
        : { items: [repository()], stale: { stale: false } };
    });
    renderApp(api, '/pool/repositories');
    expect(await screen.findByText('Reading the list from GitHub.')).toBeTruthy();
    expect(screen.queryByText(/No repositories yet/)).toBeNull();
    expect(await screen.findByRole('checkbox', { name: 'octo/app' })).toBeTruthy();
    // The embedded list under More reads once itself when it mounts.
    expect(reads).toBeGreaterThanOrEqual(3);
  });
});
