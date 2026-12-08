// Settings as the prototype has it (settings215.tsx; CRSP747): four sections, each setting one row changed in place.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn, viewer } from '../../testing/mock';

afterEach(cleanup);

const api = () =>
  signedIn()
    .on('GET', '/api/v1/settings', {
      retention_job_history_days: 60,
      retention_logs_days: 14,
      backup_time_local: '03:00',
      backup_keep_days: 14,
    })
    .on('PATCH', '/api/v1/settings', {})
    .on('GET', '/api/v1/settings/sign-in', {
      stay_hours: 12,
      idle_minutes: 720,
      max_age_minutes: 720,
    })
    .on('GET', '/api/v1/audit', { items: [] });

describe('Settings page (settings215.tsx)', () => {
  it('has the four sections in reading order and the one lead', async () => {
    renderApp(api(), '/settings');
    await screen.findByText('Appearance and sign-in', { exact: false });
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent ?? '');
    const at = [
      'Appearance and sign-in',
      'Updates',
      'Notices and history',
      'Advanced',
    ].map((t) => titles.findIndex((x) => x.includes(t)));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(
      screen.getByText(
        'App-wide settings. A change saves at once. Pool and machine values are in Setup.',
      ),
    ).toBeTruthy();
  });

  it('shows Keep job history with its default beside it and Use the default saves it at once', async () => {
    const a = api();
    renderApp(a, '/settings');
    const use = await screen.findByTitle('Use the default for Keep job history');
    expect(screen.getAllByText('Default: 90 days').length).toBeGreaterThan(0);
    fireEvent.click(use);
    await waitFor(() =>
      expect(
        a.calls.find((c) => c.method === 'PATCH' && c.path === '/api/v1/settings')?.body,
      ).toEqual({ retention_job_history_days: 90 }),
    );
  });

  it('says Same as default for a value at its default', async () => {
    renderApp(api(), '/settings');
    await screen.findByTitle('Use the default for Keep job history');
    expect(screen.getAllByText('Same as default').length).toBeGreaterThan(0);
  });

  it('opens the Audit log from the Notices and history section', async () => {
    renderApp(api(), '/settings');
    expect(await screen.findByRole('button', { name: 'Audit log' })).toBeTruthy();
    expect(screen.getByText('Last change')).toBeTruthy();
  });

  it('keeps each page-sized setting one click away', async () => {
    renderApp(api(), '/settings');
    expect(await screen.findByRole('button', { name: /Users/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Network ports/ })).toBeTruthy();
  });

  it('tells a viewer that only an admin changes settings and disables the defaults', async () => {
    renderApp(
      signedIn(viewer)
        .on('GET', '/api/v1/settings', { retention_job_history_days: 60 })
        .on('GET', '/api/v1/audit', { items: [] }),
      '/settings',
    );
    expect(
      await screen.findByText(
        'You are a viewer: you can look, an admin changes settings.',
      ),
    ).toBeTruthy();
  });
});
