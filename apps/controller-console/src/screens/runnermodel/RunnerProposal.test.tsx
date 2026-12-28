// LOOK461, LOOK468, LOOK470 (D821, D822, D823): the machine's Runners tab opens with the runners crsp suggests; nothing is made
// before the person presses the primary button; a line the machine cannot run is one muted line with its reason. A per-job line
// is On or Off with "Never bigger than"; a persistent line has a count and a size; a verdict and a table say what the share holds.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../testing/mock';
import type { RunnerProposalData } from './api';

afterEach(cleanup);

const learned: RunnerProposalData['learned'] = {
  classes: [
    { id: 'light', cpus: 1, gb: 2 },
    { id: 'normal', cpus: 2, gb: 4 },
    { id: 'heavy', cpus: 4, gb: 8 },
  ],
  typical: { linux: { cpus: 2, gb: 4 }, windows: { cpus: 4, gb: 8 } },
};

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
  suggested: { count: 1, size: 'medium', cap: '' },
  made: { count: 0, size: 'medium', cap: '' },
  ...over,
});

const winHost = (over: Partial<RunnerProposalData['lines'][number]> = {}) =>
  line({
    id: 'windows-host',
    system: 'windows',
    kind: 'persistent',
    how: 'On the machine',
    why: 'About one runner for every 4 cores.',
    max: 8,
    up_to: false,
    suggested: { count: 2, size: 'small', cap: '' },
    made: { count: 0, size: 'small', cap: '' },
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
      suggested: { count: 0, size: 'medium', cap: '' },
    }),
  ],
  learned,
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

const primary = () =>
  screen.getByRole<HTMLButtonElement>('button', {
    name: /^(Add \d|Remove \d|Create \d|Turn o|Apply changes|Make \d+ changes|No changes)/,
  });
const pick = async (name: RegExp, value: string) =>
  fireEvent.change(await screen.findByRole('combobox', { name }), { target: { value } });

