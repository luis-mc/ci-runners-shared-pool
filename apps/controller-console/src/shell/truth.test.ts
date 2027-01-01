// CRSP665: the console tells the truth when no runner can take a job.
import { describe, expect, it } from 'vitest';
import { DOCTOR_STALE_MS, isStale, poolSignature } from './AutoDoctor';
import { READY_WORDS, poolReady } from './PoolReady';
import { topFinding } from '../screens/doctor/TopFinding';
import { engineCause } from '../screens/runners/kinds';
import { failedWords } from '../screens/runners/Runners';

describe('poolReady', () => {
  it('counts idle and busy runners as ready and leaves out a runner being removed', () => {
    const p = poolReady([
      { state: 'offline' },
      { state: 'offline' },
      { state: 'offline' },
      { state: 'removing' },
    ]);
    expect(p).toEqual({ ready: 0, total: 3 });
    expect(READY_WORDS.count(p)).toBe('0 of 3 runners ready');
    expect(READY_WORDS.count({ ready: 1, total: 1 })).toBe('1 of 1 runner ready');
    expect(
      poolReady([{ state: 'idle' }, { state: 'busy' }, { state: 'stopped' }]),
    ).toEqual({
      ready: 2,
      total: 3,
    });
  });
});

describe('poolReady with a removal running (CRSP911)', () => {
  it('leaves out a busy runner whose removal runs', () => {
    const p = poolReady([
      { state: 'idle' },
      { state: 'busy', removal: { state: 'running' } },
    ] as never);
    expect(p).toEqual({ ready: 1, total: 1 });
  });
});

describe('auto doctor', () => {
  it('runs for a pool that is not ready, once for each count', () => {
    expect(poolSignature({ ready: 0, total: 3 })).toBe('0/3');
    expect(poolSignature({ ready: 3, total: 3 })).toBeUndefined();
    expect(poolSignature({ ready: 0, total: 0 })).toBeUndefined();
    expect(poolSignature(undefined)).toBeUndefined();
  });
  it('a run is stale when there is none or it is old', () => {
    const now = Date.parse('2026-12-05T14:00:00Z');
    expect(isStale(undefined, now)).toBe(true);
    expect(isStale(new Date(now - DOCTOR_STALE_MS - 1).toISOString(), now)).toBe(true);
    expect(isStale(new Date(now - 60_000).toISOString(), now)).toBe(false);
  });
});

describe('topFinding', () => {
  const f = (severity: string, title: string) =>
    ({ severity, title }) as Parameters<typeof topFinding>[0][number];
  it('puts a failure before a warning and says nothing when all is ok', () => {
    expect(topFinding([f('ok', 'a'), f('warn', 'b'), f('fail', 'c')])?.title).toBe('c');
    expect(topFinding([f('ok', 'a'), f('warn', 'b')])?.title).toBe('b');
    expect(topFinding([f('ok', 'a')])).toBeUndefined();
  });
});

describe('engineCause', () => {
  const r = {
    state: 'offline',
    backend: 'docker',
    machine_id: 'm1',
    machine_name: 'GameRoomPC',
    os: 'linux',
    kind: 'ephemeral',
  } as const;
  it('names the engine when the machine is online and reports none', () => {
    expect(engineCause(r, [{ id: 'm1', online: true }])).toEqual({
      words: 'The container engine on GameRoomPC does not answer.',
      // CRSP738: Machines and Runners are under /pool since RELEASE-129.
      to: '/pool/machines/m1/ready?os=linux&kind=ephemeral&return=%2Fpool%2Frunners',
    });
  });
  it('says nothing when the engine answers, the machine is offline or the runner is not a container runner', () => {
    expect(
      engineCause(r, [{ id: 'm1', online: true, container_os: 'linux' }]),
    ).toBeUndefined();
    expect(engineCause(r, [{ id: 'm1', online: false }])).toBeUndefined();
    expect(
      engineCause({ ...r, backend: 'persistent' }, [{ id: 'm1', online: true }]),
    ).toBeUndefined();
    expect(
      engineCause({ ...r, state: 'idle' }, [{ id: 'm1', online: true }]),
    ).toBeUndefined();
  });
});

describe('failedWords names the press the row offers', () => {
  it('Register again when every failed runner offers it', () => {
    expect(failedWords(2, 2)).toContain('Press Register again on its row');
    expect(failedWords(2, 2)).toContain('press Remove on it');
  });
  it('both words when only some do, Remove alone when none', () => {
    expect(failedWords(2, 1)).toContain('Register again on a row that offers it');
    expect(failedWords(2)).toContain('Press Remove on a row');
    expect(failedWords(2)).not.toContain('Register again');
  });
});
