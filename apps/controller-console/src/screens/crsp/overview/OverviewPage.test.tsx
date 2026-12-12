// CRSP767: the CRSP overview as the prototype draws it: one title line of counts, every pane's count in its title,
// one row per machine, and the warnings grouped by problem kind.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../../testing/mock';

afterEach(cleanup);

const finding = (id: string, severity: string, title: string, check: string) => ({
  finding_id: id,
  check,
  severity,
  title,
  detail: '',
  subject: { kind: 'machine', id, name: id },
  fix: { text: '' },
  needs_admin: false,
  milestone: 1,
  checked_at: '2026-12-08T08:00:00Z',
});

const api = () =>
  signedIn()
    .on('GET', '/api/v1/machines', {
      items: [
        machine({ id: 'm1', name: 'GameRoomPC' }),
        machine({ id: 'm2', name: 'Mac mini', online: false }),
      ],
    })
    .on('GET', '/api/v1/runs', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [] })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } })
    .on('GET', '/api/v1/doctor/findings', {
      items: [
        finding('a', 'warn', 'No online runner carries the labels of X', 'labels'),
        finding('b', 'warn', 'No online runner carries the labels of X', 'labels'),
        finding('c', 'warn', 'No online runner carries the labels of X', 'labels'),
        finding('d', 'fail', 'The disk is full', 'disk'),
      ],
    });

describe('the CRSP overview', () => {
  it('says its counts on the title line and has no lead sentence', async () => {
    renderApp(api(), '/');
    const need = await screen.findByText('4 need you');
    const line = need.closest('.ds-page-header__line') as HTMLElement;
    expect(within(line).getByRole('heading', { level: 1, name: 'CRSP' })).toBeTruthy();
    expect(within(line).getByText('0 runs active')).toBeTruthy();
    expect(within(line).getByText('1 machine online')).toBeTruthy();
    expect(screen.queryByText(/A card opens its page/)).toBeNull();
    expect(screen.queryByText(/Live\. Last change/)).toBeNull();
  });

  it('puts the count in every pane title', async () => {
    renderApp(api(), '/');
    for (const [name, n] of [
      ['Repositories', '0'],
      ['Runs now', '0'],
      ['Jobs now', '0'],
      ['Machines', '2'],
      ['Runners', '0'],
      ['Warnings and errors', '4'],
    ] as const) {
      const pane = await screen.findByRole('region', { name });
      await waitFor(() =>
        expect(pane.querySelector('.ds-pane__count')?.textContent).toBe(n),
      );
    }
  });

  it('lists each machine once and groups the warnings by problem kind, worst first', async () => {
    renderApp(api(), '/');
    const machines = await screen.findByRole('region', { name: 'Machines' });
    expect(
      await within(machines).findByText('1 of 2 online, 2 of 8 slots busy.'),
    ).toBeTruthy();
    expect(within(machines).getAllByRole('link', { name: 'GameRoomPC' })).toHaveLength(1);
    const warnings = await screen.findByRole('region', { name: 'Warnings and errors' });
    expect(
      await within(warnings).findByText('1 error, 3 warnings, worst first.'),
    ).toBeTruthy();
    const rows = within(warnings).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('The disk is full'),
      expect.stringContaining('No online runner carries the labels of X (3)'),
    ]);
    expect(within(warnings).getByRole('link', { name: 'Open Doctor' })).toBeTruthy();
  });
});

// LOOK348: the Runs and Jobs cards open the Pool tabs (Timeline), not the old lists.
describe('the CRSP overview links (LOOK348)', () => {
  it('opens Runs and Jobs on the Pool Timeline tab', async () => {
    renderApp(api(), '/');
    const runs = await screen.findByRole('region', { name: 'Runs now' });
    expect(
      within(runs).getByRole('link', { name: 'Open Runs' }).getAttribute('href'),
    ).toBe('/pool/timeline');
    const jobs = await screen.findByRole('region', { name: 'Jobs now' });
    expect(
      within(jobs).getByRole('link', { name: 'Open Jobs' }).getAttribute('href'),
    ).toBe('/pool/timeline?show=jobs');
  });
});
