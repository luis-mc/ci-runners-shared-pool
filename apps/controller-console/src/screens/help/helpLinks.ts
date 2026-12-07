// The console addresses the Help topics point to (CRSP740). Every one is a route that exists in `App.tsx` today; the
// prototype's addresses that have no console page yet are not here (the report lists them).
import { POOL_PATH, REPOSITORIES_PATH } from '../../shell/areas/setup';

export { POOL_PATH, REPOSITORIES_PATH };

/** The first screen: what the pool does now. */
export const OVERVIEW_PATH = '/pool';
export const ADD_MACHINE = `${POOL_PATH}/machines/add`;
export const RUNNERS_PATH = `${POOL_PATH}/runners`;
export const SIZES_PATH = `${POOL_PATH}/sizes`;
export const GITHUB_PATH = '/setup/shared/github';
export const UPDATES_PATH = '/settings/updates';
export const repoAddPath = (): string => `${REPOSITORIES_PATH}/add`;
