// CRSP735, CRSP763: the ONE machine page of Setup (the prototype's tabs, the console's actions; settings in Settings).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const base = (m = machine()) =>
  signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] });

describe('Setup machine page', () => {
  it('shows the prototype tabs, Overview first, and keeps the settings in Settings (CRSP763, D410)', async () => {
    renderApp(base(), '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    const tabs = screen.getByRole('tablist', { name: 'build-1 sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Overview', 'Runners', 'Jobs', 'Settings', 'Health']);
    expect(
      screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.queryByRole('region', { name: /Needs a look/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Health' }));
    expect(await screen.findByRole('region', { name: /Needs a look/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    // The budget and the backends are the console's: they sit in the Settings tab.
    expect(await screen.findByRole('checkbox', { name: /docker/ })).toBeTruthy();
  });

  it('opens the tab the address names', async () => {
    renderApp(base(), '/pool/machines/m1?tab=health');
    expect(await screen.findByRole('region', { name: /Needs a look/ })).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Health' }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('has Restart, locked with its reason while the machine is offline', async () => {
    renderApp(base(machine({ online: false })), '/pool/machines/m1');
    const b = await screen.findByRole<HTMLButtonElement>('button', { name: 'Restart' });
    expect(b.disabled).toBe(true);
    expect(screen.getAllByText('The machine is offline.').length).toBeGreaterThan(0);
  });

  it('asks in the row before it pauses and sends the drain on yes', async () => {
    const api = base().on('POST', '/api/v1/machines/:id/drain', {
      id: 'c1',
      machine_id: 'm1',
      kind: 'drain',
      state: 'waiting',
      started_at: 'x',
      waiting_for: [],
    });
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    expect(await screen.findByText('Pause build-1?')).toBeTruthy();
    expect(api.count('POST', '/api/v1/machines/m1/drain')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/machines/m1/drain')).toBe(1));
  });
});
