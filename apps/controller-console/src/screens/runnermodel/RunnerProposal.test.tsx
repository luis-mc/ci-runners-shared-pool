// LOOK461, LOOK468, LOOK470 (D821, D822, D823): the machine's Runners tab opens with the runners crsp suggests; nothing is made
// before the person presses the primary button; a line the machine cannot run is one muted line with its reason. A per-job line
// is a count (LOOK508: Off, 1..n, the most jobs at once) with "Never bigger than"; a persistent line has a count and a size; a verdict and a table
// say what the share holds. LOOK508: the tab heading counts the rules and the runners running now. LOOK512 (CRSP859): the primary is always
// "Apply changes" (disabled with its reason beside it, "Applying" while it works, "Applied. N runner rules saved." after). LOOK511: the Linux
// container line is the switch "Containers" and the fold "Advanced" with "Most jobs at once".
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
  at_once: 4, // 8 CPUs and 16 GB hold 4 Linux jobs of 2 CPUs and 4 GB: a number the controller sends
  suggested: { count: 4, size: 'medium', cap: '', enabled: true },
  made: { count: 0, size: 'medium', cap: '', enabled: false },
  ...over,
});

const winVm = (over: Partial<RunnerProposalData['lines'][number]> = {}) =>
  line({
    id: 'windows-vm',
    system: 'windows',
    how: 'Windows VM per job (KVM)',
    why: 'KVM is on.',
    max: 8,
    suggested: { count: 2, size: 'medium', cap: '' },
    made: { count: 0, size: 'medium', cap: '' },
    ...over,
    at_once: undefined as unknown as number,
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
    name: /^Apply changes/,
  });
const pick = async (name: RegExp, value: string) =>
  fireEvent.change(await screen.findByRole('combobox', { name }), { target: { value } });

const heading = /^Runners: \d+ rules?, \d+ running now$/;

