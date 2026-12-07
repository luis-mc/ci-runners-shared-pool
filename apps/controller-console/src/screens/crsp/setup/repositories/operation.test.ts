// CRSP734: the pure part of the Add and Remove repository wizards: the log of each state, the step the work stands at.
import { describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import {
  OP_STEPS,
  WIZARD_PHASES,
  logOf,
  phaseOfPlan,
  prStep,
  progressOf,
  stepAt,
  stepsOfPlan,
  type OpPhase,
} from './operation';

type Plan = Schemas['Plan'];
type Step = Plan['steps'][number];
const step = (over: Partial<Step>): Step => ({
  id: 's1',
  action: 'pool_off',
  text: 'Turn the pool off for octo/app',
  needs_yes: false,
  state: 'planned',
  ...over,
});
const planOf = (state: Plan['state'], steps: Step[]): Plan => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: '2026-12-07T12:00:00Z',
  created_by: 'octo',
  steps,
});

describe('the steps of the wizards', () => {
  it('has three steps each, the work in the middle', () => {
    expect(OP_STEPS.add).toEqual(['Repository', 'Add', 'Done']);
    expect(OP_STEPS.remove).toEqual(['Review', 'Remove', 'Done']);
  });
  it('lists the seven states in the order of a wizard life', () => {
    expect(WIZARD_PHASES).toEqual([
      'first-run',
      'running',
      'paused',
      'stopped',
      'failed',
      'done',
      'done-after-reload',
    ]);
  });
});

describe('the log: one log step per step of the work', () => {
  const steps = stepsOfPlan(
    planOf('applying', [
      step({ id: 'a', state: 'done' }),
      step({
        id: 'b',
        action: 'sync_runners',
        text: 'Adjust the runners',
        state: 'running',
      }),
      step({
        id: 'c',
        action: 'delete_variable',
        text: 'Delete the variable',
        state: 'planned',
      }),
    ]),
  );
  it('marks done, running and not started steps', () => {
    const log = logOf(steps, 'running');
    expect(log.map((s) => s.kind)).toEqual(['ok', 'running', 'off']);
    expect(log.map((s) => s.stateWord)).toEqual(['passed', 'running', 'not started']);
    expect(log[2]?.lineCount).toBe(0);
  });
  it('says paused on the step that works when contact was lost', () => {
    expect(logOf(steps, 'paused')[1]?.stateWord).toBe('paused');
  });
  it('says stopped on the step it did not reach', () => {
    const log = logOf(steps, 'stopped');
    expect(log[2]?.stateWord).toBe('stopped');
    const first = log[2]?.items[0];
    expect(first?.type === 'line' ? first.line.text : '').toContain('Stopped');
  });
  it('opens a failed step at its error line', () => {
    const failed = stepsOfPlan(
      planOf('failed', [step({ state: 'failed', error: 'GitHub answered 403.' })]),
    );
    const log = logOf(failed, 'failed');
    expect(log[0]).toMatchObject({ kind: 'failed', stateWord: 'failed', errorNo: 2 });
  });
  it('stamps each line with the time the page saw it', () => {
    const log = logOf(steps, 'done', () => '2026-12-07T12:00:01Z');
    expect(log[0]?.items[0]).toMatchObject({ line: { ts: '2026-12-07T12:00:01Z' } });
  });
});

describe('where the work stands', () => {
  const mid = stepsOfPlan(
    planOf('applying', [
      step({ id: 'a', state: 'done' }),
      step({ id: 'b', state: 'running' }),
    ]),
  );
  it('is the step that works, and past the last step when done', () => {
    expect(stepAt(mid, 'running')).toBe(1);
    expect(stepAt(mid, 'done')).toBe(2);
    expect(stepAt(mid, 'done-after-reload')).toBe(2);
    expect(stepAt(mid, 'first-run')).toBe(0);
  });
  it('is the failed step when it failed', () => {
    const f = stepsOfPlan(
      planOf('failed', [
        step({ id: 'a', state: 'done' }),
        step({ id: 'b', state: 'failed' }),
      ]),
    );
    expect(stepAt(f, 'failed')).toBe(1);
  });
  it('reads the live line as "name: n of N"', () => {
    expect(progressOf(mid, 1)).toMatchObject({
      text: 'Turn the pool off: 2 of 2',
      value: 1,
      max: 2,
    });
  });
});

describe('the phase of a plan', () => {
  const map = (state: Plan['state'], after = false): OpPhase =>
    phaseOfPlan(planOf(state, []), after);
  it('maps the controller states', () => {
    expect(map('applying')).toBe('running');
    expect(map('done')).toBe('done');
    expect(map('done', true)).toBe('done-after-reload');
    expect(map('stopped')).toBe('stopped');
    expect(map('failed')).toBe('failed');
    expect(map('stale')).toBe('failed');
    expect(map('planned')).toBe('first-run');
  });
});

describe('the pull request step of Add', () => {
  it('says the number and that crsp never merges', () => {
    const s = prStep(
      { state: 'opened', number: 12 } as Schemas['RunsOnPullRequestResult'],
      'done',
    );
    expect(s.lines[0]).toContain('#12');
    expect(s.name).toBe('Open pull request');
  });
  it('says nothing to change', () => {
    const s = prStep(
      { state: 'nothing_to_change' } as Schemas['RunsOnPullRequestResult'],
      'done',
    );
    expect(s.lines[0]).toContain('Nothing to change');
  });
});
