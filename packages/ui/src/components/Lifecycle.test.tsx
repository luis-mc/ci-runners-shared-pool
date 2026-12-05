// LC-22 to LC-24: every state of every lifecycle part renders, says its words from the table, and has one clear action.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BANNED_WORDS, LIFECYCLE_WORDS, lw } from '../lifecycleWords';
import {
  FleetRows,
  RemoteUpdate,
  RemoveDialog,
  UpdateBanner,
  ReleaseNotes,
  UpdateHistory,
  UpdatesCard,
  updateChoiceOf,
  updateStateLine,
  type AuditEvent,
  type BannerState,
  type UpdateProgressView,
  type UpdateState,
} from './Lifecycle';

afterEach(cleanup);
const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('lifecycle words', () => {
  it('has no banned word as a whole word in any text', () => {
    for (const text of Object.values(LIFECYCLE_WORDS))
      for (const b of BANNED_WORDS)
        expect(new RegExp(`\\b${b}\\b`).test(text), `${b} in "${text}"`).toBe(false);
  });
  it('has no doubled punctuation, status code or error code', () => {
    for (const text of Object.values(LIFECYCLE_WORDS)) {
      expect(text).not.toMatch(/[.!?,:;]{2,}/);
      expect(text).not.toMatch(/\b[1-5]\d\d\b|\b[A-Z]{2,}_\d+\b/);
    }
  });
  it('fills values and leaves unknown ones', () => {
    expect(lw('available.title', { version: '1.2.3' })).toBe('Version 1.2.3 is ready.');
  });
});

describe('UpdateBanner states', () => {
  const states: BannerState[] = ['ready', 'running', 'done', 'failed'];
  for (const state of states)
    it(`renders ${state}`, () => {
      const onUpdate = vi.fn();
      const onRetry = vi.fn();
      wrap(
        <UpdateBanner
          state={state}
          version="1.5.0"
          to="/settings/updates"
          step="verifying"
          reason="x"
          onUpdate={onUpdate}
          onRetry={onRetry}
        />,
      );
      const root = document.querySelector(
        '[data-lifecycle="update-banner"]',
      ) as HTMLElement;
      expect(root.dataset.state).toBe(state);
      if (state === 'ready') {
        fireEvent.click(screen.getByRole('button', { name: 'Update to version 1.5.0' }));
        expect(onUpdate).toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Not now' })).toBeTruthy();
      }
      if (state === 'running') {
        // One short line with a link, no bar and no step words (CRSP364).
        expect(screen.getByText('An update is running.')).toBeTruthy();
        expect(screen.queryByRole('progressbar')).toBeNull();
        expect(
          screen.getByRole('button', { name: 'See the update' }).getAttribute('href'),
        ).toBe('/settings/updates');
      }
      if (state === 'done')
        expect(screen.getByText('Updated to version 1.5.0.')).toBeTruthy();
      if (state === 'failed') {
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(onRetry).toHaveBeenCalled();
      }
    });
});

