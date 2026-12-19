// LOOK483 (UX-126): no Issues or Doctor row's target equals its own page, and none is a list page or Doctor.
import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { exactTarget, isListPage, pathOf, rowActionKind, subjectPage } from './rowAction';
import { toProblem } from './problems';

type Finding = Schemas['DoctorFinding'];

const f = (
  kind: string,
  id: string,
  name: string,
  link: string | undefined,
  over: Partial<Finding> = {},
): Finding => ({
  check: `${kind}.thing`,
  subject: { kind, id, name },
  severity: 'fail',
  title: `${name} has a problem`,
  fix: { text: 'Do it.', ...(link ? { link } : {}) },
  needs_admin: false,
  milestone: 1,
  checked_at: '2026-12-19T10:00:00Z',
  ...over,
});

// A corpus of what the controller sends: list-page links, no link, Doctor, a setting, the subject's own page.
const LINKS = [
  undefined,
  '/doctor',
  '/pool/runners',
  '/pool/machines',
  '/pool/repositories',
  '/pool/runners/issues',
  '/pool/machines/m1',
  '/pool/runners/GameRoomPC-1',
  '/pool/repositories/o/a',
  '/pool/configuration/github',
  '/settings',
  '/settings/updates',
];
const SUBJECTS: [string, string, string][] = [
  ['machine', 'm1', 'GameRoomPC'],
  ['runner', 'GameRoomPC-1', 'GameRoomPC-1'],
  ['repository', 'o/a', 'o/a'],
  ['backend', 'aws', 'AWS'],
  ['github', 'app', 'GitHub App'],
];
const PAGES = [
  '/doctor',
  '/pool/runners/issues',
  '/pool/machines/issues',
  '/pool/repositories/issues',
  '/pool/machines/m1',
  '/pool/runners/GameRoomPC-1',
  '/pool/repositories/o/a',
];

describe('the one action of an Issues or Doctor row (UX-126)', () => {
  const corpus = SUBJECTS.flatMap(([k, id, n]) => LINKS.map((l) => f(k, id, n, l)));

  it('never opens a list page, Doctor, or the page the row is on', () => {
    for (const finding of corpus)
      for (const here of PAGES) {
        const t = exactTarget(finding, here);
        if (!t) continue;
        expect(isListPage(t.to), `${finding.subject.name} ${finding.fix.link}`).toBe(
          false,
        );
        expect(pathOf(t.to), `${here} <- ${t.to}`).not.toBe(pathOf(here));
        expect(t.name.length).toBeGreaterThan(0);
      }
  });

  it('keeps no list page or Doctor in the issue item itself', () => {
    for (const finding of corpus) {
      const p = toProblem(finding);
      if (p.open) expect(isListPage(p.open.to)).toBe(false);
    }
  });

  it('opens the runner its own page, named by the runner (Open GameRoomPC-1)', () => {
    const t = exactTarget(
      f('runner', 'GameRoomPC-1', 'GameRoomPC-1', '/pool/runners'),
      '/doctor',
    );
    expect(t).toEqual({ to: '/pool/runners/GameRoomPC-1', name: 'GameRoomPC-1' });
  });

  it('opens the machine, and on the machine page has nothing to open (the row checks again)', () => {
    const m = f('machine', 'm1', 'GameRoomPC', '/pool/machines');
    expect(exactTarget(m, '/pool/machines/issues')?.to).toBe('/pool/machines/m1');
    expect(exactTarget(m, '/pool/machines/m1')).toBeUndefined();
    expect(rowActionKind(m, '/pool/machines/m1')).toBe('check');
    expect(rowActionKind(m, '/doctor')).toBe('open');
  });

  it('opens the one setting that holds the answer', () => {
    const t = exactTarget(
      f('controller', 'c', 'Controller', '/settings/updates'),
      '/doctor',
    );
    expect(t).toEqual({ to: '/settings/updates', name: 'Updates' });
  });

  it('a fix on the row stays a fix', () => {
    expect(
      rowActionKind(
        f('runner', 'r', 'r', undefined, {
          action: { id: 'remove_runner_record', label: 'Remove' },
        }),
      ),
    ).toBe('fix');
  });

  it('a subject with no page of its own has none', () => {
    expect(subjectPage({ kind: 'backend', id: 'aws', name: 'AWS' })).toBeUndefined();
    expect(
      exactTarget(f('backend', 'aws', 'AWS', '/pool/machines'), '/doctor'),
    ).toBeUndefined();
  });
});
