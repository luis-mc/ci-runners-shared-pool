import type { Schemas } from './api';

export type SetupSteps = NonNullable<Schemas['SetupState']['steps']>;

/**
 * The first-run steps of a setup answer. A caller without a session gets no step list once setup is
 * done; every step then counts as done, and before setup is done as to do.
 */
export function setupSteps(setup: Schemas['SetupState']): SetupSteps {
  if (setup.steps) return setup.steps;
  const state = setup.has_app && setup.has_owner ? 'done' : 'todo';
  return { connect_github: state, first_machine: state, first_repository: state };
}
