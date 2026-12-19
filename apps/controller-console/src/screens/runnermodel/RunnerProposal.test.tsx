// LOOK461, LOOK468 (D821, D822): the machine's Runners tab opens with the runners crsp suggests; nothing is made before the
// person presses Make these runners; a line the machine cannot run is grey with its reason.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';
import type { RunnerProposalData } from './api';

afterEach(cleanup);

const line = (
  over: Partial<RunnerProposalData['lines'][number]>,
): RunnerProposalData['lines'][number] => ({
  id: 'linux-container',
  system: 'linux',
  kind: 'ephemeral',
  how: 'Container per job (Docker)',
  available: true,
  why: 'Docker answers. Each Linux job gets its own container.',
  max: 24,
  up_to: true,
  suggested: { count: 4, size: 'medium' },
  made: { count: 0, size: 'medium' },
  ...over,
});

const proposal = (over: Partial<RunnerProposalData> = {}): RunnerProposalData => ({
  machine_id: 'm1',
  machine_name: 'build-1',
  state: 'pending',
  share_pct: 50,
  budget: { cpus: 8, memory_gb: 16 },
  lines: [
    line({}),
    line({
      id: 'windows-vm',
      system: 'windows',
      how: 'Windows VM per job (KVM)',
      available: false,
      why: 'Windows virtual machines need KVM, and this machine has none.',
      suggested: { count: 0, size: 'medium' },
    }),
  ],
  ...over,
});

const world = (p: RunnerProposalData) => {
  const m = machine();
  return signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on(
      'GET',
      '/api/v1/machines/m1/runner-proposal',
      p as unknown as Record<string, unknown>,
    );
};

describe('Runner proposal (D821)', () => {
  it('shows what crsp suggests, with the reason, and makes nothing before the press', async () => {
    const api = world(proposal());
    renderApp(api, '/pool/machines/m1?tab=runners');
    expect(await screen.findByText('Runners crsp suggests')).toBeTruthy();
    expect(
      screen.getByText(/Nothing is made until you press Make these runners/),
    ).toBeTruthy();
    expect(screen.getByText(/Docker answers/)).toBeTruthy();
    // A line the machine cannot run says why and offers no count.
    expect(screen.getByText(/need KVM, and this machine has none/)).toBeTruthy();
    expect(screen.getByText('Not offered')).toBeTruthy();
    expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
  });

  it('sends the counts and sizes the person chose, and only on Make these runners', async () => {
    const api = world(proposal()).on(
      'POST',
      '/api/v1/machines/:id/runner-proposal/make',
      () => proposal({ state: 'approved' }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    const count = await screen.findByRole('combobox', {
      name: /How many, Linux, Container per job/,
    });
    fireEvent.change(count, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Make these runners' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
    );
    const call = api.calls.find((c) => c.path.endsWith('/runner-proposal/make'));
    expect(call?.body).toEqual({
      lines: { 'linux-container': { count: 2, size: 'medium' } },
    });
  });

  it('asks again when the share moved, and Keep as is answers without changing a runner', async () => {
    const p = proposal({
      state: 'approved',
      lines: [line({ made: { count: 2, size: 'medium' } })],
      difference: {
        text: [
          'crsp suggests 2 more Linux containers because the share went from 25% to 50%.',
        ],
        ids: ['linux-container'],
      },
    });
    const api = world(p).on('POST', '/api/v1/machines/:id/runner-proposal/keep', () => ({
      ...p,
      difference: undefined,
    }));
    renderApp(api, '/pool/machines/m1?tab=runners');
    const ask = await screen.findByText(/crsp suggests 2 more Linux containers/);
    expect(
      within(ask.closest('[role]') ?? document.body).getByRole('button', {
        name: 'Make it',
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep as is' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/keep')).toBe(1),
    );
    expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
  });

  it('locks Make these runners with its reason when every count is Off', async () => {
    const p = proposal({ lines: [line({ suggested: { count: 0, size: 'medium' } })] });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    const b = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Make these runners',
    });
    expect(b.disabled).toBe(true);
    expect(screen.getAllByText('Choose at least one runner.').length).toBeGreaterThan(0);
  });
});
