// CRSP745: the pure model of the To fix table: the short what, the status word, the Help topic, the order and the anchor.
import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import {
  doctorProblemPath,
  doesSentence,
  problemAnchor,
  problemWord,
  problemsOf,
  shortWhat,
  toProblem,
  topicOf,
} from './problems';

type Finding = Schemas['DoctorFinding'];

function f(over: Partial<Finding> = {}): Finding {
  return {
    check: 'machine.engine',
    subject: { kind: 'machine', id: 'm1', name: 'GameRoomPC' },
    severity: 'fail',
    title: 'Docker is not running on GameRoomPC',
    fix: { text: 'Start Docker.' },
    needs_admin: false,
    milestone: 1,
    checked_at: '2026-11-14T10:00:12Z',
    ...over,
  };
}

describe('shortWhat', () => {
  it('drops the name at the start of the title', () => {
    expect(shortWhat('GameRoomPC is offline since 10:02', 'GameRoomPC')).toBe(
      'offline since 10:02',
    );
    expect(shortWhat('The machine build-2 has runner leftovers.', 'build-2')).toBe(
      'runner leftovers',
    );
  });
  it('drops the name at the end of the title', () => {
    expect(shortWhat('Docker is not running on GameRoomPC', 'GameRoomPC')).toBe(
      'Docker is not running',
    );
    expect(shortWhat('Runner leftovers: build-2', 'build-2')).toBe('Runner leftovers');
  });
  it('keeps a title that does not name the object, and escapes the name', () => {
    expect(shortWhat('Disk is 94% full.', 'build-2')).toBe('Disk is 94% full');
    expect(shortWhat('No runner carries x', '')).toBe('No runner carries x');
    expect(shortWhat('a.b is late', 'a.b')).toBe('late');
    expect(shortWhat('axb is late', 'a.b')).toBe('axb is late');
  });
});

describe('problemWord', () => {
  it('says what is wrong in one word by the action', () => {
    const w = (id: NonNullable<Finding['action']>['id']) =>
      problemWord(f({ action: { id, label: 'x' } })).word;
    expect(w('resume_machine')).toBe('draining');
    expect(w('reconnect_via_peer')).toBe('offline');
    expect(w('remove_github_runner')).toBe('GitHub only');
    expect(w('remove_runner_record')).toBe('crsp only');
    expect(w('remove_runner_leftovers')).toBe('left over');
    expect(w('send_test_webhook')).toBe('late');
    expect(w('clean_disk')).toBe('problem');
  });
  it('falls back to the check, the capacity hint and the severity word', () => {
    expect(problemWord(f({ check: 'machine.online' })).word).toBe('offline');
    expect(problemWord(f({ check: 'x.y', severity: 'fail' })).word).toBe('problem');
    expect(problemWord(f({ check: 'x.y', severity: 'warn' })).word).toBe('warning');
    expect(problemWord(f({ check: 'x.y', severity: 'fail' })).kind).toBe('failed');
  });
});

describe('topicOf and doesSentence', () => {
  it('picks the Help guide by the action, else by the check', () => {
    expect(topicOf(f({ action: { id: 'clean_disk', label: 'x' } }))).toBe('fix-disk');
    expect(topicOf(f({ check: 'machine.engine' }))).toBe('fix-docker');
    expect(topicOf(f({ check: 'runner.logon' }))).toBe('fix-service');
    expect(topicOf(f({ check: 'runner.other' }))).toBe('fix-runner');
    expect(topicOf(f({ check: 'zzz.q' }))).toBeUndefined();
  });
  it('says what the fix does, with a capital and a full stop', () => {
    expect(doesSentence(f({ action: { id: 'start_engine', label: 'x' } }))).toBe(
      'Start the container engine.',
    );
    expect(
      doesSentence(f({ action: { id: 'remove_runner_leftovers', label: 'x' } })),
    ).toMatch(/^Stops and deletes the services/);
    expect(doesSentence(f({ check: 'runner.logon' }))).toMatch(/log on as a service/);
    expect(doesSentence(f({ check: 'zzz.q' }))).toBeUndefined();
  });
});

describe('problemsOf and anchors', () => {
  it('leaves out passing findings and puts failures first, keeping the order within a level', () => {
    const list = [
      f({
        check: 'a.one',
        severity: 'warn',
        subject: { kind: 'machine', id: '1', name: 'w1' },
      }),
      f({
        check: 'a.two',
        severity: 'ok',
        subject: { kind: 'machine', id: '2', name: 'o' },
      }),
      f({
        check: 'a.three',
        severity: 'fail',
        subject: { kind: 'machine', id: '3', name: 'f1' },
      }),
      f({
        check: 'a.four',
        severity: 'warn',
        subject: { kind: 'machine', id: '4', name: 'w2' },
      }),
      f({
        check: 'a.five',
        severity: 'fail',
        subject: { kind: 'machine', id: '5', name: 'f2' },
      }),
    ];
    expect(problemsOf(list).map((p) => p.obj)).toEqual(['f1', 'f2', 'w1', 'w2']);
  });
  it('builds a problem with its id, object, link and short what', () => {
    const p = toProblem(
      f({
        fix: { text: 'x', link: '/pool/machines/m1' },
        finding_id: 'machine.engine:m1',
      }),
    );
    expect(p).toMatchObject({
      id: 'machine.engine:m1',
      obj: 'GameRoomPC',
      to: '/pool/machines/m1',
      what: 'Docker is not running',
      topic: 'fix-docker',
    });
    expect(toProblem(f({ check: 'zzz.q' })).to).toBeUndefined();
    expect(toProblem(f({ check: 'zzz.q' })).id).toBe('zzz.q:m1');
  });
  it('makes the anchor from the id and the path to it', () => {
    expect(problemAnchor('machine.online:m 3')).toBe('problem-machine-online-m-3');
    expect(doctorProblemPath('machine.online:m3')).toBe(
      '/doctor#problem-machine-online-m3',
    );
  });
});

// CRSP786: a failed repair says the same thing again; the table shows it once.
describe('problemsOf with repeated findings', () => {
  it('shows a finding that says the same about the same object once', () => {
    const same = f({
      check: 'runner.service',
      subject: { kind: 'runner', id: 'r1', name: 'gameroompc-pool-1' },
      saw: 'removal failed: stop failed (exit 1): container is not running',
    });
    const again = f({
      ...same,
      subject: { kind: 'runner', id: 'r2', name: 'gameroompc-pool-1' },
    });
    const other = f({ ...same, saw: 'a different sentence' });
    expect(problemsOf([same, again, other])).toHaveLength(2);
  });
});
