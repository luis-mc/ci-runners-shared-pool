// CRSP657 (UX-35): the Add runners wizard's first read has the 30 s load deadline. A controller that never answers
// shows the failed state with its reason, not "Reading machines" for ever, and Try again reads again.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOAD_DEADLINE_MS, LOAD_TIMEOUT_TEXT } from '../../api/hooks';
import { machine, renderApp, signedIn } from '../../testing/mock';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Add runners first read deadline', () => {
  it('shows the failed state past the deadline, and Try again reads again', async () => {
    let reads = 0;
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/github/repositories', () => {
        reads += 1;
        // The first read never answers (the v0.1.63 hang); the next one does.
        return reads === 1
          ? new Promise(() => undefined)
          : { items: [], stale: { stale: false } };
      });
    renderApp(api, '/setup/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    await vi.advanceTimersByTimeAsync(LOAD_DEADLINE_MS);
    expect(await screen.findByText(new RegExp(LOAD_TIMEOUT_TEXT))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('radio', { name: /build-1/ })).toBeTruthy();
    expect(reads).toBe(2);
  });
});
