// LOOK241: a finding about a missing App permission has one row action, "Allow <permission>": it opens the GitHub page
// in a new tab, then the row says Check again, which runs that check. It is not a fix of the engine, so Fix all skips it.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp, signedIn } from '../../testing/mock';
import { DOCTOR_WORDS as W } from './doctorWords';
import { canFix } from './fixClient';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
type Finding = Schemas['DoctorFinding'];
const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();
const PAGE = 'https://github.com/settings/installations/7';

const lacking = (permissions: { name: string; level: string }[]): Finding => ({
  check: 'github.app.permissions',
  subject: { kind: 'installation', id: '7', name: 'luis-mc' },
  severity: 'fail',
  title: 'The App lacks permissions on luis-mc',
  detail: 'Missing: actions (needs write, has read).',
  fix: { text: 'Accept the permission update.', link: '/settings/github' },
  needs_admin: false,
  action: { id: 'open_url', label: 'allow_permission', url: PAGE, permissions },
  finding_id: 'github.app.permissions:7',
  milestone: 1,
  checked_at: '2026-12-09T10:00:00Z',
});

const setup = (items: Finding[]) =>
  signedIn()
    .on('GET', '/api/v1/doctor/findings', { items, last_run_at: lastRun })
    .on('POST', '/api/v1/doctor/runs', {
      id: 'r1',
      trigger: 'web',
      state: 'done',
      started_at: lastRun,
      counts: {},
      findings: [],
    });

describe('Allow <permission> row action', () => {
  it('says the permission in words', () => {
    expect(W.allowPermission([{ name: 'actions', level: 'write' }])).toBe(
      'Allow Actions write',
    );
    expect(W.allowPermission([{ name: 'actions_variables', level: 'write' }])).toBe(
      'Allow Actions variables write',
    );
    expect(
      W.allowPermission([
        { name: 'actions', level: 'write' },
        { name: 'contents', level: 'read' },
      ]),
    ).toBe('Allow 2 permissions');
  });

  it('is not a fix of the engine, so Fix all never runs it', () => {
    expect(canFix(lacking([{ name: 'actions', level: 'write' }]))).toBe(false);
  });

  it('opens the GitHub page in a new tab, then offers Check again that runs the check', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const api = setup([lacking([{ name: 'actions', level: 'write' }])]);
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    expect(
      within(pane).queryByRole('button', { name: 'Open Shared services' }),
    ).toBeNull();
    fireEvent.click(within(pane).getByRole('button', { name: 'Allow Actions write' }));
    expect(open).toHaveBeenCalledWith(PAGE, '_blank', 'noopener,noreferrer');
    const again = await within(pane).findByRole('button', { name: W.checkAgain });
    expect(
      within(pane).queryByRole('button', { name: 'Allow Actions write' }),
    ).toBeNull();
    fireEvent.click(again);
    await waitFor(() =>
      expect(
        api.calls.some((c) => c.method === 'POST' && c.path === '/api/v1/doctor/runs'),
      ).toBe(true),
    );
  });
});