describe('Runner proposal (D821, D823)', () => {
  it('shows what crsp suggests, with the reason, and makes nothing before the press', async () => {
    const api = world(proposal());
    renderApp(api, '/pool/machines/m1?tab=runners');
    // LOOK508: the heading counts the rules (a system that has runners set) and the runners running now.
    expect(await screen.findByText('Runners: 0 rules, 0 running now')).toBeTruthy();
    expect(
      screen.getByText(/Nothing is made until you press Apply changes below\./),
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

  it('a per-job line (a VM) is a count from Off to what the share holds, with a "Never bigger than" choice; the button is always Apply changes', async () => {
    const api = world(
      proposal({
        lines: [winVm({ suggested: { count: 0, size: 'medium', cap: '' } })],
      }),
    ).on('POST', '/api/v1/machines/:id/runner-proposal/make', () =>
      proposal({ state: 'approved' }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    const count = await screen.findByRole<HTMLSelectElement>('combobox', {
      name: /How many, Windows, Windows VM per job/,
    });
    expect([...count.options].map((o) => o.text)).toEqual(['Off', '1', '2']); // 8 CPUs, 16 GB hold 2 Windows jobs of 4 CPUs and 8 GB
    const cap = screen.getByRole<HTMLSelectElement>('combobox', {
      name: /Never bigger than, Windows/,
    });
    expect([...cap.options].map((o) => o.text)).toEqual([
      'Automatic',
      'At most Small 2 CPU',
      'At most Medium 4 CPU',
      'At most Large 8 CPU',
    ]);
    // Nothing on and nothing made: the button is disabled and says why beside it.
    expect(primary().textContent).toBe('Apply changes');
    expect(primary().disabled).toBe(true);
    fireEvent.change(count, { target: { value: '2' } });
    fireEvent.change(cap, { target: { value: 'small' } });
    expect(primary().textContent).toBe('Apply changes');
    expect(primary().disabled).toBe(false);
    expect(screen.getByText('Will add 2 Windows runners.')).toBeTruthy();
    fireEvent.click(primary());
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
    );
    const call = api.calls.find((c) => c.path.endsWith('/runner-proposal/make'));
    expect(call?.body).toEqual({
      lines: { 'windows-vm': { count: 2, size: 'medium', cap: 'small' } },
    });
  });

  // LOOK511 (CRSP859): the Linux container line is a switch and a limit, not a count.
  describe('Linux containers (LOOK511)', () => {
    const made = (over: Partial<RunnerProposalData['lines'][number]['made']> = {}) => ({
      count: 4,
      size: 'medium' as const,
      cap: '' as const,
      enabled: true,
      max_at_once: null,
      ...over,
    });
    const containers = () =>
      screen.getByRole<HTMLButtonElement>('switch', { name: 'Containers' });

    it('On with Automatic: the switch, the computed line and the fold "Advanced" with "Automatic"', async () => {
      const p = proposal({ state: 'approved', lines: [line({ made: made() })] });
      renderApp(world(p), '/pool/machines/m1?tab=runners');
      await screen.findByText(heading);
      expect(containers().getAttribute('aria-checked')).toBe('true');
      expect(
        screen.getByText(
          'Up to 4 jobs at once (8 CPUs, 16 GB share; a typical Linux job needs 2 CPUs and 4 GB)',
        ),
      ).toBeTruthy();
      expect(
        screen.getByText(/On: crsp makes a fresh container for each queued job/),
      ).toBeTruthy();
      // No "How many" box for this row.
      expect(screen.queryByRole('combobox', { name: /How many, Linux/ })).toBeNull();
      const most = screen.getByRole<HTMLSelectElement>('combobox', {
        name: 'Most jobs at once',
      });
      expect(most.value).toBe('');
      expect([...most.options].map((o) => o.text)).toEqual([
        'Automatic',
        '1 job',
        '2 jobs',
        '3 jobs',
      ]);
      expect(screen.getByText('Advanced')).toBeTruthy();
      expect(primary().disabled).toBe(true);
    });

    it('lowered: the limit is drawn, and saving sends the switch and the limit (not a count)', async () => {
      const p = proposal({ state: 'approved', lines: [line({ made: made() })] });
      const api = world(p).on(
        'POST',
        '/api/v1/machines/:id/runner-proposal/make',
        () => p,
      );
      renderApp(api, '/pool/machines/m1?tab=runners');
      await pick(/Most jobs at once/, '2');
      expect(
        screen.getByText(
          'Up to 2 jobs at once, lowered by you (8 CPUs, 16 GB share would fit 4)',
        ),
      ).toBeTruthy();
      expect(
        screen.getByText('Will change the most jobs at once of Linux containers.'),
      ).toBeTruthy();
      // The switch edits the draft; nothing is sent before Apply changes (UX-22 exception, CRSP859).
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
      fireEvent.click(primary());
      await waitFor(() =>
        expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
      );
      expect(api.calls.find((c) => c.path.endsWith('/make'))?.body).toEqual({
        lines: {
          'linux-container': {
            count: 2,
            size: 'medium',
            cap: '',
            enabled: true,
            max_at_once: 2,
          },
        },
      });
    });

    it('Off: the switch is Off, the line says so, and turning it On is as many as fit with no limit', async () => {
      const p = proposal({
        state: 'approved',
        lines: [line({ made: made({ count: 0, enabled: false }) })],
      });
      const api = world(p).on(
        'POST',
        '/api/v1/machines/:id/runner-proposal/make',
        () => p,
      );
      renderApp(api, '/pool/machines/m1?tab=runners');
      await screen.findByText(heading);
      expect(containers().getAttribute('aria-checked')).toBe('false');
      expect(
        screen.getByText('Off: Linux jobs do not run in containers on this machine.'),
      ).toBeTruthy();
      expect(screen.queryByRole('combobox', { name: 'Most jobs at once' })).toBeNull();
      fireEvent.click(containers());
      expect(screen.getByText(/Will turn on Linux containers\./)).toBeTruthy();
      fireEvent.click(primary());
      await waitFor(() =>
        expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
      );
      expect(api.calls.find((c) => c.path.endsWith('/make'))?.body).toEqual({
        lines: {
          'linux-container': {
            count: 4,
            size: 'medium',
            cap: '',
            enabled: true,
            max_at_once: null,
          },
        },
      });
    });

    it('too small: the switch cannot be turned On, the line says why with the way out', async () => {
      const p = proposal({
        state: 'approved',
        budget: { cpus: 1, memory_gb: 2 },
        lines: [
          line({
            at_once: 0,
            made: made({ count: 0, enabled: false }),
            suggested: { count: 0, size: 'medium', cap: '', enabled: false },
          }),
        ],
      });
      renderApp(world(p), '/pool/machines/m1?tab=runners');
      await screen.findByText(heading);
      expect(containers().disabled).toBe(true);
      expect(screen.getByText('The share is too small')).toBeTruthy();
      expect(
        screen.getByText(/is smaller than one typical Linux job \(2 CPUs and 4 GB\)/),
      ).toBeTruthy();
      expect(
        screen
          .getByRole('link', { name: 'Raise the share in Settings' })
          .getAttribute('href'),
      ).toBe('/pool/machines/m1?tab=settings#share');
    });

    it('Docker or WSL 2 missing: a disabled Off switch, the reason and Set up to Components', async () => {
      const p = proposal({
        lines: [
          winHost(),
          line({
            available: false,
            at_once: undefined as unknown as number,
            why: 'Linux needs WSL 2, and it is not installed on this PC.',
            fix: { label: 'Install WSL 2', to: '/pool/machines/m1/ready' },
            suggested: { count: 0, size: 'medium', cap: '' },
            made: { count: 0, size: 'medium', cap: '' },
          }),
        ],
      });
      renderApp(world(p), '/pool/machines/m1?tab=runners');
      await screen.findByText(heading);
      expect(containers().disabled).toBe(true);
      expect(containers().getAttribute('aria-checked')).toBe('false');
      expect(screen.getByText('Not set up')).toBeTruthy();
      expect(
        screen.getByText(
          /Cannot be turned on: Linux needs WSL 2, and it is not installed on this PC\./,
        ),
      ).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Set up' }).getAttribute('href')).toBe(
        '/pool/machines/m1?tab=components',
      );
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

  it('the button is always Apply changes; the status line names the difference: add, remove, resize, none', async () => {
    const api = world(
      proposal({
        state: 'approved',
        budget: { cpus: 16, memory_gb: 32 },
        lines: [winHost({ made: { count: 3, size: 'small', cap: '' } })],
      }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    await screen.findByText(heading);
    // Nothing changed: disabled, the reason "No changes" is drawn beside the button, and the footer says nothing has changed.
    expect(primary().textContent).toBe('Apply changes');
    expect(primary().disabled).toBe(true);
    expect(screen.getByText('No changes')).toBeTruthy();
    expect(
      screen.getAllByText('Nothing has changed since the runners were made.').length,
    ).toBeGreaterThan(0);
    await pick(/How many, Windows/, '5');
    expect(primary().textContent).toBe('Apply changes');
    expect(primary().disabled).toBe(false);
    expect(screen.queryByText('No changes')).toBeNull();
    expect(screen.getByText('Will add 2 Windows runners.')).toBeTruthy();
    await pick(/How many, Windows/, '1');
    expect(screen.getByText('Will remove 2 Windows runners.')).toBeTruthy();
    await pick(/How many, Windows/, '3');
    await pick(/Size per job, Windows/, 'medium');
    expect(screen.getByText('Will change the size of Windows runners.')).toBeTruthy();
    expect(primary().disabled).toBe(false);
  });

  it('Apply changes says Applying while it works, then "Applied. 1 runner rule saved." until a row is edited again', async () => {
    const p = proposal({
      state: 'approved',
      lines: [winHost({ made: { count: 3, size: 'small', cap: '' } })],
    });
    // What the controller answers once the press is done: the runners are made at the new count.
    let done = false;
    const after = proposal({
      state: 'approved',
      lines: [winHost({ made: { count: 1, size: 'small', cap: '' } })],
    });
    const api = world(p)
      .on('GET', '/api/v1/machines/m1/runner-proposal', () => (done ? after : p))
      .on('POST', '/api/v1/machines/:id/runner-proposal/make', () => {
        done = true;
        return after;
      });
    renderApp(api, '/pool/machines/m1?tab=runners');
    await pick(/How many, Windows/, '1');
    fireEvent.click(primary());
    // The label is Applying while it works and the button is disabled; the footer carries the progress.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Applying/ })).toBeTruthy(),
    );
    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Removing runner 1 of 2/),
    );
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(1),
    );
    expect(api.calls.find((c) => c.path.endsWith('/make'))?.body).toEqual({
      lines: { 'windows-host': { count: 1, size: 'small', cap: '' } },
    });
    await waitFor(() =>
      expect(screen.getByText('Applied. 1 runner rule saved.')).toBeTruthy(),
    );
    // A row edited again takes the result line away.
    await pick(/How many, Windows/, '2');
    expect(screen.queryByText('Applied. 1 runner rule saved.')).toBeNull();
  });

  it('"Use crsp\'s suggestion" puts the rows back and is not drawn while they are the suggestion (LOOK508)', async () => {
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
    expect(screen.queryByText(/This is crsp's suggestion\./)).toBeNull();
    fireEvent.click(back);
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLSelectElement>('combobox', { name: /How many, Windows/ })
          .value,
      ).toBe('2'),
    );
    expect(screen.queryByRole('button', { name: "Use crsp's suggestion" })).toBeNull();
    expect(screen.getByText(/This is crsp's suggestion\./)).toBeTruthy();
    expect(api.count('POST', '/api/v1/machines/m1/runner-proposal/make')).toBe(0);
  });

  it('counts rules and running runners apart in the heading, says the jobs line, and hides the suggestion button when the rows are the suggestion (LOOK508, supersedes CRSP830)', async () => {
    const api = world(
      proposal({
        state: 'approved',
        lines: [line({ made: { count: 4, size: 'medium', cap: '', enabled: true } })],
      }),
    );
    renderApp(api, '/pool/machines/m1?tab=runners');
    expect(await screen.findByText(/Runners: 1 rule, 0 running now/)).toBeTruthy();
    expect(
      screen.getByText(
        'Up to 4 jobs at once (8 CPUs, 16 GB share; a typical Linux job needs 2 CPUs and 4 GB)',
      ),
    ).toBeTruthy();
    // The numbers are the suggestion already: the button is not drawn and the status line says so.
    expect(screen.queryByRole('button', { name: "Use crsp's suggestion" })).toBeNull();
    expect(screen.getByText(/This is crsp's suggestion\./)).toBeTruthy();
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
    await screen.findByText(heading);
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
    await screen.findByText(heading);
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

  it('a per-job rule is one row of "Made on this machine": a fresh container or VM for each job, up to n at once', async () => {
    const p = proposal({
      state: 'approved',
      lines: [line({ made: { count: 3, size: 'medium', cap: 'small' } })],
    });
    renderApp(world(p), '/pool/machines/m1?tab=runners');
    expect(await screen.findByText('Made on this machine')).toBeTruthy();
    expect(
      await screen.findByText(
        'Linux containers · a fresh container or VM for each job · up to 3 at once',
      ),
    ).toBeTruthy();
    // The heading counts the rule; no runner runs a job now.
    expect(screen.getByText('Runners: 1 rule, 0 running now')).toBeTruthy();
    expect(screen.getAllByText('At most Small 2 CPU').length).toBeGreaterThan(0);
  });

  // LOOK512 (CRSP859): banners of the Runners tab.
  describe('banners', () => {
    const job = (over: Record<string, unknown>) => ({
      id: 1,
      repository: 'luis-mc/app',
      state: 'queued',
      wait_reason: 'no_runner_with_labels',
      labels: ['self-hosted', 'linux'],
      ...over,
    });
    const noLinux = () =>
      proposal({
        state: 'approved',
        lines: [line({ made: { count: 0, size: 'medium', cap: '', enabled: false } })],
      });
    const withJobs = (items: unknown[], m = machine()) =>
      signedIn()
        .on('GET', '/api/v1/machines/:id', m)
        .on('GET', '/api/v1/machines', { items: [m] })
        .on('GET', '/api/v1/runners', { items: [] })
        .on('GET', '/api/v1/jobs', { items })
        .on(
          'GET',
          '/api/v1/machines/m1/runner-proposal',
          noLinux() as unknown as Record<string, unknown>,
        );

    it('a queued job that gets no runner says so and what to do, keyed on wait_reason no_runner_with_labels', async () => {
      renderApp(withJobs([job({}), job({ id: 2 })]), '/pool/machines/m1?tab=runners');
      expect(
        await screen.findByText(
          '2 queued jobs in luis-mc/app get no runner: this machine makes no Linux runner. Set a number below, then press Apply changes.',
        ),
      ).toBeTruthy();
    });

    it('no banner when the job is no longer queued or waits for another reason', async () => {
      renderApp(
        withJobs([job({ state: 'running' }), job({ id: 3, wait_reason: 'free_slot' })]),
        '/pool/machines/m1?tab=runners',
      );
      await screen.findByText(heading);
      expect(screen.queryByText(/gets no runner|get no runner/)).toBeNull();
    });

    it('an offline machine says it waits to come back and Apply waits with the reason beside it', async () => {
      renderApp(
        withJobs([job({})], machine({ online: false })),
        '/pool/machines/m1?tab=runners',
      );
      expect(
        await screen.findByText(
          'The machine is offline. Waiting for ' +
            machine().name +
            ' to come back; nothing to change here.',
        ),
      ).toBeTruthy();
      await screen.findByText(heading);
      // No job banner while the machine is offline.
      expect(screen.queryByText(/no Linux runner/)).toBeNull();
      expect(primary().disabled).toBe(true);
      expect(
        screen.getAllByText(`Apply changes waits for ${machine().name} to come back.`)
          .length,
      ).toBeGreaterThan(0);
    });

    it('never sends the circular "turn them on in Runners" text', async () => {
      renderApp(withJobs([]), '/pool/machines/m1?tab=runners');
      await screen.findByText(heading);
      expect(screen.queryByText(/Turn them on in Runners/)).toBeNull();
    });
  });
});