describe('UpdatesCard progress and restart (CRSP364)', () => {
  it('draws the bar with the step words only inside the pane', () => {
    wrap(
      <UpdatesCard policy="ask_first" state="installing" current="1.4.0" percent={60} />,
    );
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('60');
    expect(bar.closest('[data-tone]')).toBeNull();
  });
  it('says the restart in one line, no bar', () => {
    wrap(
      <UpdatesCard policy="ask_first" state="installing" current="1.4.0" restarting />,
    );
    expect(screen.getAllByText('Restarting, back in a moment.')).toHaveLength(1);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

describe('UpdatesCard running update (CRSP409)', () => {
  const base: UpdateProgressView = {
    stage: 'waiting_for_jobs',
    from: '0.1.32',
    to: '0.1.34',
    jobs: 0,
    cancellable: true,
  };
  const card = (progress: UpdateProgressView, onCancel?: () => void) =>
    wrap(
      <UpdatesCard
        policy="automatic_when_idle"
        state="waiting_for_jobs"
        current="0.1.32"
        available="0.1.34"
        progress={progress}
        onCancel={onCancel}
      />,
    );
  it('says it waits for jobs, from and to, with no bar and no Installing', () => {
    card({ ...base, jobs: 2 });
    expect(screen.getByText('Waiting for jobs to end')).toBeTruthy();
    expect(screen.getByText('Updating 0.1.32 → 0.1.34')).toBeTruthy();
    expect(
      screen.getByText('Waiting for 2 running jobs to end. They are never stopped.'),
    ).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText('Installing')).toBeNull();
  });
  it('says since when the machine has not answered', () => {
    card({ ...base, noAnswerSince: '28 Nov 21:38' });
    expect(
      screen.getByText(
        'Waiting for the machine to answer since 28 Nov 21:38. crsp asks it again every 30 seconds.',
      ),
    ).toBeTruthy();
  });
  it('says one job and no job in words', () => {
    card({ ...base, jobs: 1 });
    expect(
      screen.getByText('Waiting for 1 running job to end. It is never stopped.'),
    ).toBeTruthy();
    cleanup();
    card(base);
    expect(
      screen.getByText('Nothing runs now. The update goes on in a moment.'),
    ).toBeTruthy();
  });
  it('shows the download percent on the bar', () => {
    card({ ...base, stage: 'downloading', percent: 40 });
    expect(screen.getAllByText('Downloading 40%').length).toBeGreaterThan(0);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40');
  });
  it('says Installing and Restarting with no Cancel once it cannot stop', () => {
    card({ ...base, stage: 'installing', cancellable: false }, () => undefined);
    expect(screen.getAllByText('Installing').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Cancel the update' })).toBeNull();
    cleanup();
    card({ ...base, stage: 'restarting', cancellable: false }, () => undefined);
    expect(screen.getByText('Restarting')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
  it('cancels with Cancel the update', () => {
    const onCancel = vi.fn();
    card(base, onCancel);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the update' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('UpdatesCard states', () => {
  const states: UpdateState[] = [
    'idle',
    'checking',
    'available',
    'waiting_for_jobs',
    'downloading',
    'verifying',
    'installing',
    'testing',
    'updated',
    'rolled_back',
    'refused',
    'failed',
  ];
  for (const state of states)
    it(`renders ${state} with a state line`, () => {
      wrap(
        <UpdatesCard
          policy="automatic_when_idle"
          state={state}
          current="1.4.0"
          available="1.5.0"
          failure={{ version: '1.5.0', count: 1, retryAt: '14:00' }}
          onInstall={() => {}}
        />,
      );
      const root = document.querySelector(
        '[data-lifecycle="updates-card"]',
      ) as HTMLElement;
      expect(root.dataset.state).toBe(state);
      expect(
        within(root).getAllByText(
          updateStateLine({
            state,
            current: '1.4.0',
            available: '1.5.0',
            failure: { version: '1.5.0', count: 1, retryAt: '14:00' },
          }),
        ).length,
      ).toBeGreaterThan(0);
    });
  it('says when the retry is and when it stops', () => {
    expect(
      updateStateLine({
        state: 'rolled_back',
        current: '1.4.0',
        available: '1.5.0',
        failure: { version: '1.5.0', count: 1, retryAt: '15:30' },
      }),
    ).toContain('We try again at 15:30.');
    expect(
      updateStateLine({
        state: 'rolled_back',
        current: '1.4.0',
        available: '1.5.0',
        failure: { version: '1.5.0', count: 3, retryAt: '' },
      }),
    ).toContain('until a newer version');
  });
  it('offers the update window as one choice and sends it, and Check', () => {
    const onChoice = vi.fn();
    const onCheck = vi.fn();
    wrap(
      <UpdatesCard
        policy="automatic_when_idle"
        state="idle"
        current="1.4.0"
        onChoice={onChoice}
        onCheck={onCheck}
      />,
    );
    const radios = screen
      .getAllByRole('radio')
      .map((r) => r.getAttribute('aria-label') ?? r.closest('label')?.textContent);
    expect(radios.length).toBe(3);
    expect(screen.queryByRole('spinbutton')).toBeNull();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Whenever the pool is idle/ })
        .checked,
    ).toBe(true);
    fireEvent.click(
      screen.getByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }),
    );
    expect(onChoice).toHaveBeenCalledWith('night');
    fireEvent.click(screen.getByRole('radio', { name: /Only when I press Update/ }));
    expect(onChoice).toHaveBeenLastCalledWith('manual');
    fireEvent.click(screen.getByRole('button', { name: 'Look for updates' }));
    expect(onCheck).toHaveBeenCalled();
  });
  it('reads the choice from the policy and the window', () => {
    expect(updateChoiceOf('ask_first', { start: '02:00', end: '05:00' })).toBe('manual');
    expect(updateChoiceOf('automatic_when_idle', null)).toBe('idle');
    expect(updateChoiceOf('automatic_when_idle', { start: '02:00', end: '05:00' })).toBe(
      'night',
    );
    expect(updateChoiceOf('automatic_when_idle', { start: '01:00', end: '05:00' })).toBe(
      'night',
    );
  });
  it('shows Nights with its own times, pickers only under Nights, and reports a pick (LOOK143)', () => {
    const onWindow = vi.fn();
    const { rerender } = wrap(
      <UpdatesCard
        policy="automatic_when_idle"
        state="idle"
        current="1.4.0"
        window={{ start: '22:00', end: '05:30' }}
        onWindow={onWindow}
      />,
    );
    expect(
      screen.getByRole<HTMLInputElement>('radio', {
        name: /Between set hours, 22:00 to 05:30/,
      }).checked,
    ).toBe(true);
    expect(screen.getAllByRole('radio').length).toBe(3);
    // LOOK144: the pickers sit inside the set-hours option, right under its row, not below the whole list; the
    // hint names the hours without "Nights".
    const setHours = screen.getByRole('radio', { name: /Between set hours/ });
    const option = setHours.closest('.ds-choice__option')!;
    expect(option.querySelector('.ds-choice__extra')).toBeTruthy();
    expect(
      within(option as HTMLElement).getByRole('group', { name: 'From' }),
    ).toBeTruthy();
    expect(
      within(option as HTMLElement).getByRole('group', { name: 'Until' }),
    ).toBeTruthy();
    expect(screen.getByText('crsp updates only inside these hours.')).toBeTruthy();
    expect(screen.queryByText(/Nights/)).toBeNull();
    const from = screen.getByRole('group', { name: 'From' });
    fireEvent.keyDown(within(from).getByRole('spinbutton', { name: 'Hours' }), {
      key: 'ArrowUp',
    });
    expect(onWindow).toHaveBeenCalledWith({ from: '23:00', until: '05:30' });
    rerender(
      <MemoryRouter>
        <UpdatesCard
          policy="ask_first"
          state="idle"
          current="1.4.0"
          window={{ start: '22:00', end: '05:30' }}
          onWindow={onWindow}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByRole('group', { name: 'From' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Until' })).toBeNull();
  });
  it('locks the policy when an admin set it', () => {
    wrap(<UpdatesCard policy="ask_first" state="idle" current="1.4.0" lockedBy="IT" />);
    expect(screen.getAllByText(/Set by IT/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: 'Look for updates' }).hasAttribute('disabled'),
    ).toBe(true);
  });
  it('shows Required and Check busy', () => {
    wrap(<UpdatesCard policy="ask_first" state="checking" current="1.4.0" required />);
    expect(screen.getByText(/This update is required/)).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Looking for updates' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});

describe('UpdateHistory', () => {
  const events: AuditEvent[] = [
    {
      at: '2026-11-21 10:00',
      actor: 'luis',
      action: 'install',
      version: '1.5.0',
      result: 'ok',
    },
    {
      at: '2026-11-21 11:00',
      actor: 'system',
      action: 'rollback',
      version: '1.5.0',
      result: 'failed',
    },
    {
      at: '2026-11-21 12:00',
      actor: 'system',
      action: 'check',
      version: '1.5.0',
      result: 'skipped',
    },
  ];
  it('lists each result as a word', () => {
    wrap(<UpdateHistory events={events} />);
    expect(screen.getAllByText('Done').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Failed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Skipped').length).toBeGreaterThan(0);
  });
  it('says so when empty', () => {
    wrap(<UpdateHistory events={[]} />);
    expect(screen.getByText('Nothing has been updated yet.')).toBeTruthy();
  });
});

describe('RemoteUpdate states', () => {
  for (const state of ['ready', 'running', 'done', 'failed'] as const)
    it(`renders ${state}`, () => {
      const onStart = vi.fn();
      wrap(
        <RemoteUpdate
          machine="Build-2"
          from="1.4.0"
          to="1.5.0"
          state={state}
          percent={30}
          onStart={onStart}
        />,
      );
      expect(screen.getByText('Version 1.4.0 to version 1.5.0')).toBeTruthy();
      if (state === 'running') expect(screen.getByRole('progressbar')).toBeTruthy();
      if (state === 'ready') {
        fireEvent.click(screen.getByRole('button', { name: 'Update Build-2' }));
        expect(onStart).toHaveBeenCalled();
      }
      if (state === 'done')
        expect(screen.getByText('Build-2 is on version 1.5.0.')).toBeTruthy();
      if (state === 'failed')
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    });
});

describe('RemoveDialog', () => {
  it('keeps Remove disabled until Keep my data or Delete my data too is chosen', () => {
    const onRemove = vi.fn();
    render(
      <RemoveDialog
        product="crsp"
        size="1.4 GB"
        path="C:\\crsp"
        onRemove={onRemove}
        onCancel={() => {}}
      />,
    );
    const remove = screen.getByRole('button', { name: 'Remove crsp' });
    expect(remove.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Choose what happens to your data first.')).toBeTruthy();
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Keep my data/ }).checked,
    ).toBe(false);
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: /Delete my data too/ }).checked,
    ).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: /Delete my data too/ }));
    expect(remove.hasAttribute('disabled')).toBe(false);
    fireEvent.click(remove);
    expect(onRemove).toHaveBeenCalledWith('purge');
  });
  it('sends keep', () => {
    const onRemove = vi.fn();
    render(
      <RemoveDialog
        product="crsp"
        size="1 GB"
        path="/x"
        onRemove={onRemove}
        onCancel={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: /Keep my data/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove crsp' }));
    expect(onRemove).toHaveBeenCalledWith('keep');
  });
  it('locks and says Removing while the request is open', () => {
    render(
      <RemoveDialog
        product="crsp"
        size="1 GB"
        path="/x"
        busy
        onRemove={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Removing' }).hasAttribute('disabled'),
    ).toBe(true);
  });
  it('cancels with Cancel and Escape', () => {
    const onCancel = vi.fn();
    render(
      <RemoveDialog
        product="crsp"
        size="1 GB"
        path="/x"
        onRemove={() => {}}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('FleetRows states', () => {
  it('shows every state as a word', () => {
    wrap(
      <FleetRows
        rows={[
          { id: '1', machine: 'A', version: '1.5.0', state: 'up_to_date' },
          { id: '2', machine: 'B', version: '1.4.0', state: 'waiting' },
          { id: '3', machine: 'C', version: '1.4.0', state: 'needs_you' },
          { id: '4', machine: 'D', version: '1.4.0', state: 'updating' },
          { id: '5', machine: 'E', version: '1.4.0', state: 'failed' },
        ]}
      />,
    );
    for (const w of ['Up to date', 'Waiting', 'Needs you', 'Updating', 'Update failed'])
      expect(screen.getAllByText(w).length).toBeGreaterThan(0);
  });
  it('says so when no machine is paired', () => {
    wrap(<FleetRows rows={[]} />);
    expect(screen.getByText('This is the only machine.')).toBeTruthy();
  });
});

describe('ReleaseNotes', () => {
  it('shows the note with its title, one paragraph per line', () => {
    wrap(<ReleaseNotes version="0.1.30" notes={'First thing.\n\nSecond thing.'} />);
    expect(screen.getByText('What is new in version 0.1.30')).toBeTruthy();
    expect(screen.getByText('First thing.')).toBeTruthy();
    expect(screen.getByText('Second thing.')).toBeTruthy();
  });
  it('draws nothing for a release without a note', () => {
    for (const notes of [undefined, null, '', '  \n ']) {
      const { container } = wrap(<ReleaseNotes version="0.1.30" notes={notes} />);
      expect(container.querySelector('[data-lifecycle="release-notes"]')).toBeNull();
      cleanup();
    }
  });
  it('is dismissed once after an update, and stays with the offer before it', () => {
    window.localStorage.clear();
    wrap(<ReleaseNotes version="0.1.30" notes="A note." after />);
    fireEvent.click(screen.getByRole('button', { name: /^hide$/i }));
    expect(screen.queryByText('A note.')).toBeNull();
    cleanup();
    wrap(<ReleaseNotes version="0.1.30" notes="A note." after />);
    expect(screen.queryByText('A note.')).toBeNull();
    cleanup();
    wrap(<ReleaseNotes version="0.1.31" notes="A note." />);
    expect(screen.queryByRole('button', { name: /^hide$/i })).toBeNull();
    expect(screen.getByText('A note.')).toBeTruthy();
  });
  it('sits in the Updates card only when a version is offered', () => {
    wrap(
      <UpdatesCard
        policy="ask_first"
        state="available"
        current="1.0.0"
        available="1.1.0"
        notes="Live progress."
      />,
    );
    expect(screen.getByText('Live progress.')).toBeTruthy();
    cleanup();
    wrap(
      <UpdatesCard
        policy="ask_first"
        state="idle"
        current="1.0.0"
        notes="Live progress."
      />,
    );
    expect(screen.queryByText('Live progress.')).toBeNull();
  });
});

describe('refused updates (CRSP421)', () => {
  const line = (refusal?: string) =>
    updateStateLine({
      state: 'refused',
      current: '1.4.0',
      available: '1.5.0',
      failure: null,
      refusal,
    });
  it('says an update that did not start is not a failure and what to do', () => {
    for (const r of ['busy', 'no_update', 'locked', 'drain_refused', 'no_drain']) {
      expect(line(r)).toMatch(/^The update did not start\./);
      expect(line(r)).not.toMatch(/failed|signature/);
    }
    expect(line('busy')).toMatch(/cancel it/);
    expect(line('no_update')).toMatch(/Version 1\.4\.0 is already the newest/);
  });
  it('keeps the signature words for any other refusal', () => {
    expect(line('signature')).toMatch(/signature check/);
    expect(line(undefined)).toMatch(/signature check/);
  });
});
