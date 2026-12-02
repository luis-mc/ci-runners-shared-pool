// CRSP511 wave 3: the setup area's own answers on top of protoApi (owned by the setup route port, so the agents edit
// disjoint files). Add here what the prototype's setup screens show and the shared fixture does not answer yet.
import type { Mock } from '../e2e/tests/web-console/fixtures';

export function setupApi(mock: Mock): Mock {
  return mock;
}