describe('Runner proposal (D821, D823)', () => {
  it('shows what crsp suggests, with the reason, and makes nothing before the press', async () => {
    const api = world(proposal());
    renderApp(api, '/pool/machines/m1?tab=runners');
    expect(await screen.findByText('Runners crsp suggests')).toBeTruthy();
    expect(
      screen.getByText(
        /Nothing is made until you press (Add \d|Create \d|Turn on)[^.]*\./,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Docker answers/)).toBeTruthy();
    // D823: a line the machine cannot run is one muted line with its reason, not a row.
    expect(
      screen.getByText(/Windows is not offered: Windows virtual machines need KVM/),
    ).toBeTruthy();
    expect(screen.queryByText('Not offered')).toBeNull();
    // LOOK498: the lead never names a button that is not there.
    expect(screen.queryByText(/press Make these runners/)).toBeNull();
    expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
  });

  it('CRSP831: a per-job line that is on and makes no runner shows the exact reason; with nothing waiting there is no note', async () => {
    const quiet = world(proposal());
    renderApp(quiet, '/pool/machines/m1?tab=runners');
    expect(await screen.findByText('Runners crsp suggests')).toBeTruthy();
    expect(screen.queryByText(/crsp makes no runner for this line now/)).toBeNull();
    cleanup();
    const base = proposal();
    const lines = base.lines.map((l) =>
      l.id === 'linux-container'
        ? { ...l, waiting: 'Docker is not installed on this machine.' }
        : l,
    );
    renderApp(world({ ...base, lines }), '/pool/machines/m1?tab=runners');
    expect(
      await screen.findByText(
        'crsp makes no runner for this line now. Docker is not installed on this machine.',
      ),
    ).toBeTruthy();
  });

  it('a per-job line has only Off and On and a "Never bigger than" choice; the primary names the change', async () => {
    const api = world(
      proposal({ lines: [line({ suggested: { count: 0, size: 'medium', cap: '' } })] }),
    ).on('POST', '/api/v1/machines/:id/runner-proposal/make', () =>
      proposal({ state: 'approved' }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    const count = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: /How many, Linux, Container per job/,
    });
    expect([...count.options].map((o) => o.text)).toEqual(['Off', 'On']);
    const cap = screen.getByRole<HTMLSelectElement>('combobox', {
      name: /Never bigger than, Linux/,
    });
    expect([...cap.options].map((o) => o.text)).toEqual([
      'Automatic',
      'At most Small 2 CPU',
      'At most Medium 4 CPU',
      'At most Large 8 CPU',
    ]);
    // Nothing on and nothing made: the button says so and is disabled.
    expect(primary().textContent).toBe('No changes');
    expect(primary().disabled).toBe(true);
    fireEvent.change(count, { target: { value: '1' } });
    fireEvent.change(cap, { target: { value: 'small' } });
    expect(primary().textContent).toBe('Create 24 Linux runners');
    expect(screen.getByText('Will turn on Linux containers.')).toBeTruthy();
    fireEvent.click(primary());
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
    );
    const call = api.calls.find((c) => c.path.endsWith('/runner-proposal/make'));
    expect(call?.body).toEqual({
      lines: { 'linux-container': { count: 1, size: 'medium', cap: 'small' } },
    });
  });

  it('a persistent row counts from Off up to what the share holds, the same for every row, and says why a size is too big', async () => {
    // 8 CPUs, 16 GB: 4 Small runners fit; a Large one (8 CPUs, 16 GB) fits too but 4 CPUs is the limit of nothing here.
    const api = world(
      proposal({ budget: { cpus: 5, memory_gb: 12 }, lines: [winHost()] }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    const count = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: /How many, Windows, On the machine/,
    });
    expect([...count.options].map((o) => o.text)).toEqual(['Off', '1', '2']);
    const size = screen.getByRole<HTMLSelectElement>('combobox', {
      name: /Size per job, Windows/,
    });
    const large = [...size.options].find((o) => o.value === 'large');
    expect(large?.text).toBe('Large: needs 8 CPUs; your share is 5');
    expect(large?.disabled).toBe(true);
    expect([...size.options].find((o) => o.value === 'small')?.text).toBe('Small 2 CPU');
  });

  it('names the difference on the primary and in the status line: add, remove, both, resize, none', async () => {
    const api = world(
      proposal({
        state: 'approved',
        budget: { cpus: 16, memory_gb: 32 },
        lines: [winHost({ made: { count: 3, size: 'small', cap: '' } })],
      }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    await screen.findByText(/^(Runners crsp suggests|Change the runners)$/);
    // Nothing changed: "No changes", disabled, and it looks disabled (the shared button is only disabled).
    expect(primary().textContent).toBe('No changes');
    expect(primary().disabled).toBe(true);
    expect(
      screen.getAllByText('Nothing has changed since the runners were made.').length,
    ).toBeGreaterThan(0);
    await pick(/How many, Windows/, '5');
    expect(primary().textContent).toBe('Add 2 runners');
    expect(screen.getByText('Will add 2 Windows runners.')).toBeTruthy();
    await pick(/How many, Windows/, '1');
    expect(primary().textContent).toBe('Remove 2 runners');
    expect(screen.getByText('Will remove 2 Windows runners.')).toBeTruthy();
    await pick(/How many, Windows/, '3');
    await pick(/Size per job, Windows/, 'medium');
    expect(primary().textContent).toBe('Apply changes');
    expect(screen.getByText('Will change the size of Windows runners.')).toBeTruthy();
    expect(primary().disabled).toBe(false);
  });

  it('removing is sent as a lower count, with the work shown one runner at a time and the button kept', async () => {
    const p = proposal({
      state: 'approved',
      lines: [winHost({ made: { count: 3, size: 'small', cap: '' } })],
    });
    const api = world(p).on('POST', '/api/v1/machines/:id/runner-proposal/make', () => p);
    renderApp(api, '/pool/machines/m1?tab=runners');
    await pick(/How many, Windows/, '1');
    fireEvent.click(primary());
    // The label of the button is the same while it works; the status line carries the progress.
    expect(primary().textContent).toBe('Remove 2 runners');
    expect(primary().disabled).toBe(true);
    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Removing runner 1 of 2/),
    );
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
    );
    expect(api.calls.find((c) => c.path.endsWith('/make'))?.body).toEqual({
      lines: { 'windows-host': { count: 1, size: 'small', cap: '' } },
    });
  });

  it('"Use crsp\'s suggestion" puts the rows back and is disabled while they are the suggestion', async () => {
    const api = world(
      proposal({
        state: 'approved',
        budget: { cpus: 16, memory_gb: 32 },
        lines: [winHost({ made: { count: 3, size: 'small', cap: '' } })],
      }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    const back = await screen.findByRole<HTMLButtonElement>('button', {
      name: "Use crsp's suggestion",
    });
    expect(back.disabled).toBe(false);
    fireEvent.click(back);
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLSelectElement>('combobox', { name: /How many, Windows/ })
          .value,
      ).toBe('2'),
    );
    expect(back.disabled).toBe(true);
    expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
  });

  it('counts rules and running runners apart, says the jobs line, and names the suggestion button (CRSP830)', async () => {
    const api = world(
      proposal({
        state: 'approved',
        lines: [line({ made: { count: 1, size: 'medium', cap: '' } })],
      }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    expect(await screen.findByText('1 rule, 0 running now')).toBeTruthy();
    expect(
      screen.getByText('Jobs start containers as needed, up to 24 at once'),
    ).toBeTruthy();
    // The numbers are the suggestion already: the button says so and cannot be pressed.
    const same = screen.getByRole<HTMLButtonElement>('button', {
      name: "This is crsp's suggestion",
    });
    expect(same.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: "Use crsp's suggestion" })).toBeNull();
  });

  it('asks again when the share moved, and Keep as is answers without changing a runner', async () => {
    const p = proposal({
      state: 'approved',
      lines: [line({ made: { count: 1, size: 'medium', cap: '' } })],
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
    // The question is not a second primary button on the page (UX-4).
    const makeIt = within(ask.closest('[role]') ?? document.body).getByRole('button', {
      name: 'Make it',
    });
    expect(makeIt.getAttribute('data-kind')).not.toBe('primary');
    fireEvent.click(screen.getByRole('button', { name: 'Keep as is' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/keep')).toBe(1),
    );
    expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
  });

  it('locks the primary when everything is Off on a new machine and says why in the status line', async () => {
    const p = proposal({
      lines: [line({ suggested: { count: 0, size: 'medium', cap: '' } })],
    });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    await screen.findByText(/^(Runners crsp suggests|Change the runners)$/);
    expect(primary().disabled).toBe(true);
    expect(screen.getAllByText('Choose at least one runner.').length).toBeGreaterThan(0);
    // Nothing on: no "At most  at once" line with empty words.
    expect(screen.queryByText(/^At most .* at once/)).toBeNull();
  });

  it('says Fits with the fullest row of the table, and Warning with the link when the share is over', async () => {
    const fits = proposal({
      lines: [winHost({ suggested: { count: 2, size: 'small', cap: '' } }), line({})],
    });
    const { unmount } = renderApp(world(fits), '/pool/machines/m1?tab=runners');
    expect(
      await screen.findByText(
        /Fits: at most \d+ of 8 CPUs and \d+ of 16 GB in use when every runner here has a job\./,
      ),
    ).toBeTruthy();
    unmount();
    cleanup();
    const over = proposal({
      budget: { cpus: 4, memory_gb: 8 },
      lines: [winHost({ suggested: { count: 3, size: 'small', cap: '' } })],
    });
    renderApp(world(over), '/pool/machines/m1?tab=runners');
    expect(
      await screen.findByText(/Over your share by 2 CPUs and 4 GB: some jobs will wait/),
    ).toBeTruthy();
    // D824: the link goes to the share sliders on Settings.
    expect(
      screen
        .getByRole('link', { name: 'raise the share in Settings' })
        .getAttribute('href'),
    ).toBe('/pool/machines/m1?tab=settings#share');
  });

  it('a line that is not offered and has a fix links to the fix and to the Components tab (D825)', async () => {
    const p = proposal({
      lines: [
        line({}),
        line({
          id: 'windows-vm',
          system: 'windows',
          how: 'Windows VM per job (KVM)',
          available: false,
          why: 'Windows virtual machines need KVM, and this machine has none.',
          fix: { label: 'Get this machine ready', to: '/pool/machines/m1/ready' },
          suggested: { count: 0, size: 'medium', cap: '' },
        }),
      ],
    });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    await screen.findByText(/^(Runners crsp suggests|Change the runners)$/);
    expect(screen.getByRole('link', { name: 'Get this machine ready' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'See Components' }).getAttribute('href'),
    ).toBe('/pool/machines/m1?tab=components');
  });

  it('shows the combinations that fit and where the sizes come from, and never guesses a system', async () => {
    const p = proposal({
      budget: { cpus: 8, memory_gb: 16 },
      lines: [
        winHost({ suggested: { count: 1, size: 'small', cap: '' } }),
        line({}),
        line({
          id: 'macos-tart',
          system: 'macos',
          how: 'Tart VM per job',
          suggested: { count: 1, size: 'medium', cap: '' },
        }),
      ],
    });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    expect(
      await screen.findByText('Combinations that fit the share of build-1'),
    ).toBeTruthy();
    expect(screen.getAllByText(/Windows \(Small\)/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(
        /Each job gets the size it needed before, as many at once as fit in your share \(8 CPUs, 16 GB\)\./,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /a typical Linux job needs 2 CPUs and 4 GB; a Windows job needs 4 CPUs and 8 GB\./,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /No job sizes learned yet for macOS; crsp sizes after the first runs\./,
      ),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Job sizes' })).toBeTruthy();
  });

  it('the Runners pane counts real runners only and says the runners were turned off', async () => {
    const p = proposal({
      state: 'approved',
      lines: [line({ made: { count: 0, size: 'medium', cap: '' } })],
    });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    expect(
      await screen.findByText('The runners on this machine were turned off.'),
    ).toBeTruthy();
  });

  it('a per-job runner that is On is one row of the Runners pane: per job, as many as fit', async () => {
    const p = proposal({
      state: 'approved',
      lines: [line({ made: { count: 1, size: 'medium', cap: 'small' } })],
    });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    expect(
      await screen.findByText('Linux containers · per job · as many as fit'),
    ).toBeTruthy();
    expect(screen.getAllByText('At most Small 2 CPU').length).toBeGreaterThan(0);
  });
});
