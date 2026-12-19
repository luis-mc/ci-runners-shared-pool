// LOOK483 (UX-126): on Doctor and on each Issues tab (Runners, Machines, Repositories) every row has one button, and no
// button says Open Runners, Open Machines, Open Repositories or Open Doctor, the pages the rows are listed on.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { machine, renderApp, runner, signedIn } from '../../testing/mock';

afterEach(cleanup);
type Finding = Schemas['DoctorFinding'];

const finding = (
  check: string,
  subject: Finding['subject'],
  link: string,
  extra: Partial<Finding> = {},
): Finding => ({
  check,
  subject,
  severity: 'fail',
  title: `${subject.name} needs a look`,
  fix: { text: 'Do the thing.', link },
  needs_admin: false,
  finding_id: `${check}:${subject.id}`,
  milestone: 1,
  checked_at: '2026-12-19T10:00:00Z',
  ...extra,
});

const items: Finding[] = [
  finding(
    'machine.thing',
    { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
    '/pool/machines',
  ),
  finding(
    'runner.thing',
    { kind: 'runner', id: 'GameRoomPC-1', name: 'GameRoomPC-1' },
    '/pool/runners',
  ),
  finding(
    'repo.thing',
    { kind: 'repository', id: 'o/a', name: 'o/a' },
    '/pool/repositories',
  ),
  finding('machine.other', { kind: 'machine', id: 'm1', name: 'GameRoomPC' }, '/doctor'),
];

const api = () =>
  signedIn()
    .on('GET', '/api/v1/doctor/findings', {
      items,
      last_run_at: new Date().toISOString(),
    })
    .on('GET', '/api/v1/machines', { items: [machine()] })
    .on('GET', '/api/v1/runners', { items: [runner()] })
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } })
    .on('GET', '/api/v1/github/install-url', { url: 'https://github.com/apps/x' });

const BAD = /^Open (Runners|Machines|Repositories|Doctor)\b/;

describe.each([
  ['Doctor', '/doctor', 'To fix'],
  ['Runners > Issues', '/pool/runners/issues', 'Runner setup issues'],
  ['Machines > Issues', '/pool/machines/issues', 'Machine and runner setup issues'],
  ['Repositories > Issues', '/pool/repositories/issues', 'Repository issues'],
])('%s', (_name, path, region) => {
  it('gives each row one button that is never a list page or Doctor', async () => {
    renderApp(api(), path);
    const pane = await screen.findByRole('region', { name: region });
    const buttons = within(pane).getAllByRole('button');
    for (const b of buttons) expect(b.textContent ?? '').not.toMatch(BAD);
    expect(screen.queryByRole('button', { name: BAD })).toBeNull();
  });
});
