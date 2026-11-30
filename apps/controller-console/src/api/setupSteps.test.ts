import { describe, expect, it } from 'vitest';
import { setupSteps } from './setupSteps';

const base = { has_app: true, has_owner: true, setup_link_redeemed: false };

describe('setupSteps', () => {
  it('uses the step list a signed-in answer carries', () => {
    const steps = {
      connect_github: 'done',
      first_machine: 'todo',
      first_repository: 'todo',
    } as const;
    expect(setupSteps({ ...base, steps })).toEqual(steps);
  });

  it('counts every step done when a finished setup comes without a step list', () => {
    expect(setupSteps(base)).toEqual({
      connect_github: 'done',
      first_machine: 'done',
      first_repository: 'done',
    });
  });

  it('counts every step to do before setup is finished and no list came', () => {
    expect(setupSteps({ ...base, has_owner: false })).toEqual({
      connect_github: 'todo',
      first_machine: 'todo',
      first_repository: 'todo',
    });
  });
});
