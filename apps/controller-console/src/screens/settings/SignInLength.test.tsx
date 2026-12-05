// D163, LOOK136: Settings, Access, Sign-in: one choice of four lengths, saved by the tab's one Save,
// and Sign out everywhere with its count.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn, viewer } from '../../testing/mock';
import { section } from './testSection';

afterEach(cleanup);

const settings = {
  idle_minutes: 720,
  max_age_minutes: 10080,
  idle_min_minutes: 15,
  idle_max_minutes: 43200,
  max_age_min_minutes: 60,
  max_age_max_minutes: 129600,
  default_idle_minutes: 720,
  default_max_age_minutes: 10080,
  stay_hours: 168,
};

const api = (user = undefined as Parameters<typeof signedIn>[0]) =>
  signedIn(user)
    .on('GET', '/api/v1/users', { items: [] })
    .on('GET', '/api/v1/auth/tray-links', { items: [] })
    .on('GET', '/api/v1/settings/sign-in', settings);

describe('Sign-in length (D163)', () => {
  it('is one choice and saves it through the tab Save', async () => {
    const a = api().on('PUT', '/api/v1/settings/sign-in', (c) => ({
      ...settings,
      stay_hours: (c.body as { stay_hours: number }).stay_hours,
    }));
    renderApp(a, '/settings/sign-in');
    await screen.findByRole('heading', { name: 'Sign-in' });
    const s = section('sign-in');
    expect(
      (await s.findByRole<HTMLInputElement>('radio', { name: '7 days' })).checked,
    ).toBe(true);
    expect(s.getAllByRole('radio')).toHaveLength(4);
    expect(s.queryByRole('button', { name: /^Sign out after no use/ })).toBeNull();
    fireEvent.click(s.getByRole('radio', { name: '4 hours' }));
    expect(await screen.findByText('Unsaved change')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/settings/sign-in')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ stay_hours: 4 });
    expect(await screen.findByText(/Sign-in length saved/)).toBeTruthy();
  });

  it('shows two values set apart earlier as a line that cannot be picked', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/users', { items: [] })
        .on('GET', '/api/v1/auth/tray-links', { items: [] })
        .on('GET', '/api/v1/settings/sign-in', {
          ...settings,
          stay_hours: null,
          idle_minutes: 60,
        }),
      '/settings/sign-in',
    );
    await screen.findByRole('heading', { name: 'Sign-in' });
    const other = await section('sign-in').findByRole<HTMLInputElement>('radio', {
      name: /Another length/,
    });
    expect(other.checked).toBe(true);
    expect(other.disabled).toBe(true);
  });

  it('says only the owner can change it', async () => {
    renderApp(api(viewer), '/settings/sign-in');
    await screen.findByRole('heading', { name: 'Sign-in' });
    const s = section('sign-in');
    fireEvent.click(await s.findByRole('radio', { name: '4 hours' }));
    expect(
      (await screen.findAllByText(/Only the owner can do this/)).length,
    ).toBeGreaterThan(0);
    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    expect(save.disabled || save.getAttribute('aria-disabled') === 'true').toBe(true);
  });

  it('signs out everywhere else and says how many ended', async () => {
    const a = api().on('POST', '/api/v1/auth/sign-out-others', { ended: 3 });
    renderApp(a, '/settings/sign-in');
    await screen.findByRole('heading', { name: 'Sign-in' });
    fireEvent.click(
      section('sign-in').getByRole('button', { name: 'Sign out everywhere' }),
    );
    expect(await screen.findByText('Signed out 3 other sessions.')).toBeTruthy();
    expect(a.count('POST', '/api/v1/auth/sign-out-others')).toBe(1);
  });

  it('says when no other session was signed in', async () => {
    renderApp(
      api().on('POST', '/api/v1/auth/sign-out-others', { ended: 0 }),
      '/settings/sign-in',
    );
    await screen.findByRole('heading', { name: 'Sign-in' });
    fireEvent.click(
      section('sign-in').getByRole('button', { name: 'Sign out everywhere' }),
    );
    expect(await screen.findByText('No other session was signed in.')).toBeTruthy();
  });
});
