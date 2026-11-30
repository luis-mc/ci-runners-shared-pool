// Component 97, the model: the step machine, the lanes, the moved cards.
import { describe, expect, it } from 'vitest';
import {
  STEP_IDS,
  STEP_TONE_GLYPH,
  canMove,
  chipsOf,
  lanesOf,
  movedJobs,
  nextStep,
  stepOfStage,
  stepsOf,
  type StepJob,
} from './StepBoard.model';

const job = (id: string, step: StepJob['step']): StepJob => ({
  id,
  name: id,
  step,
  tone: 'info',
  update: '',
});

describe('step machine', () => {
  it('has six steps in order', () => {
    expect(STEP_IDS).toEqual([
      'queued',
      'finding',
      'room',
      'starting',
      'running',
      'finished',
    ]);
    expect(nextStep('queued')).toBe('finding');
    expect(nextStep('finished')).toBeNull();
  });
  it('moves forward by any number of steps', () => {
    expect(canMove('queued', 'finding')).toBe(true);
    expect(canMove('queued', 'running')).toBe(true);
    expect(canMove('starting', 'finished')).toBe(true);
  });
  it('goes back only between finding and room', () => {
    expect(canMove('room', 'finding')).toBe(true);
    expect(canMove('finding', 'room')).toBe(true);
    expect(canMove('running', 'starting')).toBe(false);
    expect(canMove('starting', 'room')).toBe(false);
    expect(canMove('room', 'queued')).toBe(false);
  });
  it('treats finished as the end and staying put as no move', () => {
    expect(canMove('finished', 'running')).toBe(false);
    expect(canMove('running', 'running')).toBe(false);
  });
  it('maps a stage to finding, room or starting', () => {
    const limits = { findingUpTo: 2, roomUpTo: 6 };
    expect([0, 1, 2, 3, 6, 7].map((s) => stepOfStage(s, limits))).toEqual([
      'queued',
      'finding',
      'finding',
      'room',
      'room',
      'starting',
    ]);
  });
});

describe('lanes', () => {
  it('always gives six lanes in order and keeps the job order', () => {
    const lanes = lanesOf([job('b', 'running'), job('a', 'running'), job('c', 'queued')]);
    expect(lanes.map((l) => l.step)).toEqual([...STEP_IDS]);
    expect(lanes.find((l) => l.step === 'running')?.jobs.map((j) => j.id)).toEqual([
      'b',
      'a',
    ]);
    expect(lanes.find((l) => l.step === 'room')?.jobs).toEqual([]);
  });
  it('lists the jobs that changed step, not the new ones', () => {
    const prev = stepsOf([job('a', 'queued'), job('b', 'running')]);
    const moved = movedJobs(prev, [
      job('a', 'finding'),
      job('b', 'running'),
      job('n', 'queued'),
    ]);
    expect([...moved]).toEqual(['a']);
  });
  it('cuts a crowded cell to a count', () => {
    expect(chipsOf([1, 2, 3, 4, 5, 6], 4)).toEqual({ shown: [1, 2, 3, 4], more: 2 });
    expect(chipsOf([1], 4)).toEqual({ shown: [1], more: 0 });
  });
  it('has a glyph for every tone (UX-58)', () => {
    expect(new Set(Object.values(STEP_TONE_GLYPH)).size).toBe(6);
  });
});
